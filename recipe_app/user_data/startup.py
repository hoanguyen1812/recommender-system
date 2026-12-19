import sqlite3

from flask import Flask

from recipe_app.database import app_connection
from recipe_app.user_data.http import STORE_OPTIONS_KEY
from recipe_app.user_data.js_compat import iso_timestamp
from recipe_app.user_data.knowledge_base import seed_knowledge_base
from recipe_app.user_data.migrations import apply_migrations
from recipe_app.user_data.store import StoreOptions, current_time
from recipe_app.user_data.transactions import write_transaction

DEMO_USERS = (
    ("admin", "admin", "Admin"),
    ("user", "user", "User"),
)


def seed_demo_users(connection: sqlite3.Connection, now: str) -> None:
    with write_transaction(connection):
        connection.executemany(
            "INSERT INTO app_users (id, role, display_name, created_at) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING",
            [(user_id, role, display_name, now) for user_id, role, display_name in DEMO_USERS],
        )


def prepare_app_database(connection: sqlite3.Connection) -> None:
    connection.execute("PRAGMA journal_mode = WAL")
    apply_migrations(connection)
    seed_demo_users(connection, iso_timestamp(current_time()))
    seed_knowledge_base(connection)


def initialise_user_data(app: Flask) -> None:
    app.config.setdefault(STORE_OPTIONS_KEY, StoreOptions())
    prepare_app_database(app_connection())
