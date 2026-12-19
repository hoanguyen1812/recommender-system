import pytest
from flask import Flask
from flask.testing import FlaskClient

from recipe_app.engine.catalog import per_portion
from recipe_app.engine.catalog_queries import bucket_counts
from recipe_app.engine.constraints import contains_ingredient, resolve_constraints
from recipe_app.engine.planners import group_plan, weekly_plan
from recipe_app.engine.recommendations import constraint_search, pantry_recommendations, similar_recipes
from recipe_app.engine.requests import (
    ConstraintSearchRequest,
    GroupPlanRequest,
    PantryRequest,
    SimilarParams,
    WeeklyPlanRequest,
)
from recipe_app.engine.state import Engine
from recipe_app.engine.text import format_quantity, listed
from tests.engine_support import engine_of, error_code_of, module_preview_app, parsed, recipe_in

LASAGNA_ID = 135599

BUSY_WEEKDAY = {
    "constraints": {"maxDurationMinutes": 30, "kcal": {"maximum": 700}, "protein": {"minimum": 30}},
    "targets": {"protein": 40},
}


@pytest.fixture(scope="module")
def app(tmp_path_factory: pytest.TempPathFactory) -> Flask:
    return module_preview_app(tmp_path_factory)


@pytest.fixture(scope="module")
def engine(app: Flask) -> Engine:
    return engine_of(app)


@pytest.fixture(scope="module")
def client(app: Flask) -> FlaskClient:
    return app.test_client()


def test_listed_shows_at_most_three_names() -> None:
    assert listed(["a", "b"]) == "a, b"
    assert listed(["a", "b", "c", "d", "e"]) == "a, b, c and 2 more"


def test_format_quantity_matches_the_recommendation_service() -> None:
    assert format_quantity(35.24) == "35.2"
    assert format_quantity(40) == "40"
    assert format_quantity(1234.5) == "1,235"


@pytest.fixture(scope="module")
def pantry_response(engine: Engine) -> dict:
    request = parsed(PantryRequest, {"ingredients": ["chicken", "broccoli", "garlic", "rice", "salt", "zzz"]})
    return pantry_recommendations(engine, request)


def test_pantry_splits_typed_words_into_ingredients_unknown_words_and_basics(pantry_response: dict) -> None:
    assert pantry_response["resolvedIngredients"] == ["chicken", "broccoli", "garlic", "rice"]
    assert pantry_response["unknownIngredients"] == ["zzz"]
    assert pantry_response["ignoredStaples"] == ["salt"]


def test_pantry_returns_ten_suggestions_best_first_that_use_some_ingredients(pantry_response: dict) -> None:
    items = pantry_response["items"]
    assert len(items) == 10
    scores = [item["score"] for item in items]
    assert sorted(scores, reverse=True) == scores
    assert len(items[0]["matchedIngredients"]) > 0
    assert items[0]["reasons"][0].startswith("Uses ")
    assert " of your 4 ingredients: " in items[0]["reasons"][0]


def test_pantry_rejects_a_list_with_no_known_ingredient(engine: Engine) -> None:
    request = parsed(PantryRequest, {"ingredients": ["zzz"]})
    assert error_code_of(lambda: pantry_recommendations(engine, request)) == "unknown_ingredients"


def test_pantry_rejects_a_method_that_cannot_answer_this_question(engine: Engine) -> None:
    request = parsed(PantryRequest, {"ingredients": ["egg"], "algorithm": "knowledge_based"})
    assert error_code_of(lambda: pantry_recommendations(engine, request)) == "unsupported_use_case"


def test_pantry_respects_excluded_ingredients(engine: Engine) -> None:
    request = parsed(
        PantryRequest, {"ingredients": ["chicken", "rice"], "constraints": {"excludedIngredients": ["garlic"]}}
    )
    for item in pantry_recommendations(engine, request)["items"]:
        assert not contains_ingredient(recipe_in(engine, item["recipe"]["id"]), "garlic")


def test_constraint_search_returns_only_recipes_that_meet_every_limit(engine: Engine) -> None:
    response = constraint_search(engine, parsed(ConstraintSearchRequest, {**BUSY_WEEKDAY, "k": 10}))
    assert len(response["items"]) > 0
    assert "ready in 30 min or less" in response["applied"]["labels"]
    for item in response["items"]:
        recipe = item["recipe"]
        assert recipe["durationMinutes"] is not None
        assert recipe["durationMinutes"] <= 30
        assert recipe["perPortion"]["kcal"] <= 700
        assert recipe["perPortion"]["protein"] >= 30
        assert item["reasons"][0] == "Meets all 3 of your limits"


def test_constraint_search_offers_changes_that_each_find_enough_recipes(engine: Engine) -> None:
    impossible = {
        **BUSY_WEEKDAY,
        "constraints": {**BUSY_WEEKDAY["constraints"], "maxDurationMinutes": 5, "kcal": {"maximum": 200}},
        "k": 5,
    }
    response = constraint_search(engine, parsed(ConstraintSearchRequest, impossible))
    assert len(response["relaxations"]) > 0
    for relaxation in response["relaxations"]:
        assert relaxation["resultCount"] >= 5
        assert len(relaxation["changes"]) > 0


def test_similar_leaves_out_the_recipe_itself_and_explains_shared_ingredients(engine: Engine) -> None:
    response = similar_recipes(engine, LASAGNA_ID, str(LASAGNA_ID), parsed(SimilarParams, {"k": "5"}))
    assert response["seed"]["name"] == "Lasagna"
    assert LASAGNA_ID not in [item["recipe"]["id"] for item in response["items"]]
    assert response["items"][0]["reasons"][0].startswith("Shares ")
    assert " with Lasagna" in response["items"][0]["reasons"][0]


def test_similar_answers_not_found_for_an_unknown_recipe(engine: Engine) -> None:
    assert error_code_of(lambda: similar_recipes(engine, -1, "-1", parsed(SimilarParams, {}))) == "not_found"


def test_weekly_plan_has_distinct_meals_within_the_limits_and_one_shopping_list(engine: Engine) -> None:
    plan = weekly_plan(engine, parsed(WeeklyPlanRequest, {**BUSY_WEEKDAY, "meals": 5}))
    assert len(plan["meals"]) == 5
    assert len({meal["recipe"]["name"] for meal in plan["meals"]}) == 5
    mentioned = {
        name for meal in plan["meals"] for name in recipe_in(engine, meal["recipe"]["id"]).non_staple_ingredients
    }
    assert sorted(item["ingredient"] for item in plan["shoppingList"]) == sorted(mentioned)


def test_weekly_plan_shares_more_ingredients_when_reuse_is_turned_up(engine: Engine) -> None:
    off = weekly_plan(engine, parsed(WeeklyPlanRequest, {**BUSY_WEEKDAY, "overlapWeight": 0}))
    high = weekly_plan(engine, parsed(WeeklyPlanRequest, {**BUSY_WEEKDAY, "overlapWeight": 1}))
    assert high["sharedIngredientRatio"] >= off["sharedIngredientRatio"]


@pytest.fixture(scope="module")
def group(engine: Engine) -> dict:
    request = parsed(
        GroupPlanRequest,
        {
            "members": [
                {"name": "Alex", "excludedIngredients": ["nut", "peanut"]},
                {"name": "Sam", "excludedIngredients": ["milk", "cheese", "butter"]},
                {"name": "Kim", "likedIngredient": "chicken"},
                {"name": "Lee", "likedRecipeId": LASAGNA_ID},
            ],
            "groupSize": 4,
            "constraints": {"maxDurationMinutes": 120},
        },
    )
    return group_plan(engine, request)


def test_group_plan_avoids_everyones_exclusions(engine: Engine, group: dict) -> None:
    assert group["combinedExclusions"] == ["nut", "peanut", "milk", "cheese", "butter"]
    for dish in group["dishes"]:
        recipe = recipe_in(engine, dish["recipe"]["id"])
        for term in group["combinedExclusions"]:
            assert not contains_ingredient(recipe, term)


def test_group_plan_scores_each_member_with_a_preference_and_scales_servings(group: dict) -> None:
    assert len(group["dishes"]) == 3
    for dish in group["dishes"]:
        assert list(dish["memberScores"]) == ["Kim", "Lee"]
        assert dish["servingsScale"] * dish["recipe"]["servings"] >= 4


def test_group_plan_rejects_a_liked_recipe_outside_the_catalog(engine: Engine) -> None:
    request = parsed(GroupPlanRequest, {"members": [{"name": "Ann", "likedRecipeId": 3}], "groupSize": 2})
    assert error_code_of(lambda: group_plan(engine, request)) == "unknown_recipe"


def test_recipe_list_puts_exact_name_matches_first(client: FlaskClient) -> None:
    page = client.get("/api/recipes?search=lasagna&pageSize=3").get_json()
    assert page["items"][0]["name"] == "Lasagna"
    assert page["total"] > 3


def test_ingredient_suggestions_start_with_the_typed_text_first(engine: Engine) -> None:
    suggestions = engine.matcher.suggest("chick", 5)
    assert len(suggestions) > 0
    assert suggestions[0].name.startswith("chick")


def test_bucket_counts_include_their_upper_edge() -> None:
    assert bucket_counts([10, 15, 16, None], [15, 30], ["low", "mid", "high"]) == [
        {"label": "low", "count": 2},
        {"label": "mid", "count": 1},
        {"label": "high", "count": 0},
        {"label": "Not given", "count": 1},
    ]


def test_stats_describe_the_sample(client: FlaskClient) -> None:
    stats = client.get("/api/stats").get_json()
    assert stats["kpis"]["recipes"] > 500
    assert len(stats["topIngredients"]) == 15
    assert "salt" not in [bucket["label"] for bucket in stats["topIngredients"]]


def test_nutrition_scales_to_the_portion_size(engine: Engine) -> None:
    recipe = recipe_in(engine, LASAGNA_ID)
    assert per_portion(recipe.per_hundred_grams, 200).kcal == pytest.approx(recipe.per_hundred_grams.kcal * 2)
    assert resolve_constraints(None).portion_grams == 300
