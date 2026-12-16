import shutil
from pathlib import Path

from recipe_cleaning.import_database import CleanFilesLocation
from recipe_cleaning.write_files import ManifestInput, file_sha256, manifest, rules_sha256
from recipe_cleaning.write_files import write_manifest as save_manifest

FIXTURES = Path(__file__).parent / "fixtures"
FIXTURE_RECIPES = 6
RULES_FILES = {"a.csv": "name\nfirst\n", "b.txt": "second\n"}


def write_rules_folder(folder: Path) -> Path:
    folder.mkdir(parents=True, exist_ok=True)
    for name, content in RULES_FILES.items():
        (folder / name).write_text(content, encoding="utf-8", newline="\n")
    return folder


def write_fixture_manifest(location: CleanFilesLocation) -> None:
    facts = ManifestInput(
        source_file=location.source_csv,
        source_sha256=file_sha256(location.source_csv),
        rules_sha256=rules_sha256(location.rules_folder),
        recipes_file=location.clean_folder / "recipes.clean.jsonl",
        ingredients_file=location.clean_folder / "ingredients.clean.json",
        recipes=FIXTURE_RECIPES,
        rows_read=FIXTURE_RECIPES,
        rows_rejected=0,
        review_pending=0,
    )
    save_manifest(location.clean_folder / "manifest.json", manifest(facts))


def write_fixture_clean_files(folder: Path) -> CleanFilesLocation:
    location = CleanFilesLocation(
        clean_folder=folder / "clean",
        source_csv=folder / "recipes.csv",
        rules_folder=write_rules_folder(folder / "rules"),
    )
    location.clean_folder.mkdir(parents=True)
    shutil.copyfile(FIXTURES / "recipes.csv", location.source_csv)
    for name in ["recipes.clean.jsonl", "ingredients.clean.json"]:
        shutil.copyfile(FIXTURES / name, location.clean_folder / name)
    write_fixture_manifest(location)
    return location
