import json
from typing import Any

import pytest
from flask import Flask
from flask.testing import FlaskClient

from tests.engine_support import module_preview_app

LASAGNA_ID = 135599


@pytest.fixture(scope="module")
def app(tmp_path_factory: pytest.TempPathFactory) -> Flask:
    return module_preview_app(tmp_path_factory)


@pytest.fixture(scope="module")
def client(app: Flask) -> FlaskClient:
    return app.test_client()


def post_text(client: FlaskClient, path: str, text: str):
    return client.post(f"/api/{path}", data=text, content_type="application/json")


def post_json(client: FlaskClient, path: str, body: Any):
    return post_text(client, path, json.dumps(body))


def error_of(response) -> dict[str, Any]:
    return response.get_json()["error"]


def test_recipe_answers_404_for_a_non_numeric_id(client: FlaskClient) -> None:
    response = client.get("/api/recipes/abc")
    assert response.status_code == 404
    assert error_of(response) == {"code": "not_found", "message": "Recipe abc does not exist"}


def test_recipe_answers_404_for_a_recipe_outside_the_sample(client: FlaskClient) -> None:
    response = client.get("/api/recipes/999999999")
    assert response.status_code == 404
    assert error_of(response)["message"] == "Recipe 999999999 does not exist"


def test_recipe_not_found_names_the_id_as_a_number(client: FlaskClient) -> None:
    assert error_of(client.get("/api/recipes/007"))["message"] == "Recipe 7 does not exist"
    huge = client.get("/api/recipes/123456789012345678901234567890")
    assert error_of(huge)["message"] == "Recipe 1.2345678901234568e+29 does not exist"


def test_recipe_is_scaled_to_the_portion(client: FlaskClient) -> None:
    response = client.get(f"/api/recipes/{LASAGNA_ID}?portionGrams=250")
    assert response.status_code == 200
    recipe = response.get_json()
    assert recipe["portionGrams"] == 250
    assert recipe["perPortion"]["kcal"] == pytest.approx(recipe["perHundredGrams"]["kcal"] * 2.5)
    assert recipe["directions"]
    assert recipe["ingredients"]


def test_recipe_rejects_a_portion_outside_the_bounds(client: FlaskClient) -> None:
    response = client.get(f"/api/recipes/{LASAGNA_ID}?portionGrams=10")
    assert response.status_code == 422
    assert error_of(response)["details"][0]["field"] == "portionGrams"


def test_recipes_answer_422_for_a_page_size_that_is_too_large(client: FlaskClient) -> None:
    response = client.get("/api/recipes?pageSize=500")
    assert response.status_code == 422
    assert error_of(response)["code"] == "validation_error"


@pytest.mark.parametrize("page_size", ["abc", "2.5", "0", "Infinity"])
def test_recipes_reject_page_sizes_that_are_not_positive_integers(client: FlaskClient, page_size: str) -> None:
    assert client.get(f"/api/recipes?pageSize={page_size}").status_code == 422


def test_recipes_read_query_numbers_like_javascript(client: FlaskClient) -> None:
    page = client.get("/api/recipes?pageSize=0x5&page=%201%20").get_json()
    assert page["pageSize"] == 5
    assert page["page"] == 1


def test_recipes_return_a_page_in_the_contract_shape(client: FlaskClient) -> None:
    page = client.get("/api/recipes?search=soup&pageSize=5").get_json()
    assert set(page) == {"items", "total", "page", "pageSize"}
    assert len(page["items"]) <= 5


def test_pantry_answers_400_for_a_body_that_is_not_json(client: FlaskClient) -> None:
    response = post_text(client, "recommendations/pantry", "{not json")
    assert response.status_code == 400
    assert error_of(response)["code"] == "invalid_json"


@pytest.mark.parametrize("text", ["", "NaN", '{"ingredients": ["egg"], "k": Infinity}'])
def test_pantry_answers_400_for_text_that_javascript_cannot_parse(client: FlaskClient, text: str) -> None:
    assert post_text(client, "recommendations/pantry", text).status_code == 400


def test_pantry_answers_422_with_field_details_when_ingredients_are_missing(client: FlaskClient) -> None:
    response = post_json(client, "recommendations/pantry", {"k": 10})
    assert response.status_code == 422
    error = error_of(response)
    assert error["code"] == "validation_error"
    assert error["details"][0]["field"] == "ingredients"


@pytest.mark.parametrize(
    "body",
    [
        {"ingredients": ["egg"], "k": "5"},
        {"ingredients": ["egg"], "k": True},
        {"ingredients": ["egg"], "k": 2.5},
        {"ingredients": ["egg"], "k": None},
        {"ingredients": ["egg"], "constraints": None},
        {"ingredients": ["egg"], "constraints": {"kcal": None}},
        {"ingredients": ["egg"], "constraints": {"excludedIngredients": None}},
        {"ingredients": ["   "]},
        {"ingredients": [5]},
        {"ingredients": "egg"},
    ],
)
def test_pantry_rejects_values_zod_would_reject(client: FlaskClient, body: dict[str, Any]) -> None:
    response = post_json(client, "recommendations/pantry", body)
    assert response.status_code == 422
    assert error_of(response)["code"] == "validation_error"


def test_pantry_reports_the_path_of_a_nested_field(client: FlaskClient) -> None:
    response = post_json(client, "recommendations/pantry", {"ingredients": ["egg", ""]})
    assert error_of(response)["details"][0]["field"] == "ingredients.1"


def test_pantry_accepts_whole_numbers_written_as_decimals_and_ignores_unknown_keys(client: FlaskClient) -> None:
    body = {"ingredients": ["  egg  ", "milk"], "k": 4.0, "unknown": "ignored", "constraints": {"minServings": 2}}
    response = post_json(client, "recommendations/pantry", body)
    assert response.status_code == 200
    assert len(response.get_json()["items"]) == 4
    assert response.get_json()["resolvedIngredients"][0] == "egg"


def test_pantry_answers_422_when_no_ingredient_is_known(client: FlaskClient) -> None:
    response = post_json(client, "recommendations/pantry", {"ingredients": ["zzz"]})
    assert response.status_code == 422
    assert error_of(response) == {
        "code": "unknown_ingredients",
        "message": "None of these ingredients are in the catalog: zzz",
    }


def test_pantry_returns_suggestions_in_the_contract_shape(client: FlaskClient) -> None:
    response = post_json(client, "recommendations/pantry", {"ingredients": ["egg", "milk"], "k": 4})
    body = response.get_json()
    assert set(body) == {"algorithm", "resolvedIngredients", "unknownIngredients", "ignoredStaples", "applied", "items"}
    assert len(body["items"]) == 4


def test_pantry_rejects_an_algorithm_for_another_use_case(client: FlaskClient) -> None:
    response = post_json(client, "recommendations/pantry", {"ingredients": ["egg"], "algorithm": "knowledge_based"})
    assert response.status_code == 422
    assert error_of(response) == {
        "code": "unsupported_use_case",
        "message": "Knowledge-based does not support the pantry use case",
    }


def test_fridge_answers_422_with_field_details_for_an_empty_fridge(client: FlaskClient) -> None:
    response = post_json(client, "fridge/recommendations", {"ingredients": []})
    assert response.status_code == 422
    error = error_of(response)
    assert error["code"] == "validation_error"
    assert error["details"][0]["field"] == "ingredients"


def test_fridge_answers_422_for_a_missing_ingredient_limit_outside_0_to_2(client: FlaskClient) -> None:
    response = post_json(client, "fridge/recommendations", {"ingredients": ["egg"], "maxMissing": 5})
    assert response.status_code == 422


def test_fridge_accepts_null_where_the_schema_allows_it(client: FlaskClient) -> None:
    body = {"ingredients": ["egg"], "maxMissing": None, "filters": {"diet": None, "maxDurationMinutes": None}}
    assert post_json(client, "fridge/recommendations", body).status_code == 200


def test_fridge_answers_422_and_names_the_unknown_words_when_nothing_is_recognised(client: FlaskClient) -> None:
    response = post_json(client, "fridge/recommendations", {"ingredients": ["quark"]})
    assert response.status_code == 422
    error = error_of(response)
    assert error["code"] == "unknown_ingredients"
    assert "quark" in error["message"]


def test_fridge_returns_ranked_buckets_in_the_contract_shape(client: FlaskClient) -> None:
    body = {"ingredients": ["Eggs", "milk", "bread"], "count": 3, "sort": "quickest"}
    response = post_json(client, "fridge/recommendations", body)
    assert response.status_code == 200
    result = response.get_json()
    assert result["fridge"]["resolved"][0] == {"input": "eggs", "canonical": "egg"}
    assert len(result["buckets"]["cookNow"]) <= 3
    assert result["counts"]["cookNow"] > 0


def test_resolve_returns_canonical_names_and_the_words_it_could_not_find(client: FlaskClient) -> None:
    response = post_json(client, "ingredients/resolve", {"terms": ["scallions", "2 tomatoes", "quark"]})
    result = response.get_json()
    assert [term["canonical"] for term in result["resolved"]] == ["green onion", "tomato"]
    assert result["unknown"] == ["quark"]


def test_ingredients_find_an_ingredient_by_its_alias(client: FlaskClient) -> None:
    suggestions = client.get("/api/ingredients?search=scallion&limit=3").get_json()
    assert suggestions[0]["name"] == "green onion"
    assert suggestions[0]["alias"] == "scallion"


def test_similar_reads_repeated_exclusions(client: FlaskClient) -> None:
    response = client.get(f"/api/recipes/{LASAGNA_ID}/similar?exclude=garlic&exclude=onion&k=3")
    assert response.status_code == 200
    assert response.get_json()["applied"]["values"]["excludedIngredients"] == ["garlic", "onion"]


def test_similar_answers_404_before_checking_the_algorithm(client: FlaskClient) -> None:
    response = client.get("/api/recipes/3/similar?algorithm=nope")
    assert response.status_code == 404
    assert error_of(response)["message"] == "Recipe 3 does not exist"


def test_similar_rejects_an_unknown_algorithm(client: FlaskClient) -> None:
    response = client.get(f"/api/recipes/{LASAGNA_ID}/similar?algorithm=nope")
    assert response.status_code == 422
    assert error_of(response)["code"] == "unknown_algorithm"


def test_group_plan_answers_422_for_a_liked_recipe_outside_the_catalog(client: FlaskClient) -> None:
    body = {"members": [{"name": "Ann", "likedRecipeId": 3}], "groupSize": 2}
    response = post_json(client, "plans/group", body)
    assert response.status_code == 422
    assert error_of(response) == {"code": "unknown_recipe", "message": "Recipe 3 is not in the catalog"}


def test_health_counts_the_recipes_in_scope(client: FlaskClient) -> None:
    assert client.get("/api/health").get_json() == {
        "status": "ok",
        "recipes": 728,
        "algorithms": 7,
        "evaluationAvailable": False,
    }


def test_algorithms_filter_by_use_case(client: FlaskClient) -> None:
    ids = [algorithm["id"] for algorithm in client.get("/api/algorithms?useCase=similar").get_json()]
    assert ids == ["random", "top_rated", "content_based", "hybrid"]


def test_unsupported_methods_answer_with_the_api_error_shape(client: FlaskClient) -> None:
    response = client.put("/api/recommendations/pantry")
    assert response.status_code == 405
    assert error_of(response)["code"] == "http_error"
