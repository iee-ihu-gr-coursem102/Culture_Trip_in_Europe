import json
import os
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
    "theme": False,
    "sort": False,
}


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


@router.get("/search")
def search(
    request: Request,
    q: str = Query(min_length=1, max_length=200),
    start: int = Query(default=1, ge=1, le=1000),
    rows: int = Query(default=12, ge=1, le=50),
):
    """Search Europeana, optionally using filters like repeated qf parameters."""
    if not q.strip():
        raise HTTPException(422, "Enter a search term.")
    if start + rows - 1 > 1000:
        raise HTTPException(422, "Search pages must stay within the first 1000 results.")

    params = [("query", q.strip()), ("start", str(start)), ("rows", str(rows))]
    for name in request.query_params:
        values = request.query_params.getlist(name)
        if name in {"q", "start", "rows"}:
            if len(values) != 1:
                raise HTTPException(422, f"{name} can only be provided once.")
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
    items = payload.get("items", [] if total == 0 else None)
    if not isinstance(total, int) or not isinstance(items, list):
        raise HTTPException(502, "Europeana returned an invalid response.")
    return {"items": remove_credentials(items, key), "total": total, "start": start, "rows": rows}
