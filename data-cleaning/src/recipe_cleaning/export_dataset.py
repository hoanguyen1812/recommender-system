import gzip
import hashlib
import json
import shutil
import sqlite3
from dataclasses import dataclass
from pathlib import Path

from recipe_cleaning.rules import REPOSITORY_ROOT, database_path, output_paths

DEPLOY_FOLDER = REPOSITORY_ROOT / "dataset"
DEPLOY_FILE_NAME = "recipes.sqlite.gz"
MANIFEST_FILE_NAME = "manifest.json"
COPY_CHUNK_BYTES = 1024 * 1024

DEPLOY_SCHEMA = """
CREATE TABLE dataset_recipes (
    id integer PRIMARY KEY NOT NULL,
    url text NOT NULL,
    name text NOT NULL,
    name_lower text NOT NULL,
    name_sort_rank integer NOT NULL,
    description text NOT NULL,
    kcal real NOT NULL,
    protein real NOT NULL,
    carbohydrates real NOT NULL,
    fat real NOT NULL,
    duration_minutes real,
    preparation_steps integer NOT NULL,
    servings integer NOT NULL,
    ingredient_count integer NOT NULL,
    avg_rating real,
    duplicate_group_id integer,
    duplicate_of integer
);
CREATE UNIQUE INDEX dataset_recipes_name_sort_rank ON dataset_recipes (name_sort_rank);
CREATE INDEX dataset_recipes_rating ON dataset_recipes (avg_rating, id);
CREATE INDEX dataset_recipes_duration ON dataset_recipes (duration_minutes, id);

CREATE TABLE dataset_ingredients (
    id integer PRIMARY KEY NOT NULL,
    name text NOT NULL UNIQUE
);

CREATE TABLE dataset_ingredient_aliases (
    alias_name text PRIMARY KEY NOT NULL,
    ingredient_id integer NOT NULL,
    match_type text NOT NULL,
    confidence real NOT NULL,
    rule text NOT NULL,
    source text NOT NULL,
    recipe_uses integer NOT NULL
);

CREATE TABLE dataset_recipe_ingredients (
    recipe_id integer NOT NULL,
    position integer NOT NULL,
    ingredient_id integer NOT NULL,
    PRIMARY KEY (recipe_id, position)
) WITHOUT ROWID;
CREATE INDEX dataset_recipe_ingredients_ingredient ON dataset_recipe_ingredients (ingredient_id);

CREATE TABLE dataset_recipe_directions (
    recipe_id integer NOT NULL,
    step_number integer NOT NULL,
    text text NOT NULL,
    PRIMARY KEY (recipe_id, step_number)
) WITHOUT ROWID;

CREATE TABLE dataset_preview_sample (
    recipe_id integer PRIMARY KEY NOT NULL
);

CREATE TABLE dataset_import_runs (
    id integer PRIMARY KEY NOT NULL,
    finished_at text NOT NULL,
    source_path text NOT NULL,
    source_sha256 text NOT NULL,
    rows_read integer NOT NULL,
    rows_imported integer NOT NULL,
    rows_rejected integer NOT NULL,
    cleaning_version text
);
"""

COPY_STATEMENTS = (
    """INSERT INTO dataset_recipes SELECT id, url, name, name_lower, name_sort_rank, description,
        kcal, protein, carbohydrates, fat, duration_minutes, preparation_steps, servings,
        ingredient_count, avg_rating, duplicate_group_id, duplicate_of
        FROM source.dataset_recipes ORDER BY id""",
    "INSERT INTO dataset_ingredients SELECT id, name FROM source.dataset_ingredients ORDER BY id",
    """INSERT INTO dataset_ingredient_aliases SELECT alias_name, ingredient_id, match_type,
        confidence, rule, source, recipe_uses FROM source.dataset_ingredient_aliases
        ORDER BY alias_name""",
    """INSERT INTO dataset_recipe_ingredients SELECT recipe_id, position, ingredient_id
        FROM source.dataset_recipe_ingredients ORDER BY recipe_id, position""",
    """INSERT INTO dataset_recipe_directions SELECT recipe_id, step_number, text
        FROM source.dataset_recipe_directions ORDER BY recipe_id, step_number""",
    """INSERT INTO dataset_preview_sample SELECT recipe_id
        FROM source.dataset_preview_sample ORDER BY recipe_id""",
    """INSERT INTO dataset_import_runs SELECT id, finished_at, source_path, source_sha256,
        rows_read, rows_imported, rows_rejected, cleaning_version
        FROM source.dataset_import_runs ORDER BY id""",
)

COUNTED_TABLES = (
    "dataset_recipes",
    "dataset_ingredients",
    "dataset_ingredient_aliases",
    "dataset_recipe_ingredients",
    "dataset_recipe_directions",
    "dataset_preview_sample",
)


@dataclass(frozen=True)
class ExportResult:
    compressed_file: Path
    database_bytes: int
    compressed_bytes: int
    database_sha256: str
    row_counts: dict[str, int]


def sha256_of(file: Path) -> str:
    digest = hashlib.sha256()
    with file.open("rb") as handle:
        for chunk in iter(lambda: handle.read(COPY_CHUNK_BYTES), b""):
            digest.update(chunk)
    return digest.hexdigest()


def build_deploy_database(source: Path, target: Path) -> dict[str, int]:
    target.unlink(missing_ok=True)
    connection = sqlite3.connect(f"file:{target.as_posix()}", uri=True)
    try:
        connection.executescript(DEPLOY_SCHEMA)
        connection.execute("ATTACH DATABASE ? AS source", (f"file:{source.as_posix()}?mode=ro",))
        with connection:
            for statement in COPY_STATEMENTS:
                connection.execute(statement)
        connection.execute("DETACH DATABASE source")
        connection.execute("ANALYZE")
        connection.execute("VACUUM")
        return {
            table: connection.execute(f"SELECT count(*) FROM {table}").fetchone()[0]
            for table in COUNTED_TABLES
        }
    finally:
        connection.close()


def compress_deterministically(source: Path, target: Path) -> None:
    with (
        source.open("rb") as raw,
        target.open("wb") as packed,
        gzip.GzipFile(filename="", mode="wb", fileobj=packed, mtime=0, compresslevel=9) as stream,
    ):
        shutil.copyfileobj(raw, stream, COPY_CHUNK_BYTES)


def export_dataset(source: Path | None = None, deploy_folder: Path = DEPLOY_FOLDER) -> ExportResult:
    source = source or database_path(output_paths())
    if not source.exists():
        raise FileNotFoundError(f"{source} does not exist; run npm run data:rebuild first")
    deploy_folder.mkdir(parents=True, exist_ok=True)
    plain_file = deploy_folder / "recipes.sqlite.tmp"
    compressed_file = deploy_folder / DEPLOY_FILE_NAME
    try:
        row_counts = build_deploy_database(source.resolve(), plain_file)
        database_sha256 = sha256_of(plain_file)
        database_bytes = plain_file.stat().st_size
        compress_deterministically(plain_file, compressed_file)
    finally:
        plain_file.unlink(missing_ok=True)
    manifest = {
        "file": DEPLOY_FILE_NAME,
        "databaseSha256": database_sha256,
        "databaseBytes": database_bytes,
        "rowCounts": row_counts,
    }
    (deploy_folder / MANIFEST_FILE_NAME).write_text(json.dumps(manifest, indent=2) + "\n", "utf-8")
    return ExportResult(
        compressed_file=compressed_file,
        database_bytes=database_bytes,
        compressed_bytes=compressed_file.stat().st_size,
        database_sha256=database_sha256,
        row_counts=row_counts,
    )
