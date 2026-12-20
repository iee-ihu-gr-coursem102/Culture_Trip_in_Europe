import json
import os
import re
from urllib.error import HTTPError, URLError
from urllib.parse import parse_qsl, quote, quote_plus, urlencode, urlsplit, urlunsplit
from urllib.request import Request as UpstreamRequest, urlopen

from fastapi import APIRouter, HTTPException, Query, Request

router = APIRouter(prefix="/api/europeana", tags=["Europeana"])
SEARCH_URL = "https://api.europeana.eu/record/v2/search.json"

# Add supported Europeana Search parameters here. The value indicates whether
# the frontend can send the same parameter more than once.
SEARCH_FILTERS = {
    "qf": True,
    "reusability": False,
    "media": False,
    "thumbnail": False,
    "landingpage": False,
    "colourpalette": True,
    "theme": False,
    "sort": False,
    "profile": False,
    "facet": True,
}

FACET_PARAMETER = re.compile(r"f\.[A-Za-z0-9_]+\.facet\.(limit|offset)")

FILTER_DESCRIPTIONS = {
    "qf": "Repeatable filter, e.g. TYPE:IMAGE or YEAR:[1901 TO 2000].",
    "reusability": "Reuse rights: open, restricted or permission.",
    "media": "Require an available media file.",
    "thumbnail": "Require an available thumbnail.",
    "landingpage": "Require an available provider landing page.",
    "colourpalette": "Filter by Europeana colour codes.",
    "theme": "Thematic collection, e.g. art or photography.",
    "sort": "Sort expression, e.g. timestamp_created desc.",
    "profile": "Metadata profile, e.g. rich, facets or portal.",
    "facet": "Facet field, e.g. TYPE, YEAR or COUNTRY.",
}

# Generate Swagger inputs from the same supported filter list used by search().
FILTER_PARAMETERS = [
    {
        "name": name,
        "in": "query",
        "required": False,
        "description": FILTER_DESCRIPTIONS.get(name, "Europeana search parameter."),
        "schema": (
            {"type": "array", "items": {"type": "string"}}
            if repeatable
            else {"type": "boolean" if name in {"media", "thumbnail", "landingpage"} else "string"}
        ),
    }
    for name, repeatable in SEARCH_FILTERS.items()
]

FILTER_PARAMETERS.extend(
    {
        "name": f"f.{field}.facet.{option}",
        "in": "query",
        "required": False,
        "description": f"Facet {option} for {field}.",
        "schema": {"type": "integer", "minimum": 0, "maximum": 99999},
    }
    for field in ("TYPE", "YEAR", "COUNTRY", "LANGUAGE", "DATA_PROVIDER", "RIGHTS", "MIME_TYPE")
    for option in ("limit", "offset")
)


def remove_credentials(value, key):
    if isinstance(value, dict):
        return {
            name: remove_credentials(item, key)
            for name, item in value.items()
            if name.lower() not in {"apikey", "api_key", "wskey", "x-api-key"}
        }
    if isinstance(value, list):
        return [remove_credentials(item, key) for item in value]
    if isinstance(value, str):
        if value.startswith(("https://", "http://")):
            try:
                url = urlsplit(value)
                params = [
                    (name, item)
                    for name, item in parse_qsl(url.query, keep_blank_values=True)
                    if name.lower() not in {"apikey", "api_key", "wskey", "x-api-key"} and key not in item
                ]
                value = urlunsplit(url._replace(query=urlencode(params)))
            except ValueError:
                pass
        for secret in {key, quote(key, safe=""), quote_plus(key)}:
            value = value.replace(secret, "[redacted]")
    return value


@router.get("/search", openapi_extra={"parameters": FILTER_PARAMETERS})
def search(
    request: Request,
    q: str = Query(min_length=1, max_length=200),
    start: int | None = Query(default=None, ge=1, le=1000, description="Defaults to 1. Leave empty when using cursor."),
    rows: int = Query(default=12, ge=0, le=100),
    cursor: str | None = Query(default=None, min_length=1, max_length=4096),
):
    """Search Europeana with qf, reusability, media, thumbnail, landingpage,
    colourpalette, theme, sort, profile, facet and facet limit/offset parameters.
    Use cursor=* to start cursor pagination.
    """
    if not q.strip():
        raise HTTPException(422, "Enter a search term.")
    if cursor is not None and ("start" in request.query_params or rows == 0):
        raise HTTPException(422, "Cursor pagination requires positive rows and no start parameter.")
    start = start if start is not None else 1
    if cursor is None and start + rows - 1 > 1000:
        raise HTTPException(422, "Search pages must stay within the first 1000 results.")

    params = [("query", q.strip()), ("rows", str(rows))]
    if cursor is None:
        params.append(("start", str(start)))
    else:
        params.append(("cursor", cursor))
    for name in request.query_params:
        values = request.query_params.getlist(name)
        if name in {"q", "start", "rows", "cursor"}:
            if len(values) != 1:
                raise HTTPException(422, f"{name} can only be provided once.")
            continue
        if FACET_PARAMETER.fullmatch(name):
            if len(values) != 1 or not re.fullmatch(r"[0-9]{1,5}", values[0]):
                raise HTTPException(422, f"Invalid value for {name}.")
            params.append((name, values[0]))
            continue
        if name not in SEARCH_FILTERS:
            raise HTTPException(422, f"Unsupported search parameter: {name}")
        limit = 10 if SEARCH_FILTERS[name] else 1
        if len(values) > limit or any(not value.strip() or len(value) > 500 for value in values):
            raise HTTPException(422, f"Invalid values for {name}.")
        params.extend((name, value) for value in values)

    key = os.getenv("EUROPEANA_API_KEY")
    if not key:
        raise HTTPException(503, "The server needs a Europeana API key.")

    upstream = UpstreamRequest(f"{SEARCH_URL}?{urlencode(params)}", headers={"Accept": "application/json"})
    upstream.add_unredirected_header("X-Api-Key", key)
    try:
        with urlopen(upstream, timeout=8) as response:
            payload = json.load(response)
    except HTTPError as error:
        status = error.code
        error.close()
        if status == 400:
            raise HTTPException(422, "Europeana rejected the search query or filters.") from None
        if status == 429 or status >= 500:
            raise HTTPException(503, "Europeana is temporarily unavailable.") from None
        raise HTTPException(502, "Europeana rejected the backend request.") from None
    except (URLError, TimeoutError):
        raise HTTPException(503, "Europeana is temporarily unavailable.") from None
    except ValueError:
        raise HTTPException(502, "Europeana returned an invalid response.") from None

    if not isinstance(payload, dict) or payload.get("success") is not True:
        raise HTTPException(502, "Europeana returned an invalid response.")
    total = payload.get("totalResults")
    items = payload.get("items", [] if total == 0 or rows == 0 else None)
    if not isinstance(total, int) or not isinstance(items, list):
        raise HTTPException(502, "Europeana returned an invalid response.")
    result = {"items": items, "total": total, "start": start if cursor is None else None, "rows": rows}
    for field in ("facets", "breadcrumbs", "nextCursor"):
        if field in payload:
            result[field] = payload[field]
    return remove_credentials(result, key)
