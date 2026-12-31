from pathlib import Path

from a2wsgi import WSGIMiddleware
from dotenv import load_dotenv
from fastapi import FastAPI

from app import app as flask_app
from europeana import router as europeana_router
from europeana_search import router as search_router  # ή: from Backend.europeana_search import router as search_router

load_dotenv(Path(__file__).with_name(".env"), interpolate=False, override=True)

app = FastAPI(title="CultureTrip Europe API")


@app.get("/api/health")
def health():
    return {"status": "ok"}


app.include_router(europeana_router)
app.include_router(search_router)
app.mount("/", WSGIMiddleware(flask_app))
