from typing import Any

import pytest
from flask import Flask
from pydantic import BaseModel

from recipe_app.engine.catalog import Recipe
from recipe_app.engine.state import ENGINE_EXTENSION, Engine
from recipe_app.errors import ApiError
from recipe_app.settings import RECIPE_SCOPE_PREVIEW
from tests.conftest import make_app


def module_preview_app(tmp_path_factory: pytest.TempPathFactory) -> Flask:
    return make_app(tmp_path_factory.mktemp("engine"), RECIPE_SCOPE_PREVIEW)


def engine_of(app: Flask) -> Engine:
    return app.extensions[ENGINE_EXTENSION]


def parsed[ModelT: BaseModel](model: type[ModelT], data: dict[str, Any]) -> ModelT:
    return model.model_validate(data)


def recipe_in(engine: Engine, recipe_id: int) -> Recipe:
    recipe = engine.catalog.find(recipe_id)
    if recipe is None:
        raise AssertionError(f"Recipe {recipe_id} is not in the preview sample")
    return recipe


def error_code_of(action: Any) -> str:
    with pytest.raises(ApiError) as raised:
        action()
    return raised.value.code
