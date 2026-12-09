import json
from collections import Counter
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path

from recipe_cleaning.clean_files import CleanFiles, CleanFilesLocation, read_clean_files
from recipe_cleaning.database import (
    DatasetWrite,
    ImportRecipe,
    ImportRun,
    WriteSummary,
    rebuild_dataset_tables,
    to_import_recipe,
)
from recipe_cleaning.database_safety import backup_database
from recipe_cleaning.paths import (
    PREVIEW_SAMPLE_IDS_FILE,
    RULES_FOLDER,
    OutputPaths,
    database_path,
)
from recipe_cleaning.pipeline import MAX_PLAUSIBLE_DURATION_MINUTES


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
    recipes: list[ImportRecipe]
    sample_ids: list[int]


def import_settings(source_csv: Path, paths: OutputPaths) -> ImportSettings:
    return ImportSettings(source_csv, database_path(paths), paths)


def iso_time(moment: datetime) -> str:
    return moment.astimezone(UTC).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def read_sample_ids(sample_file: Path = PREVIEW_SAMPLE_IDS_FILE) -> list[int]:
    return json.loads(sample_file.read_text(encoding="utf-8"))


def data_profile(recipes: list[ImportRecipe]) -> dict[str, object]:
    cleaned = [item.recipe for item in recipes]
    return {
        "recipesWithMergedIngredientEntries": sum(
            1 for recipe in cleaned if recipe.merged_ingredient_entries > 0
        ),
        "mergedIngredientEntries": sum(recipe.merged_ingredient_entries for recipe in cleaned),
        "durationOverLimitTreatedAsUnknown": sum(
            1
            for recipe in cleaned
            if recipe.duration_minutes_raw is not None
            and recipe.duration_minutes_raw > MAX_PLAUSIBLE_DURATION_MINUTES
        ),
        "missingDuration": sum(1 for recipe in cleaned if recipe.duration_minutes_raw is None),
        "missingRating": sum(1 for recipe in cleaned if recipe.avg_rating is None),
        "missingAuthor": sum(1 for recipe in cleaned if recipe.author_url is None),
        "recipesWithoutDirections": sum(1 for recipe in cleaned if not recipe.directions),
        "recipesWithQualityFlags": sum(1 for recipe in cleaned if recipe.quality_flags),
        "categories": dict(Counter(item.category for item in recipes)),
    }


def preview_sample_check(recipes: list[ImportRecipe], sample_ids: list[int]) -> dict[str, object]:
    imported_ids = {item.recipe.id for item in recipes}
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
                "rowsImported": len(facts.recipes),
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
            "recipesImported": len(facts.recipes),
            "ingredientNames": len(facts.clean_files.aliases),
        },
        "profile": data_profile(facts.recipes),
        "previewSample": preview_sample_check(facts.recipes, facts.sample_ids),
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
        rows_imported=len(facts.recipes),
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
    recipes = [to_import_recipe(recipe) for recipe in clean_files.recipes]
    facts = ImportInput(
        settings, started_at, backup, clean_files, recipes, read_sample_ids(sample_file)
    )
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

    write = DatasetWrite(recipes, clean_files.aliases, facts.sample_ids, record_run)
    rebuild_dataset_tables(settings.database, write)
    print_summary(written)
    write_report(settings.paths.import_report_file, written)
    return written
