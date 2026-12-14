from pathlib import Path

from a2wsgi import WSGIMiddleware
from dotenv import load_dotenv
from fastapi import FastAPI

from app import app as flask_app
from europeana import router as europeana_router

load_dotenv(Path(__file__).with_name(".env"))

app = FastAPI(title="CultureTrip Europe API")


@app.get("/api/health")
def health():
    return {"status": "ok"}


app.include_router(europeana_router)
app.mount("/", WSGIMiddleware(flask_app))
