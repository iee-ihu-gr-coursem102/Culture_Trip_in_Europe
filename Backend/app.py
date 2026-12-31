import os
import secrets
from pathlib import Path

import click
from flask import Flask, abort, g, jsonify, redirect, request, send_from_directory, session, url_for
from mysql.connector import Error as MySQLError
from werkzeug.security import check_password_hash

from repositories.users import UserRepository

PROJECT_DIR = Path(__file__).resolve().parents[1]
FRONTEND_DIR = PROJECT_DIR / "Frontend"
DATABASE_DIR = PROJECT_DIR / "Database"

app = Flask(__name__, static_folder=None)
app.secret_key = secrets.token_bytes(32)
app.config.update(SESSION_COOKIE_HTTPONLY=True, SESSION_COOKIE_SAMESITE="Lax")

LOGIN_PAGE = "common/login/login.html"
USER_HOME = "user/user_index/user_index.html"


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


@app.post("/api/login")
def login():
    data = request.get_json(silent=True)
    if not isinstance(data, dict) or not all(isinstance(data.get(key), str) for key in ("email", "password")):
        return jsonify(error="Συμπλήρωσε το email και τον κωδικό πρόσβασης."), 400

    email = data["email"].strip()
    password = data["password"]
    try:
        users = UserRepository(get_db())
        user = users.find_by_email(email) if email and password else None
        if not user or not check_password_hash(user["password_hash"], password):
            return jsonify(error="Λανθασμένο email ή κωδικός πρόσβασης."), 401
        users.record_login(user["user_id"])
    except MySQLError:
        return jsonify(error="Η σύνδεση δεν είναι διαθέσιμη αυτή τη στιγμή."), 503

    session.clear()
    session["user_id"] = user["user_id"]
    return jsonify(redirect=url_for("frontend_file", filename=USER_HOME))


@app.post("/logout")
def logout():
    session.clear()
    return redirect(url_for("frontend_file", filename=LOGIN_PAGE), code=303)


@app.get("/")
@app.get("/<path:filename>")
def frontend_file(filename="index.html"):
    file_type = Path(filename).suffix.lower()
    if file_type not in {".html", ".css", ".js", ".png", ".jpg", ".jpeg", ".svg", ".webp", ".ico"}:
        abort(404)
    if file_type == ".html" and filename.lower().startswith("user/"):
        if "user_id" not in session:
            return redirect(url_for("frontend_file", filename=LOGIN_PAGE))
        response = send_from_directory(FRONTEND_DIR, filename)
        response.cache_control.no_store = True
        return response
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
