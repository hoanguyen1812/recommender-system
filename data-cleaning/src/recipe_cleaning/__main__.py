import argparse
import sys

from recipe_cleaning.clean_and_import import (
    ALLOW_REJECTS,
    clean_and_import,
    clean_recipes,
    print_result,
    step_1_read_and_check_csv,
)
from recipe_cleaning.export_dataset import export_dataset
from recipe_cleaning.import_database import CleanFilesError, DatasetImportError, MissingSampleError
from recipe_cleaning.ingredients import FalseFriendError
from recipe_cleaning.rules import RULES_FOLDER, load_rules, output_paths, source_csv_path
from recipe_cleaning.write_files import apply_answers, write_review_files

APPLY = "--apply"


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
        print("Now run: npm run data:rebuild")
        return 0
    source = step_1_read_and_check_csv(source_csv_path())
    result = clean_recipes(source, load_rules())
    print_result(result)
    review = write_review_files(paths.review_folder, result)
    pending = review.ingredient_aliases_pending
    print(f"Wrote {paths.review_folder}: {pending} ingredient names to review")
    return 0


def run_export() -> int:
    result = export_dataset()
    megabytes = 1024 * 1024
    print(
        f"Wrote {result.compressed_file} ({result.compressed_bytes / megabytes:.1f} MB, "
        f"{result.database_bytes / megabytes:.1f} MB unpacked)"
    )
    for table, rows in result.row_counts.items():
        print(f"  {table}: {rows:,} rows")
    return 0


def run_command(arguments: argparse.Namespace) -> int:
    if arguments.command == "review":
        return run_review(arguments.apply)
    if arguments.command == "export":
        return run_export()
    return clean_and_import(arguments.allow_rejects)


def main() -> None:
    parser = argparse.ArgumentParser(
        prog="recipe_cleaning", description="Clean the recipe CSV and import it into SQLite."
    )
    commands = parser.add_subparsers(dest="command", required=True)
    review = commands.add_parser("review", help="rebuild data/review/, keeping your answers")
    review.add_argument(APPLY, action="store_true", help="copy your answers into rules/")
    rebuild = commands.add_parser(
        "rebuild", help="clean the CSV, back up data/app.db and import (steps 1 to 8)"
    )
    rebuild.add_argument(
        ALLOW_REJECTS, action="store_true", help="import even if rows were rejected"
    )
    commands.add_parser("export", help="write the read-only dataset for the Flask app to dataset/")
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
