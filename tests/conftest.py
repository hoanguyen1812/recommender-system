from dataclasses import replace
from pathlib import Path

import pytest
from flask import Flask
from flask.testing import FlaskClient

from recipe_app import create_app
from recipe_app.settings import RECIPE_SCOPE_PREVIEW, settings_from_environment

SHARED_DATASET_DIR = Path(__file__).resolve().parent.parent / "data" / "dataset"


def make_app(tmp_path: Path, recipe_scope: str) -> Flask:
    settings = replace(
        settings_from_environment(),
        data_dir=tmp_path,
        dataset_dir=SHARED_DATASET_DIR,
        recipe_scope=recipe_scope,
    )
    app = create_app(settings)
    app.config["TESTING"] = True
    return app


@pytest.fixture
def preview_app(tmp_path: Path) -> Flask:
    return make_app(tmp_path, RECIPE_SCOPE_PREVIEW)


@pytest.fixture
def preview_client(preview_app: Flask) -> FlaskClient:
    return preview_app.test_client()
