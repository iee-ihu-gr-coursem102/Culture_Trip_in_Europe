"""Install and control the private Windows MySQL instance for this project."""

import hashlib
import os
import socket
import subprocess
import time
import zipfile
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.request import urlopen

import click
import mysql.connector

HOME_DIR = Path(__file__).resolve().parent / ".mysql"
PACKAGE = "mysql-8.4.9-winx64"
ARCHIVE = PACKAGE + ".zip"
SHA256 = "5795ba250e89290f7507ed3bcc6a655be373616abb58b877acdea71e1b8f4e8c"
BASE = HOME_DIR / PACKAGE
MYSQLD = BASE / "bin" / "mysqld.exe"
DATA = HOME_DIR / "data"
LOG = HOME_DIR / "mysql.log"
PID = HOME_DIR / "mysql.pid"
INIT = HOME_DIR / "initialize.sql"


def install():
    if MYSQLD.is_file():
        return
    HOME_DIR.mkdir(exist_ok=True)
    archive = HOME_DIR / ARCHIVE
    if not archive.is_file():
        print(f"Downloading MySQL 8.4.9 for Windows to {HOME_DIR}...", flush=True)
        for host in ("cdn.mysql.com", "dev.mysql.com/get"):
            url = f"https://{host}/Downloads/MySQL-8.4/{ARCHIVE}"
            try:
                with urlopen(url, timeout=45) as response, archive.with_suffix(".part").open("wb") as file:
                    while chunk := response.read(1024 * 1024):
                        file.write(chunk)
                archive.with_suffix(".part").replace(archive)
                break
            except OSError:
                continue
        else:
            raise click.ClickException(
                f"Unable to download MySQL. Check internet access or place {ARCHIVE} in {HOME_DIR} and retry."
            )

    with archive.open("rb") as file:
        if hashlib.file_digest(file, "sha256").hexdigest() != SHA256:
            raise click.ClickException(f"Invalid MySQL archive. Replace {archive} with the official ZIP.")
    print("Installing MySQL locally...", flush=True)
    with TemporaryDirectory(dir=HOME_DIR) as staging:
        with zipfile.ZipFile(archive) as package:
            package.extractall(staging)
        (Path(staging) / PACKAGE).rename(BASE)
    archive.unlink()


def mysql_args(data):
    return [
        str(MYSQLD), "--no-defaults", f"--basedir={BASE}", f"--datadir={data}",
        f"--log-error={LOG}", f"--pid-file={PID}", "--bind-address=127.0.0.1",
        f"--port={os.environ['MYSQL_PORT']}", "--mysqlx=0", "--local-infile=0",
    ]


def initialize_files():
    if DATA.exists():
        return
    print("Initializing MySQL data files...", flush=True)
    with TemporaryDirectory(dir=HOME_DIR) as staging:
        data = Path(staging) / "data"
        result = subprocess.run(
            mysql_args(data) + ["--initialize-insecure"],
            creationflags=subprocess.CREATE_NO_WINDOW,
        )
        if result.returncode:
            raise click.ClickException(f"MySQL initialization failed. Check {LOG} and the Visual C++ x64 runtime.")
        INIT.touch()
        data.rename(DATA)


def write_initial_accounts():
    # The bootstrap file is read by mysqld before it accepts connections.
    # Only the project account has access to the application database.
    password = os.environ["MYSQL_PASSWORD"].replace("\\", "\\\\").replace("'", "''")
    user = os.environ["MYSQL_USER"]
    admin = os.environ["MYSQL_ADMIN_PASSWORD"]
    statements = [
        f"ALTER USER 'root'@'localhost' IDENTIFIED BY '{admin}';",
        f"CREATE USER IF NOT EXISTS '{user}'@'localhost' IDENTIFIED BY '{password}';",
        f"GRANT ALL PRIVILEGES ON culture_trip_in_europe.* TO '{user}'@'localhost';",
    ]
    INIT.write_text("\n".join(statements) + "\n", encoding="utf-8")


def admin_connection():
    connection = mysql.connector.connect(
        host="127.0.0.1", port=int(os.environ["MYSQL_PORT"]), user="root",
        password=os.environ["MYSQL_ADMIN_PASSWORD"], connection_timeout=3,
    )
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT @@datadir")
            if Path(cursor.fetchone()[0]).resolve() != DATA.resolve():
                raise click.ClickException("This port belongs to another MySQL instance.")
        return connection
    except Exception:
        connection.close()
        raise


def port_open():
    # Windows may time out on connect() when no process is listening.
    with socket.socket() as probe:
        probe.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        try:
            probe.bind(("127.0.0.1", int(os.environ["MYSQL_PORT"])))
        except OSError as error:
            if error.winerror == 10048:
                return True
            raise
    return False


def start():
    if port_open():
        if not PID.exists():
            raise click.ClickException("MYSQL_PORT is in use. Choose another free port in Backend/.env.")
        with admin_connection():
            print("Reusing the running project MySQL instance.")
        return
    install()
    initialize_files()
    args = mysql_args(DATA)
    if INIT.exists():
        write_initial_accounts()
        args.append(f"--init-file={INIT}")
    print("Starting project MySQL...", flush=True)
    process = None
    try:
        process = subprocess.Popen(
            args, creationflags=subprocess.CREATE_NO_WINDOW,
            stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        )
        deadline = time.monotonic() + 60
        while time.monotonic() < deadline:
            if process.poll() is not None:
                raise click.ClickException(f"MySQL stopped during startup. Check {LOG}.")
            try:
                with admin_connection():
                    pass
            except mysql.connector.Error as error:
                if error.errno not in (2002, 2003, 2013, 2055):
                    raise
                time.sleep(0.5)
                continue
            INIT.unlink(missing_ok=True)
            return
        raise click.ClickException(f"MySQL startup timed out. Check {LOG}.")
    except BaseException:
        if process is not None and process.poll() is None:
            process.terminate()
            process.wait(timeout=10)
        if INIT.exists():
            INIT.write_text("", encoding="utf-8")
        raise


def stop():
    if not PID.exists() or not port_open():
        return
    with admin_connection() as connection, connection.cursor() as cursor:
        cursor.execute("SHUTDOWN")
    deadline = time.monotonic() + 60
    while PID.exists() and time.monotonic() < deadline:
        time.sleep(0.25)
    if PID.exists():
        raise click.ClickException(f"MySQL is still shutting down. Check {LOG}.")
    print("Project MySQL stopped.")
