import hashlib
import json
import sqlite3
from collections.abc import Callable
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path

from pydantic import ValidationError
from pyuca import Collator

from recipe_cleaning.read_csv import CleanManifest, CleanRecipe, IngredientAlias, IngredientsFile
from recipe_cleaning.recipes import MAX_PLAUSIBLE_DURATION_MINUTES
from recipe_cleaning.rules import (
    MIGRATIONS_FOLDER,
    PREVIEW_SAMPLE_IDS_FILE,
    RULES_FOLDER,
    OutputPaths,
    database_path,
)
from recipe_cleaning.write_files import file_sha256, rules_sha256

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


RERUN_HINT = "run npm run data:rebuild"
MANIFEST_FILE = "manifest.json"


class CleanFilesError(Exception):
    pass


@dataclass(frozen=True)
class CleanFilesLocation:
    clean_folder: Path
    source_csv: Path
    rules_folder: Path


@dataclass(frozen=True)
class CleanFiles:
    manifest: CleanManifest
    recipes: list[CleanRecipe]
    aliases: list[IngredientAlias]


def first_problem(error: ValidationError) -> str:
    problem = error.errors()[0]
    field = ".".join(str(part) for part in problem["loc"])
    return f"{field} {problem['msg']}"


def read_manifest(clean_folder: Path) -> CleanManifest:
    manifest_path = clean_folder / MANIFEST_FILE
    if not manifest_path.exists():
        raise CleanFilesError(f"{manifest_path} does not exist; {RERUN_HINT}")
    try:
        return CleanManifest.model_validate_json(manifest_path.read_text(encoding="utf-8"))
    except ValidationError as error:
        raise CleanFilesError(
            f"{manifest_path} has a different format ({first_problem(error)}); {RERUN_HINT}"
        ) from error


def check_fingerprints(manifest: CleanManifest, location: CleanFilesLocation) -> None:
    if file_sha256(location.source_csv) != manifest.source.sha256:
        raise CleanFilesError(f"the cleaned file was made from a different CSV; {RERUN_HINT}")
    if rules_sha256(location.rules_folder) != manifest.rules_sha256:
        raise CleanFilesError(
            f"the cleaning rules changed since the cleaned file was made; {RERUN_HINT}"
        )
    written_files = [
        (manifest.recipes_file, manifest.recipes_sha256),
        (manifest.ingredients_file, manifest.ingredients_sha256),
    ]
    for file_name, expected_sha256 in written_files:
        if file_sha256(location.clean_folder / file_name) != expected_sha256:
            raise CleanFilesError(f"{file_name} was changed after it was written; {RERUN_HINT}")


def read_recipe_lines(recipes_path: Path) -> list[CleanRecipe]:
    recipes = []
    with recipes_path.open(encoding="utf-8") as lines:
        for line_number, line in enumerate(lines, start=1):
            try:
                recipes.append(CleanRecipe.model_validate_json(line))
            except ValidationError as error:
                raise CleanFilesError(
                    f"line {line_number} of the cleaned file: {first_problem(error)}"
                ) from error
    return recipes


def read_ingredient_aliases(ingredients_path: Path) -> list[IngredientAlias]:
    try:
        text = ingredients_path.read_text(encoding="utf-8")
        return IngredientsFile.model_validate(json.loads(text)).aliases
    except ValidationError as error:
        raise CleanFilesError(
            f"{ingredients_path} has a different format ({first_problem(error)}); {RERUN_HINT}"
        ) from error


def check_aliases_cover_recipes(recipes: list[CleanRecipe], aliases: list[IngredientAlias]) -> None:
    canonical_by_alias = {alias.alias_name: alias.canonical_name for alias in aliases}
    for recipe in recipes:
        for source in recipe.ingredient_sources:
            if source.alias_name is None or source.position is None:
                continue
            canonical = canonical_by_alias.get(source.alias_name)
            if canonical != recipe.ingredients[source.position].name:
                raise CleanFilesError(
                    f"recipe {recipe.id}: ingredient name {source.alias_name!r} does not match "
                    f"the ingredients file; {RERUN_HINT}"
                )


def read_clean_files(location: CleanFilesLocation) -> CleanFiles:
    manifest = read_manifest(location.clean_folder)
    check_fingerprints(manifest, location)
    recipes = read_recipe_lines(location.clean_folder / manifest.recipes_file)
    if len(recipes) != manifest.recipes:
        raise CleanFilesError(
            f"the manifest lists {manifest.recipes} recipes but the file has {len(recipes)}"
        )
    aliases = read_ingredient_aliases(location.clean_folder / manifest.ingredients_file)
    check_aliases_cover_recipes(recipes, aliases)
    return CleanFiles(manifest, recipes, aliases)


DATASET_TABLE_PREFIX = "dataset_"
IMPORT_RUNS_TABLE = "dataset_import_runs"
STATEMENT_BREAKPOINT = "--> statement-breakpoint"
MAX_EXAMPLES = 5


class DatasetImportError(Exception):
    pass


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
    recipes: list[CleanRecipe]
    aliases: list[IngredientAlias]
    sample_ids: list[int]
    import_run: Callable[[WriteSummary], ImportRun]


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


def name_sort_ranks(recipes: list[CleanRecipe]) -> dict[int, int]:
    collator = Collator()
    in_order = sorted(
        recipes, key=lambda recipe: (collator.sort_key(recipe.name.lower()), recipe.id)
    )
    return {recipe.id: rank for rank, recipe in enumerate(in_order)}


def ingredient_ids(recipes: list[CleanRecipe]) -> dict[str, int]:
    names = {ingredient.name for recipe in recipes for ingredient in recipe.ingredients}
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
    "directions_raw, ingredients_list_raw, source_category, author_url, kcal, protein, "
    "carbohydrates, fat, duration_minutes, duration_minutes_raw, preparation_steps, servings, "
    "ingredient_count, ingredient_count_raw, avg_rating, duplicate_group_id, duplicate_of"
)


def recipe_row(recipe: CleanRecipe, sort_rank: int) -> tuple:
    return (
        recipe.id,
        recipe.url,
        recipe.name,
        recipe.name_raw,
        recipe.name.lower(),
        sort_rank,
        recipe.description,
        recipe.description_raw,
        recipe.directions_raw,
        recipe.ingredients_list_raw,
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
    database: sqlite3.Connection, recipes: list[CleanRecipe], aliases: list[IngredientAlias]
) -> None:
    sort_ranks = name_sort_ranks(recipes)
    id_by_name = ingredient_ids(recipes)
    insert_ingredients(database, id_by_name)
    insert_aliases(database, aliases, id_by_name)
    placeholders = ", ".join("?" * len(RECIPE_COLUMNS.split(",")))
    database.executemany(
        f"insert into dataset_recipes ({RECIPE_COLUMNS}) values ({placeholders})",
        [recipe_row(recipe, sort_ranks[recipe.id]) for recipe in recipes],
    )
    database.executemany(
        "insert into dataset_recipe_ingredients (recipe_id, position, ingredient_id, raw_name) "
        "values (?, ?, ?, ?)",
        [
            (recipe.id, position, id_by_name[ingredient.name], ingredient.raw_name)
            for recipe in recipes
            for position, ingredient in enumerate(recipe.ingredients)
        ],
    )
    database.executemany(
        "insert into dataset_recipe_directions (recipe_id, step_number, text) values (?, ?, ?)",
        [
            (recipe.id, step_number, step)
            for recipe in recipes
            for step_number, step in enumerate(recipe.directions, start=1)
        ],
    )
    database.executemany(
        "insert into dataset_recipe_ingredient_sources (recipe_id, source_position, raw_name, "
        "alias_name, position, merge_rule) values (?, ?, ?, ?, ?, ?)",
        [
            (
                recipe.id,
                source.source_position,
                source.raw_name,
                source.alias_name,
                source.position,
                source.merge_rule,
            )
            for recipe in recipes
            for source in recipe.ingredient_sources
        ],
    )
    database.executemany(
        "insert into dataset_recipe_quality_flags (recipe_id, flag, field, detail) "
        "values (?, ?, ?, ?)",
        [
            (recipe.id, flag.flag, flag.field, flag.detail)
            for recipe in recipes
            for flag in recipe.quality_flags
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


class MissingSampleError(Exception):
    pass


@dataclass(frozen=True)
class ImportSettings:
    source_csv: Path
    database: Path
    paths: OutputPaths


@dataclass(frozen=True)
class ImportInput:
    settings: ImportSettings
    started_at: datetime
    backup: Path | None
    clean_files: CleanFiles
    sample_ids: list[int]


def import_settings(source_csv: Path, paths: OutputPaths) -> ImportSettings:
    return ImportSettings(source_csv, database_path(paths), paths)


def iso_time(moment: datetime) -> str:
    return moment.astimezone(UTC).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def read_sample_ids(sample_file: Path = PREVIEW_SAMPLE_IDS_FILE) -> list[int]:
    return json.loads(sample_file.read_text(encoding="utf-8"))


def data_profile(recipes: list[CleanRecipe]) -> dict[str, object]:
    return {
        "recipesWithMergedIngredientEntries": sum(
            1 for recipe in recipes if recipe.merged_ingredient_entries > 0
        ),
        "mergedIngredientEntries": sum(recipe.merged_ingredient_entries for recipe in recipes),
        "durationOverLimitTreatedAsUnknown": sum(
            1
            for recipe in recipes
            if recipe.duration_minutes_raw is not None
            and recipe.duration_minutes_raw > MAX_PLAUSIBLE_DURATION_MINUTES
        ),
        "missingDuration": sum(1 for recipe in recipes if recipe.duration_minutes_raw is None),
        "missingRating": sum(1 for recipe in recipes if recipe.avg_rating is None),
        "missingAuthor": sum(1 for recipe in recipes if recipe.author_url is None),
        "recipesWithoutDirections": sum(1 for recipe in recipes if not recipe.directions),
        "recipesWithQualityFlags": sum(1 for recipe in recipes if recipe.quality_flags),
    }


def preview_sample_check(recipes: list[CleanRecipe], sample_ids: list[int]) -> dict[str, object]:
    imported_ids = {recipe.id for recipe in recipes}
    missing = [recipe_id for recipe_id in sample_ids if recipe_id not in imported_ids]
    return {
        "expected": len(sample_ids),
        "found": len(sample_ids) - len(missing),
        "missing": missing,
    }


def fingerprints_as_json(summary: WriteSummary) -> dict[str, dict[str, object]]:
    return {
        table: {"rows": fingerprint.rows, "sha256": fingerprint.sha256}
        for table, fingerprint in summary.protected_tables.items()
    }


def build_report(
    facts: ImportInput, summary: WriteSummary | None, finished_at: datetime
) -> dict[str, object]:
    manifest = facts.clean_files.manifest
    recipes = facts.clean_files.recipes
    settings = facts.settings
    return {
        "startedAt": iso_time(facts.started_at),
        "finishedAt": iso_time(finished_at),
        "durationSeconds": round((finished_at - facts.started_at).total_seconds(), 3),
        "database": str(settings.database),
        "backup": str(facts.backup) if facts.backup else None,
        "committed": summary is not None,
        "files": [
            {
                "file": str(settings.source_csv),
                "bytes": settings.source_csv.stat().st_size,
                "sha256": manifest.source.sha256,
                "rowsRead": manifest.rows_read,
                "rowsImported": len(recipes),
                "rowsRejected": manifest.rows_rejected,
                "rejections": "see data/cleaning-report.json",
            }
        ],
        "cleaning": {
            "cleaningVersion": manifest.cleaning_version,
            "cleanArtifactSha256": manifest.recipes_sha256,
            "ingredientsSha256": manifest.ingredients_sha256,
            "dictionarySha256": manifest.rules_sha256,
            "reviewPending": manifest.review_pending,
            "recipesImported": len(recipes),
            "ingredientNames": len(facts.clean_files.aliases),
        },
        "profile": data_profile(recipes),
        "previewSample": preview_sample_check(recipes, facts.sample_ids),
        "tableCounts": summary.table_counts if summary else None,
        "protectedTables": fingerprints_as_json(summary) if summary else None,
        "recipeReferences": "every recipe ID used by app_* tables exists" if summary else None,
    }


def write_report(report_path: Path, report: dict[str, object]) -> None:
    report_path.parent.mkdir(parents=True, exist_ok=True)
    report_path.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n", "utf-8")
    print(f"Report: {report_path}")


def print_summary(report: dict) -> None:
    cleaning = report["cleaning"]
    sample = report["previewSample"]
    print(
        f"Imported {cleaning['recipesImported']} cleaned recipes "
        f"(cleaning {cleaning['cleaningVersion']})"
    )
    print(f"Preview sample: {sample['found']} of {sample['expected']} recipes found")
    for table, count in (report["tableCounts"] or {}).items():
        print(f"  {table}: {count}")
    if report["protectedTables"] is not None:
        print(f"Unchanged: {len(report['protectedTables'])} app_* and kb_* tables")
    action = "Wrote" if report["committed"] else "Did not change"
    print(f"{action} {report['database']} in {report['durationSeconds']} s")


def import_run_record(facts: ImportInput, report: dict) -> ImportRun:
    manifest = facts.clean_files.manifest
    return ImportRun(
        started_at=report["startedAt"],
        finished_at=report["finishedAt"],
        source_path=str(facts.settings.source_csv),
        source_sha256=manifest.source.sha256,
        rows_read=manifest.rows_read,
        rows_imported=len(facts.clean_files.recipes),
        rows_rejected=manifest.rows_rejected,
        merged_ingredient_entries=report["profile"]["mergedIngredientEntries"],
        cleaning_version=manifest.cleaning_version,
        clean_artifact_sha256=manifest.recipes_sha256,
        dictionary_sha256=manifest.rules_sha256,
        review_pending=manifest.review_pending,
        report=json.dumps(report, ensure_ascii=False),
    )


def run_import(
    settings: ImportSettings,
    rules_folder: Path = RULES_FOLDER,
    sample_file: Path = PREVIEW_SAMPLE_IDS_FILE,
) -> dict:
    started_at = datetime.now(UTC)
    backup = backup_database(settings.database, settings.paths.backup_folder)
    if backup:
        print(f"Backed up the database to {backup}")
    else:
        print("No database yet; nothing to back up")
    location = CleanFilesLocation(settings.paths.clean_folder, settings.source_csv, rules_folder)
    clean_files = read_clean_files(location)
    facts = ImportInput(settings, started_at, backup, clean_files, read_sample_ids(sample_file))
    unwritten = build_report(facts, None, datetime.now(UTC))
    missing = unwritten["previewSample"]["missing"]
    if missing:
        print_summary(unwritten)
        write_report(settings.paths.import_report_file, unwritten)
        missing_text = ", ".join(str(recipe_id) for recipe_id in missing)
        raise MissingSampleError(
            f"the preview sample needs recipes that are missing: {missing_text}"
        )
    written: dict = {}

    def record_run(summary: WriteSummary) -> ImportRun:
        written.update(build_report(facts, summary, datetime.now(UTC)))
        return import_run_record(facts, written)

    write = DatasetWrite(clean_files.recipes, clean_files.aliases, facts.sample_ids, record_run)
    rebuild_dataset_tables(settings.database, write)
    print_summary(written)
    write_report(settings.paths.import_report_file, written)
    return written
