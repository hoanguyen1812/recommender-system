import sqlite3
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path

from pyuca import Collator

from recipe_cleaning.categories import derive_category
from recipe_cleaning.database_safety import (
    TableFingerprint,
    changed_tables,
    missing_recipe_references,
    protected_table_fingerprints,
    table_names_with_prefix,
)
from recipe_cleaning.models import CleanRecipe, IngredientAlias
from recipe_cleaning.paths import MIGRATIONS_FOLDER

DATASET_TABLE_PREFIX = "dataset_"
IMPORT_RUNS_TABLE = "dataset_import_runs"
STATEMENT_BREAKPOINT = "--> statement-breakpoint"
MAX_EXAMPLES = 5


class DatasetImportError(Exception):
    pass


@dataclass(frozen=True)
class ImportRecipe:
    recipe: CleanRecipe
    name_lower: str
    category: str


@dataclass(frozen=True)
class ImportRun:
    started_at: str
    finished_at: str
    source_path: str
    source_sha256: str
    rows_read: int
    rows_imported: int
    rows_rejected: int
    merged_ingredient_entries: int
    cleaning_version: str
    clean_artifact_sha256: str
    dictionary_sha256: str
    review_pending: int
    report: str


@dataclass(frozen=True)
class WriteSummary:
    table_counts: dict[str, int]
    foreign_key_problems: int
    protected_tables: dict[str, TableFingerprint]


@dataclass(frozen=True)
class DatasetWrite:
    recipes: list[ImportRecipe]
    aliases: list[IngredientAlias]
    sample_ids: list[int]
    import_run: Callable[[WriteSummary], ImportRun]


def to_import_recipe(recipe: CleanRecipe) -> ImportRecipe:
    return ImportRecipe(recipe, recipe.name.lower(), derive_category(recipe.name))


def migration_statements(migrations_folder: Path = MIGRATIONS_FOLDER) -> list[str]:
    statements = []
    for migration in sorted(migrations_folder.glob("*.sql")):
        for statement in migration.read_text(encoding="utf-8").split(STATEMENT_BREAKPOINT):
            if statement.strip():
                statements.append(statement.strip())
    return statements


def drop_dataset_tables(database: sqlite3.Connection) -> None:
    for table in table_names_with_prefix(database, DATASET_TABLE_PREFIX):
        database.execute(f'drop table "{table}"')


def name_sort_ranks(recipes: list[ImportRecipe]) -> dict[int, int]:
    collator = Collator()
    in_order = sorted(
        recipes, key=lambda item: (collator.sort_key(item.name_lower), item.recipe.id)
    )
    return {item.recipe.id: rank for rank, item in enumerate(in_order)}


def ingredient_ids(recipes: list[ImportRecipe]) -> dict[str, int]:
    names = {ingredient.name for item in recipes for ingredient in item.recipe.ingredients}
    return {name: number for number, name in enumerate(sorted(names), start=1)}


def insert_ingredients(database: sqlite3.Connection, id_by_name: dict[str, int]) -> None:
    database.executemany(
        "insert into dataset_ingredients (id, name) values (?, ?)",
        [(ingredient_id, name) for name, ingredient_id in id_by_name.items()],
    )


def alias_row(alias: IngredientAlias, id_by_name: dict[str, int]) -> tuple:
    ingredient_id = id_by_name.get(alias.canonical_name)
    if ingredient_id is None:
        raise DatasetImportError(
            f"ingredient name {alias.alias_name!r} points to {alias.canonical_name!r}, "
            "which no recipe uses"
        )
    return (
        alias.alias_name,
        ingredient_id,
        alias.match_type,
        alias.confidence,
        alias.rule,
        alias.source,
        alias.recipe_uses,
    )


def insert_aliases(
    database: sqlite3.Connection, aliases: list[IngredientAlias], id_by_name: dict[str, int]
) -> None:
    database.executemany(
        "insert into dataset_ingredient_aliases (alias_name, ingredient_id, match_type, "
        "confidence, rule, source, recipe_uses) values (?, ?, ?, ?, ?, ?, ?)",
        [alias_row(alias, id_by_name) for alias in aliases],
    )


RECIPE_COLUMNS = (
    "id, url, name, name_raw, name_lower, name_sort_rank, description, description_raw, "
    "directions_raw, ingredients_list_raw, category, source_category, author_url, kcal, protein, "
    "carbohydrates, fat, duration_minutes, duration_minutes_raw, preparation_steps, servings, "
    "ingredient_count, ingredient_count_raw, avg_rating, duplicate_group_id, duplicate_of"
)


def recipe_row(item: ImportRecipe, sort_rank: int) -> tuple:
    recipe = item.recipe
    return (
        recipe.id,
        recipe.url,
        recipe.name,
        recipe.name_raw,
        item.name_lower,
        sort_rank,
        recipe.description,
        recipe.description_raw,
        recipe.directions_raw,
        recipe.ingredients_list_raw,
        item.category,
        recipe.source_category,
        recipe.author_url,
        recipe.kcal,
        recipe.protein,
        recipe.carbohydrates,
        recipe.fat,
        recipe.duration_minutes,
        recipe.duration_minutes_raw,
        recipe.preparation_steps,
        recipe.servings,
        len(recipe.ingredients),
        recipe.ingredient_count_raw,
        recipe.avg_rating,
        recipe.duplicate_group_id,
        recipe.duplicate_of,
    )


def insert_recipes(
    database: sqlite3.Connection, recipes: list[ImportRecipe], aliases: list[IngredientAlias]
) -> None:
    sort_ranks = name_sort_ranks(recipes)
    id_by_name = ingredient_ids(recipes)
    insert_ingredients(database, id_by_name)
    insert_aliases(database, aliases, id_by_name)
    placeholders = ", ".join("?" * len(RECIPE_COLUMNS.split(",")))
    database.executemany(
        f"insert into dataset_recipes ({RECIPE_COLUMNS}) values ({placeholders})",
        [recipe_row(item, sort_ranks[item.recipe.id]) for item in recipes],
    )
    database.executemany(
        "insert into dataset_recipe_ingredients (recipe_id, position, ingredient_id, raw_name) "
        "values (?, ?, ?, ?)",
        [
            (item.recipe.id, position, id_by_name[ingredient.name], ingredient.raw_name)
            for item in recipes
            for position, ingredient in enumerate(item.recipe.ingredients)
        ],
    )
    database.executemany(
        "insert into dataset_recipe_directions (recipe_id, step_number, text) values (?, ?, ?)",
        [
            (item.recipe.id, step_number, step)
            for item in recipes
            for step_number, step in enumerate(item.recipe.directions, start=1)
        ],
    )
    database.executemany(
        "insert into dataset_recipe_ingredient_sources (recipe_id, source_position, raw_name, "
        "alias_name, position, merge_rule) values (?, ?, ?, ?, ?, ?)",
        [
            (
                item.recipe.id,
                source.source_position,
                source.raw_name,
                source.alias_name,
                source.position,
                source.merge_rule,
            )
            for item in recipes
            for source in item.recipe.ingredient_sources
        ],
    )
    database.executemany(
        "insert into dataset_recipe_quality_flags (recipe_id, flag, field, detail) "
        "values (?, ?, ?, ?)",
        [
            (item.recipe.id, flag.flag, flag.field, flag.detail)
            for item in recipes
            for flag in item.recipe.quality_flags
        ],
    )


def insert_preview_sample(database: sqlite3.Connection, sample_ids: list[int]) -> None:
    database.executemany(
        "insert into dataset_preview_sample (recipe_id) values (?)",
        [(recipe_id,) for recipe_id in sample_ids],
    )


def insert_import_run(database: sqlite3.Connection, run: ImportRun) -> None:
    database.execute(
        "insert into dataset_import_runs (started_at, finished_at, source_path, source_sha256, "
        "rows_read, rows_imported, rows_rejected, merged_ingredient_entries, cleaning_version, "
        "clean_artifact_sha256, dictionary_sha256, review_pending, report) "
        "values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        (
            run.started_at,
            run.finished_at,
            run.source_path,
            run.source_sha256,
            run.rows_read,
            run.rows_imported,
            run.rows_rejected,
            run.merged_ingredient_entries,
            run.cleaning_version,
            run.clean_artifact_sha256,
            run.dictionary_sha256,
            run.review_pending,
            run.report,
        ),
    )


def count_tables(database: sqlite3.Connection) -> dict[str, int]:
    tables = table_names_with_prefix(database, DATASET_TABLE_PREFIX)
    return {
        table: database.execute(f'select count(*) from "{table}"').fetchone()[0]
        for table in sorted(tables)
        if table != IMPORT_RUNS_TABLE
    }


def count_foreign_key_problems(database: sqlite3.Connection) -> int:
    return len(database.execute("pragma foreign_key_check").fetchall())


def check_summary(
    database: sqlite3.Connection,
    summary: WriteSummary,
    protected_before: dict[str, TableFingerprint],
) -> None:
    if summary.foreign_key_problems > 0:
        raise DatasetImportError(
            f"{summary.foreign_key_problems} foreign key problems; nothing was changed"
        )
    changed = changed_tables(protected_before, summary.protected_tables)
    if changed:
        raise DatasetImportError(f"the import changed {', '.join(changed)}; nothing was changed")
    missing = missing_recipe_references(database)
    if missing:
        examples = ", ".join(f"{item.table} {item.recipe_id}" for item in missing[:MAX_EXAMPLES])
        raise DatasetImportError(
            f"user data refers to {len(missing)} recipes that would no longer exist "
            f"({examples}); nothing was changed"
        )


def write_dataset(database: sqlite3.Connection, write: DatasetWrite) -> WriteSummary:
    protected_before = protected_table_fingerprints(database)
    drop_dataset_tables(database)
    for statement in migration_statements():
        database.execute(statement)
    insert_recipes(database, write.recipes, write.aliases)
    insert_preview_sample(database, write.sample_ids)
    database.execute("analyze")
    summary = WriteSummary(
        table_counts=count_tables(database),
        foreign_key_problems=count_foreign_key_problems(database),
        protected_tables=protected_table_fingerprints(database),
    )
    check_summary(database, summary, protected_before)
    insert_import_run(database, write.import_run(summary))
    return summary


def rebuild_dataset_tables(database_path: Path, write: DatasetWrite) -> WriteSummary:
    database_path.parent.mkdir(parents=True, exist_ok=True)
    database = sqlite3.connect(database_path, isolation_level=None)
    try:
        database.execute("pragma foreign_keys = off")
        database.execute("begin immediate")
        try:
            summary = write_dataset(database, write)
            database.execute("commit")
            return summary
        except BaseException:
            database.execute("rollback")
            raise
    finally:
        database.close()
