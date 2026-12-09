import os
from dataclasses import dataclass
from pathlib import Path

PROJECT_FOLDER = Path(__file__).resolve().parents[2]
REPOSITORY_ROOT = PROJECT_FOLDER.parent
RULES_FOLDER = PROJECT_FOLDER / "rules"
REFERENCE_FOLDER = PROJECT_FOLDER / "reference"
CATEGORY_KEYWORDS_FILE = REFERENCE_FOLDER / "category-keywords.json"
PREVIEW_SAMPLE_IDS_FILE = REFERENCE_FOLDER / "preview-sample-ids.json"
MIGRATIONS_FOLDER = REPOSITORY_ROOT / "web" / "drizzle" / "dataset"
DEFAULT_SOURCE_CSV = REPOSITORY_ROOT / "Requirements" / "all_recipe.csv"
DEFAULT_DATA_FOLDER = REPOSITORY_ROOT / "data"


@dataclass(frozen=True)
class OutputPaths:
    data_folder: Path

    @property
    def clean_folder(self) -> Path:
        return self.data_folder / "clean"

    @property
    def recipes_file(self) -> Path:
        return self.clean_folder / "recipes.clean.jsonl"

    @property
    def ingredients_file(self) -> Path:
        return self.clean_folder / "ingredients.clean.json"

    @property
    def manifest_file(self) -> Path:
        return self.clean_folder / "manifest.json"

    @property
    def report_file(self) -> Path:
        return self.data_folder / "cleaning-report.json"

    @property
    def review_folder(self) -> Path:
        return self.data_folder / "review"

    @property
    def import_report_file(self) -> Path:
        return self.data_folder / "import-report.json"

    @property
    def backup_folder(self) -> Path:
        return self.data_folder / "backups"


def source_csv_path() -> Path:
    return Path(os.environ.get("RECSYS_SOURCE_CSV", DEFAULT_SOURCE_CSV)).resolve()


def output_paths() -> OutputPaths:
    return OutputPaths(Path(os.environ.get("RECSYS_DATA_DIR", DEFAULT_DATA_FOLDER)).resolve())


def database_path(paths: OutputPaths) -> Path:
    configured = os.environ.get("RECSYS_DB_PATH")
    if configured:
        return Path(configured).resolve()
    return paths.data_folder / "app.db"
