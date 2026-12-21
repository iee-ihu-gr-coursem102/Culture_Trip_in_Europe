"""FastAPI router και λογική φίλτρων για τις χώρες/θεματικές της Europeana.


Το Backend/europeana.py συνεχίζει να διαχειρίζεται αποκλειστικά το API key (.env),
την κλήση προς τη Europeana και την αφαίρεση credentials από την απάντηση.
"""

import json
import unicodedata
from pathlib import Path
from urllib.parse import urlencode

from fastapi import APIRouter, HTTPException, Query
from starlette.requests import Request as StarletteRequest

# Δέχεται εκτέλεση είτε από τον root φάκελο είτε μέσα από το Backend/
try:
    from .europeana import search as europeana_raw_search
except ImportError:
    from europeana import search as europeana_raw_search

# Όλα τα routes αυτού του αρχείου θα έχουν πρόθεμα /api/search
router = APIRouter(prefix="/api/search", tags=["Search Filters"])

BASE_DIR = Path(__file__).resolve().parent
CAPITALS_FILE = BASE_DIR / "capitals.json"

# Όρια ελέγχου που ταιριάζουν με τους κανόνες του Backend/europeana.py
MAX_QUERY_LENGTH = 200
MAX_START = 1000
MAX_ROWS = 100
MAX_CURSOR_LENGTH = 4096
MAX_REPEATABLE_VALUES = 10
MAX_FILTER_VALUE_LENGTH = 500

# Εναλλακτικές ονομασίες θεματικών (αγγλικά & ελληνικά).
# Αν η ομάδα αποφασίσει να κρατήσει μόνο 4, αρκεί να σβηστούν τα portrait και photography.
TOPIC_ALIASES: dict[str, list[str]] = {
    "painting": ["painting", "paintings", "ζωγραφική", "πίνακας", "πίνακες"],
    "architecture": ["architecture", "αρχιτεκτονική"],
    "portrait": ["portrait", "portraits", "πορτρέτο", "πορτραιτο", "πορτρέτα"],
    "war": ["war", "πόλεμος"],
    "photography": ["photography", "photo", "photos", "φωτογραφία", "φωτογραφίες"],
    "history": ["history", "ιστορία"],
}

# Εναλλακτικές ονομασίες για τύπους υλικού της Europeana
MEDIA_TYPE_ALIASES: dict[str, list[str]] = {
    "IMAGE": ["image", "images", "εικόνα", "εικόνες"],
    "TEXT": ["text", "texts", "κείμενο", "κείμενα", "έγγραφο"],
    "VIDEO": ["video", "videos", "βίντεο"],
    "SOUND": ["sound", "audio", "ήχος"],
    "3D": ["3d", "3d model", "τρισδιάστατο"],
}

# Επιτρεπτές τιμές της παραμέτρου reusability στο API της Europeana
REUSABILITY_ALIASES: dict[str, list[str]] = {
    "open": ["open", "free", "ανοιχτά", "ελεύθερα"],
    "restricted": ["restricted", "περιορισμένα"],
    "permission": ["permission", "με άδεια", "άδεια"],
}


def normalize_text(value: str) -> str:
    """Μετατρέπει σε πεζά και αφαιρεί τόνους/διακριτικά για ασφαλή σύγκριση κειμένου."""
    decomposed = unicodedata.normalize("NFD", value.strip().casefold())
    return "".join(ch for ch in decomposed if unicodedata.category(ch) != "Mn")


def resolve_lang(lang: str | None) -> str:
    """Επιστρέφει τη γλώσσα των labels ('en' ως default, ή 'el' για ελληνικά)."""
    if lang and lang.strip().lower().startswith("el"):
        return "el"
    return "en"


def load_capitals(path: Path = CAPITALS_FILE) -> dict[str, dict]:
    """Φορτώνει τις 15 πρωτεύουσες και τις χώρες τους από το ξεχωριστό capitals.json."""
    with path.open("r", encoding="utf-8") as file:
        return json.load(file)


def build_capital_index(capitals: dict[str, dict]) -> dict[str, dict]:
    """Φτιάχνει γρήγορο ευρετήριο από κλειδιά, labels (en/el) και aliases κάθε πόλης."""
    index: dict[str, dict] = {}
    for key, info in capitals.items():
        candidates = [
            key,
            info["city"],
            *info.get("labels", {}).values(),
            *info.get("aliases", []),
        ]
        for name in candidates:
            index[normalize_text(name)] = info
    return index


def build_alias_index(mapping: dict[str, list[str]]) -> dict[str, str]:
    """Φτιάχνει ευρετήριο που μεταφράζει aliases στην επίσημη τιμή της Europeana."""
    index: dict[str, str] = {}
    for canonical, aliases in mapping.items():
        index[normalize_text(canonical)] = canonical
        for alias in aliases:
            index[normalize_text(alias)] = canonical
    return index


# Φόρτωση και ευρετηρίαση μία φορά κατά το import (όχι σε κάθε HTTP request)
CAPITALS = load_capitals()
CAPITAL_INDEX = build_capital_index(CAPITALS)
TOPIC_INDEX = build_alias_index(TOPIC_ALIASES)
MEDIA_TYPE_INDEX = build_alias_index(MEDIA_TYPE_ALIASES)
REUSABILITY_INDEX = build_alias_index(REUSABILITY_ALIASES)


def resolve_capital(city: str | None) -> dict | None:
    """Βρίσκει την πρωτεύουσα (city/country) ανεξάρτητα από γλώσσα, κεφαλαία ή τόνους."""
    if not city or not city.strip():
        return None
    return CAPITAL_INDEX.get(normalize_text(city))


def resolve_from_index(value: str | None, index: dict[str, str]) -> str | None:
    """Βρίσκει την επίσημη τιμή ενός φίλτρου μέσα στο αντίστοιχο ευρετήριο aliases."""
    if not value or not value.strip():
        return None
    return index.get(normalize_text(value))


def _clean_list(values: list[str] | None, name: str) -> list[str]:
    """Καθαρίζει, αφαιρεί διπλότυπα και ελέγχει όρια σε επαναλαμβανόμενες παραμέτρους."""
    if not values:
        return []
    cleaned = list(dict.fromkeys(v.strip() for v in values if v and v.strip()))
    if len(cleaned) > MAX_REPEATABLE_VALUES:
        raise ValueError(f"{name} supports at most {MAX_REPEATABLE_VALUES} values.")
    if any(len(v) > MAX_FILTER_VALUE_LENGTH for v in cleaned):
        raise ValueError(f"Each value for {name} must be at most {MAX_FILTER_VALUE_LENGTH} characters.")
    return cleaned


def build_search_params(
    q: str | None = None,
    city: str | None = None,
    topic: str | None = None,
    media_type: str | None = None,
    reusability: str | None = None,
    open_rights: bool = False,
    extra_qf: list[str] | None = None,
    media: bool | None = None,
    thumbnail: bool | None = None,
    landingpage: bool | None = None,
    colourpalette: list[str] | None = None,
    theme: str | None = None,
    sort: str | None = None,
    profile: str | None = None,
    facet: list[str] | None = None,
    start: int | None = None,
    rows: int = 12,
    cursor: str | None = None,
) -> dict:
    """Χτίζει dict παραμέτρων απόλυτα συμβατό με το GET /api/europeana/search."""
    if not 0 <= rows <= MAX_ROWS:
        raise ValueError(f"rows must be between 0 and {MAX_ROWS}.")

    query_parts: list[str] = []
    qf_candidates: list[str] = []

    # 1. Πόλη -> where:"..." στο q και COUNTRY:"..." στο qf (αποφυγή ομώνυμων πόλεων)
    if city and city.strip():
        capital = resolve_capital(city)
        if not capital:
            raise ValueError(f"Unsupported city: {city}")
        query_parts.append(f'where:"{capital["city"]}"')
        qf_candidates.append(f'COUNTRY:"{capital["country"]}"')

    # 2. Θεματική -> what:"..." στο q
    if topic and topic.strip():
        resolved_topic = resolve_from_index(topic, TOPIC_INDEX)
        if not resolved_topic:
            raise ValueError(f"Unsupported topic: {topic}")
        query_parts.append(f'what:"{resolved_topic}"')

    # 3. Τύπος υλικού -> TYPE:... στο qf
    if media_type and media_type.strip():
        resolved_type = resolve_from_index(media_type, MEDIA_TYPE_INDEX)
        if not resolved_type:
            raise ValueError(f"Unsupported media type: {media_type}")
        qf_candidates.append(f"TYPE:{resolved_type}")

    # 4. Ελεύθερη αναζήτηση χρήστη (μένει αυτούσια ώστε να δουλεύει σε όποια γλώσσα γραφτεί)
    if q and q.strip():
        cleaned_q = q.strip()
        query_parts.append(f"({cleaned_q})" if query_parts else cleaned_q)

    # Το europeana.py απαιτεί υποχρεωτικά q (minLength=1), οπότε βάζουμε "*" αν λείπουν όλα
    final_q = " AND ".join(query_parts) if query_parts else "*"
    if len(final_q) > MAX_QUERY_LENGTH:
        raise ValueError(f"Query exceeds {MAX_QUERY_LENGTH} characters.")

    params: dict = {"q": final_q, "rows": rows}

    # 5. Σελιδοποίηση: cursor (χωρίς start και με rows > 0) ή κλασική (start + rows - 1 <= 1000)
    if cursor is not None:
        cleaned_cursor = cursor.strip()
        if not cleaned_cursor or len(cleaned_cursor) > MAX_CURSOR_LENGTH:
            raise ValueError(f"cursor must be between 1 and {MAX_CURSOR_LENGTH} characters.")
        if start is not None or rows == 0:
            raise ValueError("Cursor pagination requires positive rows and no start parameter.")
        params["cursor"] = cleaned_cursor
    else:
        effective_start = 1 if start is None else start
        if not 1 <= effective_start <= MAX_START:
            raise ValueError(f"start must be between 1 and {MAX_START}.")
        if effective_start + rows - 1 > MAX_START:
            raise ValueError(f"Search pages must stay within the first {MAX_START} results.")
        params["start"] = effective_start

    # 6. Επαναλαμβανόμενα φίλτρα qf (π.χ. COUNTRY, TYPE, YEAR:[1901 TO 2000])
    if extra_qf:
        qf_candidates.extend(extra_qf)
    cleaned_qf = _clean_list(qf_candidates, "qf")
    if cleaned_qf:
        params["qf"] = cleaned_qf

    # 7. Δικαιώματα χρήσης ως ξεχωριστή παράμετρος reusability (όχι μέσα στο q)
    if reusability and reusability.strip():
        resolved_reusability = resolve_from_index(reusability, REUSABILITY_INDEX)
        if not resolved_reusability:
            raise ValueError(f"Unsupported reusability value: {reusability}")
        params["reusability"] = resolved_reusability
    elif open_rights:
        params["reusability"] = "open"

    # 8. Boolean φίλτρα ως πεζά strings ("true" / "false") για το API της Europeana
    for name, flag in (("media", media), ("thumbnail", thumbnail), ("landingpage", landingpage)):
        if flag is not None:
            params[name] = "true" if flag else "false"

    # 9. Προαιρετικές παράμετροι μίας τιμής (theme, sort, profile)
    for name, value in (("theme", theme), ("sort", sort), ("profile", profile)):
        if value and value.strip():
            cleaned = value.strip()
            if len(cleaned) > MAX_FILTER_VALUE_LENGTH:
                raise ValueError(f"{name} must be at most {MAX_FILTER_VALUE_LENGTH} characters.")
            params[name] = cleaned

    # 10. Προαιρετικές επαναλαμβανόμενες παράμετροι (colourpalette, facet)
    for name, items in (("colourpalette", colourpalette), ("facet", facet)):
        cleaned_items = _clean_list(items, name)
        if cleaned_items:
            params[name] = cleaned_items

    return params


@router.get("/filters")
def get_filter_options(lang: str = Query(default="en")):
    """Επιστρέφει τις διαθέσιμες επιλογές φίλτρων για να γεμίζουν δυναμικά τα dropdowns."""
    selected_lang = resolve_lang(lang)
    capitals = [
        {
            "key": key,
            "city": info["city"],
            "country": info["country"],
            "label": info.get("labels", {}).get(selected_lang, info["city"]),
            "labels": info.get("labels", {}),
        }
        for key, info in CAPITALS.items()
    ]
    return {
        "capitals": capitals,
        "topics": list(TOPIC_ALIASES.keys()),
        "media_types": list(MEDIA_TYPE_ALIASES.keys()),
        "reusability_options": list(REUSABILITY_ALIASES.keys()),
    }


@router.get("/items")
def search_items(
    q: str | None = Query(default=None, max_length=200),
    city: str | None = Query(default=None),
    topic: str | None = Query(default=None),
    media_type: str | None = Query(default=None, alias="type"),
    reusability: str | None = Query(default=None),
    open_rights: bool = Query(default=False),
    qf: list[str] | None = Query(default=None),
    media: bool | None = Query(default=None),
    thumbnail: bool | None = Query(default=None),
    landingpage: bool | None = Query(default=None),
    colourpalette: list[str] | None = Query(default=None),
    theme: str | None = Query(default=None),
    sort: str | None = Query(default=None),
    profile: str | None = Query(default=None),
    facet: list[str] | None = Query(default=None),
    start: int | None = Query(default=None, ge=1, le=1000),
    rows: int = Query(default=12, ge=0, le=100),
    cursor: str | None = Query(default=None, min_length=1, max_length=4096),
):
    """Δέχεται φιλικά φίλτρα από το frontend και καλεί απευθείας το europeana.py."""
    try:
        params = build_search_params(
            q=q, city=city, topic=topic, media_type=media_type,
            reusability=reusability, open_rights=open_rights, extra_qf=qf,
            media=media, thumbnail=thumbnail, landingpage=landingpage,
            colourpalette=colourpalette, theme=theme, sort=sort, profile=profile,
            facet=facet, start=start, rows=rows, cursor=cursor,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from None

    # Φτιάχνουμε εσωτερικό Request με το έτοιμο query string και το περνάμε στο europeana.py.
    # (Σημείωση: αν αργότερα προστεθούν dependencies στο search() του europeana.py, θα χρειαστεί ενημέρωση εδώ.)
    encoded_qs = urlencode(params, doseq=True).encode("utf-8")
    internal_request = StarletteRequest(
        {
            "type": "http",
            "method": "GET",
            "path": "/api/europeana/search",
            "headers": [],
            "query_string": encoded_qs,
        }
    )
    return europeana_raw_search(
        request=internal_request,
        q=params["q"],
        start=params.get("start"),
        rows=params["rows"],
        cursor=params.get("cursor"),
    )