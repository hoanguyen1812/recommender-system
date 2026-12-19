from flask import current_app

from recipe_app.database import dataset_connection
from recipe_app.settings import RECIPE_SCOPE_PREVIEW

IN_PREVIEW_SAMPLE = (
    "EXISTS (SELECT 1 FROM dataset_preview_sample sample WHERE sample.recipe_id = dataset_recipes.id)"
)
EVERY_RECIPE = "1"


def current_recipe_scope() -> str:
    return current_app.config["RECIPE_SETTINGS"].recipe_scope


def served_recipe_condition(scope: str) -> str:
    if scope == RECIPE_SCOPE_PREVIEW:
        return IN_PREVIEW_SAMPLE
    return EVERY_RECIPE


def dataset_recipe_exists(recipe_id: int) -> bool:
    row = dataset_connection().execute("SELECT 1 FROM dataset_recipes WHERE id = ?", (recipe_id,)).fetchone()
    return row is not None
