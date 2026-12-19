import json
import os
from dataclasses import dataclass
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
DATASET_FOLDER = BASE_DIR / "dataset"
FRONTEND_FOLDER = BASE_DIR / "frontend"

RECIPE_SCOPE_ALL = "all"
RECIPE_SCOPE_PREVIEW = "preview"
RECIPE_SCOPES = (RECIPE_SCOPE_ALL, RECIPE_SCOPE_PREVIEW)


@dataclass(frozen=True)
class Settings:
    data_dir: Path
    dataset_dir: Path
    dataset_archive: Path
    dataset_manifest: Path
    frontend_dir: Path
    recipe_scope: str

    @property
    def app_database_path(self) -> Path:
        return self.data_dir / "user-data.db"

    @property
    def dataset_sha256(self) -> str:
        manifest = json.loads(self.dataset_manifest.read_text("utf-8"))
        return manifest["databaseSha256"]

    @property
    def dataset_database_path(self) -> Path:
        return self.dataset_dir / f"recipes-{self.dataset_sha256[:16]}.sqlite"


def recipe_scope_from_environment() -> str:
    scope = os.environ.get("RECSYS_RECIPE_SCOPE", RECIPE_SCOPE_ALL)
    if scope not in RECIPE_SCOPES:
        raise ValueError(f"RECSYS_RECIPE_SCOPE must be one of {', '.join(RECIPE_SCOPES)}, not {scope!r}")
    return scope


def settings_from_environment() -> Settings:
    data_dir = Path(os.environ.get("RECSYS_DATA_DIR", BASE_DIR / "data")).resolve()
    return Settings(
        data_dir=data_dir,
        dataset_dir=data_dir / "dataset",
        dataset_archive=DATASET_FOLDER / "recipes.sqlite.gz",
        dataset_manifest=DATASET_FOLDER / "manifest.json",
        frontend_dir=FRONTEND_FOLDER,
        recipe_scope=recipe_scope_from_environment(),
    )
