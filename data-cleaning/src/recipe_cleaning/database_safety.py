import hashlib
import sqlite3
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path

PROTECTED_TABLE_PREFIXES = ("app_", "kb_")
RECIPE_REFERENCES = (
    ("app_search_opened_recipes", "recipe_id"),
    ("app_meal_plan_items", "recipe_id"),
    ("app_interaction_events", "recipe_id"),
    ("app_recipe_ratings", "recipe_id"),
)


@dataclass(frozen=True)
class TableFingerprint:
    rows: int
    sha256: str


@dataclass(frozen=True)
class MissingRecipeReference:
    table: str
    recipe_id: int


def backup_file_name(now: datetime) -> str:
    timestamp = now.astimezone(UTC).strftime("%Y-%m-%dT%H-%M-%S-%f")[:-3]
    return f"app-{timestamp}Z.db"


def backup_database(
    database_path: Path, backup_folder: Path, now: datetime | None = None
) -> Path | None:
    if not database_path.exists():
        return None
    backup_folder.mkdir(parents=True, exist_ok=True)
    target = backup_folder / backup_file_name(now or datetime.now(UTC))
    source = sqlite3.connect(f"file:{database_path.as_posix()}?mode=ro", uri=True)
    copy = sqlite3.connect(target)
    try:
        source.backup(copy)
    finally:
        copy.close()
        source.close()
    return target


def table_names_with_prefix(database: sqlite3.Connection, prefix: str) -> list[str]:
    rows = database.execute(
        "select name from sqlite_master where type = 'table' and substr(name, 1, length(?)) = ? "
        "order by name",
        (prefix, prefix),
    )
    return [name for (name,) in rows]


def table_exists(database: sqlite3.Connection, table: str) -> bool:
    row = database.execute(
        "select 1 from sqlite_master where type = 'table' and name = ?", (table,)
    ).fetchone()
    return row is not None


def fingerprint_table(database: sqlite3.Connection, table: str) -> TableFingerprint:
    column_count = len(database.execute(f'pragma table_info("{table}")').fetchall())
    order_by = ", ".join(str(position) for position in range(1, column_count + 1))
    digest = hashlib.sha256()
    rows = 0
    for row in database.execute(f'select * from "{table}" order by {order_by}'):
        digest.update(f"{row!r}\n".encode())
        rows += 1
    return TableFingerprint(rows, digest.hexdigest())


def protected_table_fingerprints(database: sqlite3.Connection) -> dict[str, TableFingerprint]:
    return {
        table: fingerprint_table(database, table)
        for prefix in PROTECTED_TABLE_PREFIXES
        for table in table_names_with_prefix(database, prefix)
    }


def changed_tables(
    before: dict[str, TableFingerprint], after: dict[str, TableFingerprint]
) -> list[str]:
    tables = set(before) | set(after)
    return sorted(table for table in tables if before.get(table) != after.get(table))


def missing_recipe_references(database: sqlite3.Connection) -> list[MissingRecipeReference]:
    missing = []
    for table, column in RECIPE_REFERENCES:
        if not table_exists(database, table):
            continue
        rows = database.execute(
            f'select distinct "{column}" from "{table}" where "{column}" is not null '
            f'and "{column}" not in (select id from dataset_recipes) order by 1'
        )
        missing.extend(MissingRecipeReference(table, recipe_id) for (recipe_id,) in rows)
    return missing
