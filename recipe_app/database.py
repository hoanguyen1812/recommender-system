import sqlite3
import threading
from pathlib import Path

from flask import Flask, current_app, g

BUSY_TIMEOUT_MILLISECONDS = 5000

_thread_state = threading.local()


def open_dataset_connection(path: Path) -> sqlite3.Connection:
    connection = sqlite3.connect(f"file:{path.as_posix()}?mode=ro&immutable=1", uri=True)
    connection.row_factory = sqlite3.Row
    return connection


def dataset_connection() -> sqlite3.Connection:
    path: Path = current_app.config["DATASET_DATABASE_PATH"]
    connections: dict[Path, sqlite3.Connection] = getattr(_thread_state, "dataset_connections", None) or {}
    _thread_state.dataset_connections = connections
    if path not in connections:
        connections[path] = open_dataset_connection(path)
    return connections[path]


def open_app_connection(path: Path) -> sqlite3.Connection:
    path.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(path, timeout=BUSY_TIMEOUT_MILLISECONDS / 1000, isolation_level=None)
    connection.row_factory = sqlite3.Row
    connection.execute(f"PRAGMA busy_timeout = {BUSY_TIMEOUT_MILLISECONDS}")
    connection.execute("PRAGMA foreign_keys = ON")
    return connection


def app_connection() -> sqlite3.Connection:
    if "app_connection" not in g:
        g.app_connection = open_app_connection(current_app.config["APP_DATABASE_PATH"])
    return g.app_connection


def close_app_connection(_error: BaseException | None = None) -> None:
    connection = g.pop("app_connection", None)
    if connection is not None:
        connection.close()


def register_database(app: Flask) -> None:
    app.teardown_appcontext(close_app_connection)
