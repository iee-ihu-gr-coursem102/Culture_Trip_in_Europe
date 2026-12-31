"""Interactive setup for the Windows launcher, before Uvicorn starts."""

import os
import re
import secrets
import sys
from getpass import getpass
from pathlib import Path

import click
import mysql.connector
from dotenv import dotenv_values, load_dotenv, set_key

from werkzeug.security import generate_password_hash

import local_mysql
from app import DATABASE_DIR, connect_mysql
from repositories.errors import EmailAlreadyExists
from repositories.users import UserRepository

ENV_FILE = Path(__file__).with_name(".env")
DATABASE = "culture_trip_in_europe"
TABLES = {"users", "routes", "capitals", "items", "stops"}


def configure():
    settings = dotenv_values(ENV_FILE, interpolate=False)
    updates = {}
    print("Local database settings are stored in Backend/.env.")
    print("To add or replace the Europeana key, edit EUROPEANA_API_KEY= in Backend/.env and restart.")
    print("Use the MySQL credentials saved in that file for this local database.")
    if local_mysql.DATA.exists() and not all(settings.get(name) for name in (
        "MYSQL_USER", "MYSQL_PASSWORD", "MYSQL_ADMIN_PASSWORD"
    )):
        raise click.ClickException("Restore this installation's MySQL credentials in Backend/.env.")
    if not settings.get("MYSQL_USER"):
        updates["MYSQL_USER"] = click.prompt("MYSQL_USER", default="culture_trip").strip()
    user = updates.get("MYSQL_USER", settings.get("MYSQL_USER"))
    if not re.fullmatch(r"[a-zA-Z][a-zA-Z0-9_]{0,31}", user) or user.lower() == "root":
        raise click.ClickException("Set MYSQL_USER to a project username such as culture_trip in Backend/.env.")
    if not settings.get("MYSQL_PASSWORD"):
        password = getpass("MYSQL_PASSWORD (Enter to generate a private password): ")
        updates["MYSQL_PASSWORD"] = password or secrets.token_urlsafe(32)
        if not password:
            print("Generated a MySQL password for Backend/.env.")
    if not settings.get("MYSQL_ADMIN_PASSWORD"):
        updates["MYSQL_ADMIN_PASSWORD"] = secrets.token_urlsafe(32)
    if any(ord(char) < 32 for char in updates.get("MYSQL_PASSWORD", settings.get("MYSQL_PASSWORD", ""))):
        raise click.ClickException("MYSQL_PASSWORD must be a single line without control characters.")
    if not settings.get("EUROPEANA_API_KEY"):
        print("Get a key at https://www.europeana.eu/en/how-to-register-for-and-manage-an-api-key")
        key = getpass("EUROPEANA_API_KEY (Enter to skip search setup): ").strip()
        if key:
            updates["EUROPEANA_API_KEY"] = key
    for name, default in {
        "MYSQL_HOST": "127.0.0.1",
        "MYSQL_PORT": "3307",
        "MYSQL_DATABASE": DATABASE,
        "EUROPEANA_API_KEY": "",
    }.items():
        if not settings.get(name):
            updates.setdefault(name, default)
    for name, value in updates.items():
        set_key(str(ENV_FILE), name, value)
    if updates:
        print("Saved settings in Backend/.env. Keep this file private.")
    load_settings()


def load_settings():
    load_dotenv(ENV_FILE, interpolate=False, override=True)
    if os.getenv("MYSQL_DATABASE") != DATABASE:
        raise click.ClickException(f"Set MYSQL_DATABASE={DATABASE} in Backend/.env.")
    if os.getenv("MYSQL_HOST") != "127.0.0.1" or not 1 <= int(os.getenv("MYSQL_PORT", "0")) <= 65535:
        raise click.ClickException("Use MYSQL_HOST=127.0.0.1 and a valid MYSQL_PORT in Backend/.env.")
    if not os.getenv("MYSQL_ADMIN_PASSWORD"):
        raise click.ClickException("Restore MYSQL_ADMIN_PASSWORD in Backend/.env.")
    if not re.fullmatch(r"[A-Za-z0-9_-]+", os.environ["MYSQL_ADMIN_PASSWORD"]):
        raise click.ClickException("Use the generated MYSQL_ADMIN_PASSWORD from Backend/.env.")


def ensure_test_user(connection):
    users = UserRepository(connection)
    email = "test@testmail.com"
    if users.find_by_email(email) is not None:
        return
    try:
        users.create(email, generate_password_hash("test"), "Test User")
    except EmailAlreadyExists:
        # Another launcher created the account first.
        return
    print(f"Created local test account: {email}")


def initialize_database():
    # Connect without selecting a database so the first run can create it.
    with connect_mysql(None) as connection, connection.cursor() as cursor:
        cursor.execute("SELECT GET_LOCK(%s, 15)", (DATABASE + "_setup",))
        if cursor.fetchone()[0] != 1:
            raise click.ClickException("Database setup is busy. Try again shortly.")
        cursor.execute(
            "SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = %s",
            (DATABASE,),
        )
        existing = {row[0] for row in cursor.fetchall()}
        if not existing:
            print(f"Initializing {DATABASE} from Database/schema.sql...")
            script = (DATABASE_DIR / "schema.sql").read_text(encoding="utf-8-sig")
            cursor.execute(script)
            while cursor.nextset():
                pass
            connection.commit()
        elif not TABLES.issubset(existing):
            missing = ", ".join(sorted(TABLES - existing))
            raise click.ClickException(f"Incomplete database. Missing tables: {missing}. Check the migrations.")
        connection.database = DATABASE
        ensure_test_user(connection)
        print(f"MySQL database {DATABASE} is ready.")


if __name__ == "__main__":
    try:
        if sys.argv[1:] == ["close"]:
            if local_mysql.PID.exists():
                load_settings()
                local_mysql.stop()
        else:
            configure()
            local_mysql.start()
            try:
                initialize_database()
            except BaseException:
                local_mysql.stop()
                raise
    except (KeyboardInterrupt, EOFError, click.Abort):
        raise SystemExit("Setup cancelled.")
    except click.ClickException as error:
        raise SystemExit(error.format_message())
    except mysql.connector.Error as error:
        if error.errno in (1044, 1045, 1698):
            raise SystemExit("Check the MySQL credentials and permissions in Backend/.env.")
        if error.errno in (2002, 2003, 2005):
            raise SystemExit("Check MYSQL_HOST and MYSQL_PORT in Backend/.env and the log in Backend/.mysql/mysql.log.")
        raise SystemExit(f"MySQL setup failed (error {error.errno}). Check Database/schema.sql and account permissions.")
    except (OSError, ValueError):
        raise SystemExit("Check Backend/.env, MYSQL_PORT and access to Backend/.mysql and Database/schema.sql.")
