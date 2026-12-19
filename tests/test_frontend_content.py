import json
from pathlib import Path

import pytest
from flask.testing import FlaskClient

from recipe_app.settings import RECIPE_SCOPE_ALL, RECIPE_SCOPE_PREVIEW
from tests.conftest import make_app

CONTENT_FILE = Path(__file__).resolve().parent.parent / "web" / "src" / "content" / "fridge-ingredients.json"
CONTENT = json.loads(CONTENT_FILE.read_text("utf-8"))
EXAMPLE_FRIDGES = CONTENT["exampleFridges"]
QUICK_ADD_GROUPS = CONTENT["quickAddGroups"]


@pytest.fixture(scope="module", params=[RECIPE_SCOPE_PREVIEW, RECIPE_SCOPE_ALL])
def client(request: pytest.FixtureRequest, tmp_path_factory: pytest.TempPathFactory) -> FlaskClient:
    app = make_app(tmp_path_factory.mktemp(request.param), request.param)
    return app.test_client()


def unknown_terms(client: FlaskClient, terms: list[str]) -> list[str]:
    response = client.post("/api/ingredients/resolve", json={"terms": terms})
    assert response.status_code == 200
    return response.get_json()["unknown"]


@pytest.mark.parametrize("example", EXAMPLE_FRIDGES, ids=[example["id"] for example in EXAMPLE_FRIDGES])
def test_every_ingredient_in_the_example_fridges_is_known(client: FlaskClient, example: dict) -> None:
    assert unknown_terms(client, example["ingredients"]) == []


@pytest.mark.parametrize("group", QUICK_ADD_GROUPS, ids=[group["label"] for group in QUICK_ADD_GROUPS])
def test_every_quick_add_ingredient_is_known(client: FlaskClient, group: dict) -> None:
    assert unknown_terms(client, group["ingredients"]) == []


@pytest.mark.parametrize("example", EXAMPLE_FRIDGES, ids=[example["id"] for example in EXAMPLE_FRIDGES])
def test_every_example_fridge_has_recipes_to_cook_now(client: FlaskClient, example: dict) -> None:
    response = client.post("/api/fridge/recommendations", json={"ingredients": example["ingredients"]})
    assert response.status_code == 200
    assert response.get_json()["counts"]["cookNow"] > 0
