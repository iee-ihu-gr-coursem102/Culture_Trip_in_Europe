# Flask and MySQL starter

Flask serves HTML from `Frontend/`, CSS from `Frontend/css/`, and JavaScript from
`Frontend/js/`. A fresh checkout serves `guest_index.html` as the homepage and
`guest_search.html` at `/search.html`. If `index.html` or `search.html` is present,
Flask serves that file at its corresponding URL.

## Run locally on Windows

The batch files are in [Runnables/](../Runnables/).

- `setup.bat` checks for Python 3.12, installs it via Windows Package Manager if
  needed, and installs the dependencies in `Backend/.venv`.
- `start.bat` runs setup as needed and starts Flask in the background. Server
  logs are in `Backend/.local-server/`.
- `close.bat` stops the Flask process launched by `start.bat`.

The homepage is available at http://127.0.0.1:5000 and works before MySQL is configured.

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
