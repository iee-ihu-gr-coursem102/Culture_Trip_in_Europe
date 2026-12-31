# FastAPI, Flask, and MySQL

Uvicorn runs FastAPI and Flask on the same address. FastAPI serves the API
health endpoint and interactive documentation. Flask serves `Frontend/index.html`
at `/` and serves the remaining frontend pages and assets by their paths.

## Run locally on Windows

The batch files are in [Runnables/](../Runnables/).

- `setup.bat` checks for Python 3.12, installs it via Windows Package Manager if
  needed, and installs the dependencies in `Backend/.venv`.
- `start.bat` runs setup as needed and starts MySQL and the web server in the background. Server
  logs are in `Backend/.local-server/`.
- `close.bat` stops both servers launched by `start.bat`.

The homepage opens at http://127.0.0.1:5000 or port 5001 if 5000 is busy.
Use the port printed by the launcher for all URLs below.
The FastAPI health check is at http://127.0.0.1:5000/api/health and the interactive
API docs are at http://127.0.0.1:5000/docs.

## First launch

Run `Runnables\start.bat` on 64-bit Windows. The launcher downloads and checks
the MySQL 8.4.9 ZIP on the first run, installs it under `Backend/.mysql/`, and
starts its own local instance on `127.0.0.1:3307`. The first run needs internet
access and the Microsoft Visual C++ x64 runtime. If the download fails, place
`mysql-8.4.9-winx64.zip` from the official MySQL download site in `Backend/.mysql/`
and run the launcher again.

The terminal asks for missing settings and saves them in `Backend/.env`.

- `MYSQL_USER` is the project login. Press Enter for `culture_trip`.
- `MYSQL_PASSWORD` is hidden. Press Enter to generate a password.
- `MYSQL_ADMIN_PASSWORD` is generated for the local administrator and used for
  startup checks and shutdown.
- `EUROPEANA_API_KEY` is hidden. Press Enter to skip search setup or put the
  key after `EUROPEANA_API_KEY=` in `Backend/.env` and restart.
- `MYSQL_PORT` defaults to 3307. If it is occupied, choose a free port before starting.

The launcher imports `Database/schema.sql` for a missing or empty database.
Existing tables are preserved. An incomplete schema requires manual review.
The database files live in `Backend/.mysql/data/`. Keep the credentials in
`Backend/.env` with that installation. Changing a password in the file alone
does not change the MySQL account. Share only `.env.example` with teammates.
Exclude `.mysql/`, `.venv/`, and `.local-server/` when distributing the project.
The MySQL log is in `Backend/.mysql/mysql.log`.

## Local test account

Each launch creates the test account if its email is missing. In the login page,
use `test@testmail.com` with password `test`. The launcher preserves an existing
account, including its password and saved routes. These credentials are for local
development only.

## Europeana search endpoint

The frontend calls `GET /api/europeana/search` for searches, filters, and
pagination. For example:

```javascript
const params = new URLSearchParams({ q: "Athens", rows: "12" });
params.append("qf", "TYPE:IMAGE");
params.append("qf", "YEAR:[1900 TO 1950]");
const response = await fetch(`/api/europeana/search?${params}`);
const data = await response.json();
```

Successful requests return `items`, `total`, `start`, and `rows`. An empty result
has an empty `items` array. The frontend can show placeholders for missing item
metadata. Failed requests return an HTTP error with a JSON `detail` field.

The API specialist adds supported Europeana query parameters to `SEARCH_FILTERS`
in [europeana.py](europeana.py). The map value is `True` for repeatable parameters
and `False` for single-value parameters. The frontend can then pass the new
parameter to the same endpoint.
