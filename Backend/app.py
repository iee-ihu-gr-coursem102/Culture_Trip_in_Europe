import os
from pathlib import Path

import click
from flask import Flask, abort, g, send_from_directory

PROJECT_DIR = Path(__file__).resolve().parents[1]
FRONTEND_DIR = PROJECT_DIR / "Frontend"
DATABASE_DIR = PROJECT_DIR / "Database"
GUEST_PAGES = {"index.html": "guest_index.html", "search.html": "guest_search.html"}

app = Flask(__name__, static_folder=None)


def connect_mysql(database):
    import mysql.connector

    return mysql.connector.connect(
        host=os.getenv("MYSQL_HOST", "127.0.0.1"),
        port=int(os.getenv("MYSQL_PORT", "3306")),
        user=os.environ["MYSQL_USER"],
        password=os.getenv("MYSQL_PASSWORD", ""),
        database=database,
    )


def get_db():
    if "mysql_db" not in g:
        g.mysql_db = connect_mysql(os.environ["MYSQL_DATABASE"])
    return g.mysql_db


@app.teardown_appcontext
def close_db(error):
    connection = g.pop("mysql_db", None)
    if connection is not None:
        connection.close()


@app.get("/")
@app.get("/<path:filename>")
def frontend_file(filename="index.html"):
    file_type = Path(filename).suffix.lower()
    if file_type not in {".html", ".css", ".js", ".png", ".jpg", ".jpeg", ".svg", ".webp", ".ico"}:
        abort(404)
    if filename in GUEST_PAGES and not (FRONTEND_DIR / filename).is_file():
        filename = GUEST_PAGES[filename]
    return send_from_directory(FRONTEND_DIR, filename)


@app.cli.command("import-db")
@click.argument("filename", default="schema.sql")
def import_db(filename):
    """Import a MySQL schema or dump from the Database folder."""
    sql_file = (DATABASE_DIR / filename).resolve()
    if sql_file.parent != DATABASE_DIR.resolve() or sql_file.suffix.lower() != ".sql":
        raise click.ClickException("Provide the name of a .sql file in Database/.")
    if not sql_file.is_file():
        raise click.ClickException(f"Database/{sql_file.name} was not found.")
    if not os.getenv("MYSQL_USER"):
        raise click.ClickException("Set MYSQL_USER before importing the SQL file.")

    import mysql.connector

    try:
        script = sql_file.read_text(encoding="utf-8-sig")
        with connect_mysql(os.getenv("MYSQL_DATABASE") or None) as connection:
            with connection.cursor() as cursor:
                cursor.execute(script)
                while True:
                    if cursor.with_rows:
                        cursor.fetchall()
                    if not cursor.nextset():
                        break
            connection.commit()
    except (OSError, UnicodeError, ValueError, mysql.connector.Error) as error:
        raise click.ClickException(str(error)) from error

    click.echo(f"Imported Database/{sql_file.name}.")
