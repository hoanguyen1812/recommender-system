import json
import sqlite3
from collections.abc import Iterator

import pytest

from recipe_app.settings import settings_from_environment
from tests.conftest import SHARED_DATASET_DIR

SETTINGS = settings_from_environment()
MANIFEST = json.loads(SETTINGS.dataset_manifest.read_text("utf-8"))


@pytest.fixture(scope="module")
def database() -> Iterator[sqlite3.Connection]:
    path = SHARED_DATASET_DIR / SETTINGS.dataset_database_path.name
    if not path.exists():
        pytest.skip("Start the app once to unpack the dataset")
    connection = sqlite3.connect(f"file:{path.as_posix()}?mode=ro", uri=True)
    yield connection
    connection.close()


def single(database: sqlite3.Connection, query: str) -> int:
    return database.execute(query).fetchone()[0]


@pytest.mark.parametrize("table", sorted(MANIFEST["rowCounts"]))
def test_row_counts_match_the_manifest(database: sqlite3.Connection, table: str) -> None:
    assert single(database, f"SELECT count(*) FROM {table}") == MANIFEST["rowCounts"][table]


def test_every_ingredient_link_points_at_a_recipe_and_an_ingredient(database: sqlite3.Connection) -> None:
    orphans = single(
        database,
        """SELECT count(*) FROM dataset_recipe_ingredients link
           LEFT JOIN dataset_recipes recipe ON recipe.id = link.recipe_id
           LEFT JOIN dataset_ingredients ingredient ON ingredient.id = link.ingredient_id
           WHERE recipe.id IS NULL OR ingredient.id IS NULL""",
    )
    assert orphans == 0


def test_every_direction_and_sample_row_points_at_a_recipe(database: sqlite3.Connection) -> None:
    orphan_directions = single(
        database,
        """SELECT count(*) FROM dataset_recipe_directions direction
           LEFT JOIN dataset_recipes recipe ON recipe.id = direction.recipe_id WHERE recipe.id IS NULL""",
    )
    orphan_samples = single(
        database,
        """SELECT count(*) FROM dataset_preview_sample sample
           LEFT JOIN dataset_recipes recipe ON recipe.id = sample.recipe_id WHERE recipe.id IS NULL""",
    )
    assert (orphan_directions, orphan_samples) == (0, 0)


def test_every_recipe_has_ingredients_numbered_without_gaps(database: sqlite3.Connection) -> None:
    badly_numbered = single(
        database,
        """SELECT count(*) FROM (
             SELECT recipe_id, min(position) AS first, max(position) AS last, count(*) AS total
             FROM dataset_recipe_ingredients GROUP BY recipe_id)
           WHERE first <> 0 OR last <> total - 1""",
    )
    without_ingredients = single(
        database,
        """SELECT count(*) FROM dataset_recipes recipe
           WHERE NOT EXISTS (SELECT 1 FROM dataset_recipe_ingredients link WHERE link.recipe_id = recipe.id)""",
    )
    assert (badly_numbered, without_ingredients) == (0, 0)


def test_direction_steps_are_numbered_without_gaps(database: sqlite3.Connection) -> None:
    badly_numbered = single(
        database,
        """SELECT count(*) FROM (
             SELECT recipe_id, min(step_number) AS first, max(step_number) AS last, count(*) AS total
             FROM dataset_recipe_directions GROUP BY recipe_id)
           WHERE first <> 1 OR last <> total""",
    )
    assert badly_numbered == 0


def test_every_recipe_has_its_own_name_sort_position(database: sqlite3.Connection) -> None:
    distinct_ranks = single(database, "SELECT count(DISTINCT name_sort_rank) FROM dataset_recipes")
    assert distinct_ranks == MANIFEST["rowCounts"]["dataset_recipes"]


def test_ratings_are_between_one_and_five(database: sqlite3.Connection) -> None:
    out_of_range = single(
        database, "SELECT count(*) FROM dataset_recipes WHERE avg_rating IS NOT NULL AND avg_rating NOT BETWEEN 1 AND 5"
    )
    assert out_of_range == 0
