import argparse
import sys
import time
from pathlib import Path

from recipe_cleaning.artefact import (
    ManifestInput,
    build_ingredients_file,
    file_sha256,
    manifest,
    rules_sha256,
    write_ingredients,
    write_json,
    write_manifest,
    write_recipes,
)
from recipe_cleaning.clean_files import CleanFilesError
from recipe_cleaning.database import DatasetImportError
from recipe_cleaning.database_safety import backup_database
from recipe_cleaning.dictionary import FalseFriendError
from recipe_cleaning.golden_diff import DiffSources, build_golden_diff, write_golden_diff
from recipe_cleaning.importer import MissingSampleError, import_settings, run_import
from recipe_cleaning.parse import read_source
from recipe_cleaning.paths import (
    REPOSITORY_ROOT,
    RULES_FOLDER,
    database_path,
    output_paths,
    source_csv_path,
)
from recipe_cleaning.pipeline import PipelineResult, run_pipeline
from recipe_cleaning.report import ReportInput, build_report
from recipe_cleaning.review import apply_answers, write_review_files
from recipe_cleaning.rules_files import load_rules
from recipe_cleaning.text_rules import TextCleaner

ALLOW_REJECTS = "--allow-rejects"
APPLY = "--apply"
MAX_REJECTIONS_PRINTED = 20
GOLDEN_FOLDER = REPOSITORY_ROOT / "web" / "src" / "test" / "golden"
CAPTURE_COMMAND = (
    '$env:CAPTURE_GOLDEN = "1"; $env:GOLDEN_OUTPUT_FOLDER = "../data/parity/after"; '
    "npm test --prefix web -- src/test/golden/capture.test.ts; "
    "Remove-Item Env:CAPTURE_GOLDEN, Env:GOLDEN_OUTPUT_FOLDER"
)


def display_path(path: Path) -> str:
    if path.is_relative_to(REPOSITORY_ROOT):
        return path.relative_to(REPOSITORY_ROOT).as_posix()
    return path.name


def run_cleaning(source_path: Path) -> PipelineResult:
    print(f"Reading {source_path}")
    result = run_pipeline(read_source(source_path), load_rules())
    cleaned, rejected = len(result.recipes), len(result.rejections)
    print(f"Read {result.rows_read} rows; cleaned {cleaned}, rejected {rejected}")
    for rejection in result.rejections[:MAX_REJECTIONS_PRINTED]:
        print(f"  line {rejection.line} (id {rejection.recipe_id}): {'; '.join(rejection.reasons)}")
    return result


def run_clean(allow_rejects: bool) -> int:
    started = time.perf_counter()
    source_path = source_csv_path()
    paths = output_paths()
    result = run_cleaning(source_path)
    if result.rejections and not allow_rejects:
        print(f"Stopped: fix the rejected rows or run again with {ALLOW_REJECTS}.", file=sys.stderr)
        return 1
    write_recipes(paths.recipes_file, result.recipes)
    write_ingredients(
        paths.ingredients_file, build_ingredients_file(result.resolution, result.alias_uses)
    )
    review = write_review_files(paths.review_folder, result)
    source_sha256 = file_sha256(source_path)
    current_rules_sha256 = rules_sha256(RULES_FOLDER)
    facts = ManifestInput(
        source_file=source_path,
        source_sha256=source_sha256,
        rules_sha256=current_rules_sha256,
        recipes_file=paths.recipes_file,
        ingredients_file=paths.ingredients_file,
        recipes=len(result.recipes),
        rows_read=result.rows_read,
        rows_rejected=len(result.rejections),
        review_pending=review.ingredient_aliases_pending,
    )
    written = manifest(facts)
    write_manifest(paths.manifest_file, written)
    report_facts = ReportInput(
        source_file=display_path(source_path),
        source_sha256=source_sha256,
        rules_sha256=current_rules_sha256,
        recipes_sha256=written.recipes_sha256,
        ingredients_sha256=written.ingredients_sha256,
        review=review,
    )
    write_json(paths.report_file, build_report(result, report_facts))
    print(f"Wrote {paths.clean_folder}, {paths.report_file} and {paths.review_folder}")
    print(
        f"Review queue: {review.ingredient_aliases_pending} ingredient names, "
        f"{review.text_pending} text flags, {review.spelling_words} spelling words, "
        f"{review.brand_phrases} brand phrases"
    )
    print(f"Done in {time.perf_counter() - started:.1f} s")
    return 0


def run_review(apply: bool) -> int:
    paths = output_paths()
    if apply:
        summary = apply_answers(paths.review_folder, RULES_FOLDER)
        print(
            f"Added {summary.aliases_added} ingredient answers, "
            f"{summary.allowed_words} allowed words, {summary.misspellings_added} misspellings, "
            f"{summary.brands_added} brands, "
            f"{summary.emphasis_added} emphasis words to {RULES_FOLDER}"
        )
        for problem in summary.skipped:
            print(f"  skipped {problem}")
        print("Now run: npm run data:clean")
        return 0
    result = run_cleaning(source_csv_path())
    review = write_review_files(paths.review_folder, result)
    pending = review.ingredient_aliases_pending
    print(f"Wrote {paths.review_folder}: {pending} ingredient names to review")
    return 0


def run_backup() -> int:
    database = database_path(output_paths())
    backup = backup_database(database, output_paths().backup_folder)
    if backup:
        print(f"Backed up {database} to {backup}")
    else:
        print(f"{database} does not exist yet; nothing to back up")
    return 0


def run_database_import() -> int:
    run_import(import_settings(source_csv_path(), output_paths()))
    return 0


def run_rebuild(allow_rejects: bool) -> int:
    cleaned = run_clean(allow_rejects)
    if cleaned != 0:
        return cleaned
    return run_database_import()


def run_golden_diff(
    before: Path | None, after: Path | None, before_database: Path | None, output: Path | None
) -> int:
    paths = output_paths()
    after_folder = after or paths.data_folder / "parity" / "after"
    if not (after_folder / "responses.json").exists():
        print(f"{after_folder} has no capture yet. In PowerShell, run:", file=sys.stderr)
        print(f"  {CAPTURE_COMMAND}", file=sys.stderr)
        return 1
    sources = DiffSources(
        before or GOLDEN_FOLDER, after_folder, database_path(paths), before_database
    )
    diff = build_golden_diff(sources, TextCleaner(load_rules()))
    markdown_path, json_path = write_golden_diff(diff, output or paths.data_folder / "parity-diff")
    summary = diff.as_json()
    for section in ("responses", "previewRecipes"):
        counts = summary[section]
        print(
            f"{section}: {counts['changed']} of {counts['compared']} changed, "
            f"{counts['changes']} values, {counts['unexplained']} unexplained"
        )
    print(f"Wrote {markdown_path} and {json_path}")
    return 0


def run_command(arguments: argparse.Namespace) -> int:
    if arguments.command == "clean":
        return run_clean(arguments.allow_rejects)
    if arguments.command == "review":
        return run_review(arguments.apply)
    if arguments.command == "backup":
        return run_backup()
    if arguments.command == "import":
        return run_database_import()
    if arguments.command == "golden-diff":
        return run_golden_diff(
            arguments.before, arguments.after, arguments.before_database, arguments.output
        )
    return run_rebuild(arguments.allow_rejects)


def main() -> None:
    parser = argparse.ArgumentParser(
        prog="recipe_cleaning", description="Clean the recipe CSV and import it into SQLite."
    )
    commands = parser.add_subparsers(dest="command", required=True)
    clean = commands.add_parser("clean", help="clean the CSV and write data/clean/")
    clean.add_argument(
        ALLOW_REJECTS, action="store_true", help="write the file even if rows were rejected"
    )
    review = commands.add_parser("review", help="rebuild data/review/, keeping your answers")
    review.add_argument(APPLY, action="store_true", help="copy your answers into rules/")
    commands.add_parser("backup", help="copy data/app.db to data/backups/")
    commands.add_parser("import", help="back up data/app.db, then load data/clean/ into it")
    rebuild = commands.add_parser("rebuild", help="clean, then import")
    rebuild.add_argument(
        ALLOW_REJECTS, action="store_true", help="import even if rows were rejected"
    )
    golden = commands.add_parser("golden-diff", help="explain how the golden answers changed")
    golden.add_argument(
        "--before", type=Path, help="folder with responses.json and preview-catalog.json"
    )
    golden.add_argument("--after", type=Path, help="folder captured with GOLDEN_OUTPUT_FOLDER")
    golden.add_argument(
        "--before-database",
        type=Path,
        help="backup of the database the before answers came from; explains rankings that moved",
    )
    golden.add_argument("--output", type=Path, help="report path without extension")
    arguments = parser.parse_args()
    try:
        sys.exit(run_command(arguments))
    except FalseFriendError as error:
        print(f"Stopped: a rule would merge false friends: {error}", file=sys.stderr)
    except (CleanFilesError, DatasetImportError, MissingSampleError) as error:
        print(f"Import stopped: {error}.", file=sys.stderr)
    sys.exit(1)


if __name__ == "__main__":
    main()
