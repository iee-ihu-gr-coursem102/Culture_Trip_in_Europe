# FastAPI, Flask, and MySQL

Uvicorn runs FastAPI and Flask on the same address. FastAPI serves the API
health endpoint and interactive documentation. Flask serves `Frontend/index.html`
at `/` and serves the remaining frontend pages and assets by their paths.

## Run locally on Windows

The batch files are in [Runnables/](../Runnables/).

- `setup.bat` checks for Python 3.12, installs it via Windows Package Manager if
  needed, and installs the dependencies in `Backend/.venv`.
- `start.bat` runs setup as needed and starts the server in the background. Server
  logs are in `Backend/.local-server/`.
- `close.bat` stops the server launched by `start.bat`.

The homepage is available at http://127.0.0.1:5000 and works before MySQL is configured.
The FastAPI health check is at http://127.0.0.1:5000/api/health and the interactive
API docs are at http://127.0.0.1:5000/docs.

## Local Europeana key

The server loads `Backend/.env` at startup. Each teammate copies
[`.env.example`](.env.example) to `.env` in the same folder, adds their key on the
`EUROPEANA_API_KEY=` line, and restarts the server after editing it.
Shared copies include `.env.example`. Each teammate keeps their `.env` local.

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

## Connect MySQL

The `Database/` folder holds the MySQL schema or dump. The
[database notes](../Database/README.md) show how to import it.

The developer sets these variables in the same PowerShell session before starting Flask.

```powershell
$env:MYSQL_USER = "your_mysql_user"
$env:MYSQL_PASSWORD = "your_mysql_password"
$env:MYSQL_DATABASE = "project_db"
```

The app uses `127.0.0.1:3306` by default. The `MYSQL_HOST` and `MYSQL_PORT`
variables configure a different address or port. Routes that need MySQL call
`get_db()`. Flask closes the connection after the request.
