import math
from dataclasses import replace
from typing import Any

import pytest

from recipe_app.engine.fridge import bucket_for, fits_diet, fridge_recommendations, natural_list
from recipe_app.engine.fridge_config import FRIDGE_WEIGHTS
from recipe_app.engine.ingredient_matching import covers
from recipe_app.engine.requests import FridgeRequest
from recipe_app.engine.state import Engine
from recipe_app.errors import ApiError
from tests.engine_support import engine_of, module_preview_app, parsed, recipe_in

CHICKEN_FRIDGE = ["chicken", "rice", "onion", "garlic", "carrot", "soy sauce", "green onion", "broccoli"]
BROCCOLI_CASSEROLE_ID = 1


@pytest.fixture(scope="module")
def engine(tmp_path_factory: pytest.TempPathFactory) -> Engine:
    return engine_of(module_preview_app(tmp_path_factory))


def recommend(engine: Engine, body: dict[str, Any]) -> dict[str, Any]:
    return fridge_recommendations(engine, parsed(FridgeRequest, body))


def all_items(engine: Engine, body: dict[str, Any]) -> list[dict[str, Any]]:
    buckets = recommend(engine, {"count": 50, **body})["buckets"]
    return [*buckets["cookNow"], *buckets["almostThere"], *buckets["shoppingNeeded"]]


@pytest.mark.parametrize(
    ("typed", "canonical"),
    [
        ("coriander", "coriander"),
        ("ground coriander", "ground coriander"),
        ("fresh coriander", "cilantro"),
        ("coriander leaf", "cilantro"),
        ("fresh cilantro", "cilantro"),
    ],
)
def test_reads_coriander_and_cilantro_apart(engine: Engine, typed: str, canonical: str) -> None:
    assert engine.matcher.canonical_catalog_name(typed) == canonical


def test_resolves_plurals_quantities_synonyms_and_fresh_herbs(engine: Engine) -> None:
    resolution = engine.matcher.resolve_terms(
        ["2 cups Tomatoes", "scallions", "fresh coriander", "chickpeas", "fresh basil", "quark"]
    )
    assert [term.canonical for term in resolution.resolved] == [
        "tomato",
        "green onion",
        "cilantro",
        "garbanzo bean",
        "basil",
    ]
    assert resolution.unknown == ["quark"]


def test_accepts_a_family_name_that_only_exists_as_variants(engine: Engine) -> None:
    assert engine.matcher.resolve_terms(["bell pepper"]).resolved[0].canonical == "bell pepper"
    assert covers("bell pepper", "red bell pepper")


def test_treats_family_members_as_interchangeable_but_keeps_different_things_apart() -> None:
    assert covers("rice", "jasmine rice")
    assert covers("onion", "red onion")
    assert not covers("onion", "green onion")
    assert not covers("rice", "rice vinegar")


def test_finds_a_canonical_ingredient_by_its_alias(engine: Engine) -> None:
    first = engine.matcher.suggest("scal", 5)[0]
    assert (first.name, first.alias) == ("green onion", "scallion")


def test_matches_exclusions_by_name_family_and_whole_word(engine: Engine) -> None:
    casserole = recipe_in(engine, BROCCOLI_CASSEROLE_ID)
    assert engine.matcher.recipe_mentions(casserole, "broccoli")
    assert engine.matcher.recipe_mentions(casserole, "cheddar")
    assert not engine.matcher.recipe_mentions(casserole, "peanut")


def test_is_deterministic(engine: Engine) -> None:
    assert recommend(engine, {"ingredients": CHICKEN_FRIDGE}) == recommend(engine, {"ingredients": CHICKEN_FRIDGE})


def test_puts_each_recipe_in_the_bucket_for_its_number_of_missing_ingredients(engine: Engine) -> None:
    response = recommend(engine, {"ingredients": CHICKEN_FRIDGE})
    assert response["counts"]["cookNow"] > 0
    assert all(len(item["missing"]) == 0 for item in response["buckets"]["cookNow"])
    assert all(1 <= len(item["missing"]) <= 2 for item in response["buckets"]["almostThere"])
    assert all(len(item["missing"]) >= 3 for item in response["buckets"]["shoppingNeeded"])
    assert [bucket_for(count) for count in [0, 1, 2, 3, 7]] == [
        "cook_now",
        "almost_there",
        "almost_there",
        "shopping_needed",
        "shopping_needed",
    ]


def test_reports_have_need_match_ratio_and_score_consistently(engine: Engine) -> None:
    for item in all_items(engine, {"ingredients": CHICKEN_FRIDGE}):
        assert item["have"] == len(item["matched"])
        assert item["need"] == len(item["matched"]) + len(item["missing"])
        assert item["matchRatio"] == pytest.approx(item["have"] / item["need"])
        assert item["have"] > 0
        assert 0 <= item["score"] <= 1


def test_never_counts_pantry_staples_or_salt_and_water_as_missing(engine: Engine) -> None:
    with_staples = all_items(engine, {"ingredients": ["egg"], "pantryStaples": ["butter", "flour", "white sugar"]})
    missing = [name for item in with_staples for name in item["missing"]]
    for staple in ["butter", "flour", "white sugar", "salt", "water"]:
        assert staple not in missing
    without_staples = all_items(engine, {"ingredients": ["egg"], "pantryStaples": []})
    assert "butter" in [name for item in without_staples for name in item["missing"]]


def test_respects_the_missing_ingredient_limit(engine: Engine) -> None:
    for max_missing in [0, 1, 2]:
        items = all_items(engine, {"ingredients": CHICKEN_FRIDGE, "maxMissing": max_missing})
        assert all(len(item["missing"]) <= max_missing for item in items)
    counts = recommend(engine, {"ingredients": CHICKEN_FRIDGE, "maxMissing": 0})["counts"]
    assert counts["almostThere"] + counts["shoppingNeeded"] == 0


def test_drops_every_recipe_that_contains_an_excluded_ingredient_including_by_synonym(engine: Engine) -> None:
    items = all_items(engine, {"ingredients": CHICKEN_FRIDGE, "exclude": ["garlic", "scallion"]})
    assert len(items) > 0
    for item in items:
        ingredients = recipe_in(engine, item["recipe"]["id"]).ingredients
        assert not any("garlic" in name for name in ingredients)
        assert "green onion" not in ingredients


def test_applies_the_time_and_diet_filters(engine: Engine) -> None:
    items = all_items(
        engine,
        {
            "ingredients": ["tomato", "onion", "garlic", "pasta"],
            "filters": {"maxDurationMinutes": 30, "diet": "vegetarian"},
        },
    )
    assert len(items) > 0
    for item in items:
        assert item["recipe"]["durationMinutes"] is not None
        assert item["recipe"]["durationMinutes"] <= 30
        assert fits_diet(recipe_in(engine, item["recipe"]["id"]), "vegetarian")


def test_treats_plant_based_look_alikes_as_vegan_and_broth_as_meat(engine: Engine) -> None:
    base = recipe_in(engine, BROCCOLI_CASSEROLE_ID)
    assert fits_diet(replace(base, ingredients=("peanut butter", "coconut milk", "eggplant")), "vegan")
    assert not fits_diet(replace(base, ingredients=("chicken broth",)), "vegetarian")


def test_sorts_by_the_chosen_order(engine: Engine) -> None:
    quickest = [
        item
        for item in all_items(engine, {"ingredients": CHICKEN_FRIDGE, "sort": "quickest"})
        if item["bucket"] == "almost_there"
    ]
    minutes = [item["recipe"]["durationMinutes"] or math.inf for item in quickest]
    assert minutes == sorted(minutes)
    scores = [item["score"] for item in recommend(engine, {"ingredients": CHICKEN_FRIDGE})["buckets"]["almostThere"]]
    assert scores == sorted(scores, reverse=True)


def test_explains_each_result_in_plain_words(engine: Engine) -> None:
    first = recommend(engine, {"ingredients": CHICKEN_FRIDGE})["buckets"]["cookNow"][0]
    assert first["reasons"][0].startswith("Uses your ")
    assert "You have everything you need." in first["reasons"]
    assert natural_list(["a", "b", "c"]) == "a, b and c"
    assert natural_list(["a", "b", "c", "d", "e"]) == "a, b, c and 2 more"


def test_suggests_relaxations_only_when_nothing_matches(engine: Engine) -> None:
    blocked = recommend(
        engine,
        {
            "ingredients": ["chicken", "rice"],
            "filters": {"diet": "vegetarian", "maxDurationMinutes": 10},
            "maxMissing": 0,
        },
    )
    assert blocked["counts"] == {"cookNow": 0, "almostThere": 0, "shoppingNeeded": 0}
    assert len(blocked["suggestions"]) > 0
    assert all(suggestion["resultCount"] > 0 for suggestion in blocked["suggestions"])
    assert recommend(engine, {"ingredients": CHICKEN_FRIDGE})["suggestions"] == []


def test_reports_the_scoring_weights_which_add_up_to_one(engine: Engine) -> None:
    assert recommend(engine, {"ingredients": CHICKEN_FRIDGE})["scoring"]["weights"] == FRIDGE_WEIGHTS
    assert sum(FRIDGE_WEIGHTS.values()) == pytest.approx(1)


def test_rejects_a_fridge_with_no_known_ingredient(engine: Engine) -> None:
    with pytest.raises(ApiError):
        recommend(engine, {"ingredients": ["quark", "salt"]})
