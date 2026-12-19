import hashlib
import sqlite3
from dataclasses import dataclass
from pathlib import Path

from recipe_app.user_data.transactions import write_transaction

MIGRATIONS_FOLDER = Path(__file__).resolve().parent / "migrations"
STATEMENT_BREAKPOINT = "--> statement-breakpoint"
MIGRATIONS_TABLE = "__drizzle_migrations"


@dataclass(frozen=True)
class Migration:
    file_name: str
    created_at: int

    def sql(self) -> str:
        return (MIGRATIONS_FOLDER / self.file_name).read_text("utf-8")

    def statements(self) -> list[str]:
        parts = self.sql().split(STATEMENT_BREAKPOINT)
        return [part.strip() for part in parts if part.strip()]

    def hash(self) -> str:
        return hashlib.sha256(self.sql().encode("utf-8")).hexdigest()


# The timestamps come from drizzle's journal, so a database the old Next.js app migrated counts as up to date.
MIGRATIONS = (
    Migration("0000_app_tables.sql", 1796394376185),
    Migration("0001_recipe_ratings.sql", 1797224555937),
)


def create_migrations_table(connection: sqlite3.Connection) -> None:
    connection.execute(
        f'CREATE TABLE IF NOT EXISTS "{MIGRATIONS_TABLE}" '
        "(id SERIAL PRIMARY KEY, hash text NOT NULL, created_at numeric)"
    )


def latest_applied_time(connection: sqlite3.Connection) -> int | None:
    row = connection.execute(
        f'SELECT created_at FROM "{MIGRATIONS_TABLE}" ORDER BY created_at DESC LIMIT 1'
    ).fetchone()
    if row is None:
        return None
    return int(row["created_at"])


def apply_migration(connection: sqlite3.Connection, migration: Migration) -> None:
    for statement in migration.statements():
        connection.execute(statement)
    connection.execute(
        f'INSERT INTO "{MIGRATIONS_TABLE}" ("hash", "created_at") VALUES (?, ?)',
        (migration.hash(), migration.created_at),
    )


def apply_migrations(connection: sqlite3.Connection) -> None:
    with write_transaction(connection):
        create_migrations_table(connection)
        latest = latest_applied_time(connection)
        for migration in MIGRATIONS:
            if latest is None or latest < migration.created_at:
                apply_migration(connection, migration)
