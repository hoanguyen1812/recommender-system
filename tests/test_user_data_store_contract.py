from pathlib import Path
from typing import Any

import pytest

from recipe_app.settings import RECIPE_SCOPE_PREVIEW
from recipe_app.user_data import http
from recipe_app.user_data.errors import UserDataError
from recipe_app.user_data.http import STORE_OPTIONS_KEY
from tests.conftest import make_app
from tests.user_data_support import (
    OMELETTE,
    ApiUserDataStore,
    deterministic_store_options,
    plan_request,
    rating,
    search_request,
    sqlite_store,
)


@pytest.fixture(params=["sqlite", "api"])
def store(request: pytest.FixtureRequest, tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Any:
    if request.param == "sqlite":
        return sqlite_store(tmp_path)
    monkeypatch.setattr(http, "dataset_recipe_exists", lambda _recipe_id: True)
    app = make_app(tmp_path, RECIPE_SCOPE_PREVIEW)
    app.config[STORE_OPTIONS_KEY] = deterministic_store_options()
    return ApiUserDataStore(app.test_client())


def error_code(error: pytest.ExceptionInfo[UserDataError]) -> str:
    return error.value.code


class TestSearches:
    def test_moves_a_repeated_search_to_the_top_instead_of_adding_a_copy(self, store: Any) -> None:
        first = store.save_search("user", search_request(["egg", "milk"]))
        store.save_search("user", search_request(["rice"]))
        again = store.save_search("user", search_request(["milk", "egg"]))

        listed = store.list_searches("user", 10)
        assert again == first
        assert [search["ingredients"] for search in listed] == [["milk", "egg"], ["rice"]]

    def test_keeps_only_the_newest_searches(self, store: Any) -> None:
        for ingredient in ["a", "b", "c", "d"]:
            store.save_search("user", search_request([ingredient]))
        listed = store.list_searches("user", 10)
        assert [search["ingredients"][0] for search in listed] == ["d", "c", "b"]

    def test_counts_the_recipes_opened_from_a_search_latest_first(self, store: Any) -> None:
        search_id = store.save_search("user", search_request(["egg"]))
        store.record_opened("user", search_id, OMELETTE)
        store.record_opened(
            "user", search_id, {"recipeId": 2, "recipeName": "Frittata", "bucket": "almost_there", "rank": 5}
        )
        store.record_opened("user", search_id, {**OMELETTE, "rank": 1})

        [search] = store.list_searches("user", 10)
        opened = [[recipe["recipeName"], recipe["openCount"], recipe["rank"]] for recipe in search["opened"]]
        assert opened == [["Omelette", 2, 1], ["Frittata", 1, 5]]

    def test_keeps_the_opened_recipes_when_the_search_is_repeated(self, store: Any) -> None:
        search_id = store.save_search("user", search_request(["egg"]))
        store.record_opened("user", search_id, OMELETTE)
        store.save_search("user", search_request(["EGG"], resultCount=4))

        [search] = store.list_searches("user", 10)
        assert [search["ingredients"], search["resultCount"], len(search["opened"])] == [["EGG"], 4, 1]

    def test_deletes_a_search_once_and_then_reports_it_missing(self, store: Any) -> None:
        search_id = store.save_search("user", search_request(["egg"]))
        store.delete_search("user", search_id)
        assert store.list_searches("user", 10) == []
        with pytest.raises(UserDataError) as error:
            store.delete_search("user", search_id)
        assert error_code(error) == "not_found"

    def test_rejects_invalid_input_with_a_validation_error(self, store: Any) -> None:
        with pytest.raises(UserDataError) as error:
            store.save_search("user", search_request([]))
        assert error_code(error) == "validation_error"


class TestRoles:
    def test_keeps_each_roles_data_apart(self, store: Any) -> None:
        search_id = store.save_search("admin", search_request(["egg"]))
        store.save_plan("admin", plan_request("Busy week"))

        assert store.list_searches("user", 10) == []
        assert store.list_plans("user") == []
        with pytest.raises(UserDataError) as error:
            store.record_opened("user", search_id, OMELETTE)
        assert error_code(error) == "not_found"
        with pytest.raises(UserDataError):
            store.delete_search("user", search_id)

    def test_clears_only_the_chosen_role(self, store: Any) -> None:
        store.save_search("admin", search_request(["egg"]))
        store.save_search("user", search_request(["rice"]))
        store.clear_data("admin")
        assert store.list_searches("admin", 10) == []
        assert len(store.list_searches("user", 10)) == 1


class TestPlans:
    def test_updates_a_plan_saved_again_with_the_same_name_and_week(self, store: Any) -> None:
        first = store.save_plan("user", plan_request("Busy week"))
        changed = {**plan_request("busy week"), "items": [plan_request("x")["items"][0]]}
        second = store.save_plan("user", changed)

        plans = store.list_plans("user")
        assert second == first
        assert len(plans) == 1
        assert len(plans[0]["items"]) == 1
        assert plans[0]["name"] == "busy week"

    def test_stores_the_meals_in_day_order(self, store: Any) -> None:
        plan_id = store.save_plan("user", plan_request("Busy week"))
        assert [item["day"] for item in store.get_plan("user", plan_id)["items"]] == [0, 1]

    def test_lists_plans_by_week_newest_week_first(self, store: Any) -> None:
        store.save_plan("user", plan_request("Early", "2026-11-30"))
        store.save_plan("user", plan_request("Late", "2026-12-14"))
        store.save_plan("user", plan_request("Middle", "2026-12-07"))
        assert [plan["name"] for plan in store.list_plans("user")] == ["Late", "Middle", "Early"]

    def test_refuses_to_rename_a_plan_onto_another_plan_of_the_same_week(self, store: Any) -> None:
        store.save_plan("user", plan_request("Busy week"))
        other = store.save_plan("user", plan_request("Quiet week"))
        with pytest.raises(UserDataError) as error:
            store.update_plan("user", other, {"name": "Busy week"})
        assert error_code(error) == "plan_exists"

    def test_renames_and_moves_a_plan_to_another_week(self, store: Any) -> None:
        plan_id = store.save_plan("user", plan_request("Busy week"))
        store.update_plan("user", plan_id, {"name": "  Calm week ", "weekStart": "2026-12-21"})
        plan = store.get_plan("user", plan_id)
        assert [plan["name"], plan["weekStart"], len(plan["items"])] == ["Calm week", "2026-12-21", 2]

    def test_moves_meals_between_days_on_update(self, store: Any) -> None:
        plan_id = store.save_plan("user", plan_request("Busy week"))
        pizza = {"day": 4, "position": 0, "recipeId": 7, "recipeName": "Pizza"}
        store.update_plan("user", plan_id, {"items": [pizza]})
        assert store.get_plan("user", plan_id)["items"] == [pizza]

    def test_duplicates_to_the_next_week_and_adds_copy_when_that_week_has_the_name(self, store: Any) -> None:
        plan_id = store.save_plan("user", plan_request("Busy week"))
        first = store.duplicate_plan_to_next_week("user", plan_id)
        second = store.duplicate_plan_to_next_week("user", plan_id)

        assert [first["weekStart"], first["name"]] == ["2026-12-14", "Busy week"]
        assert [second["weekStart"], second["name"]] == ["2026-12-14", "Busy week (copy)"]
        assert second["items"] == first["items"]
        assert store.get_plan("user", second["id"]) == second

    def test_renames_a_default_named_plan_for_the_new_week_when_duplicating(self, store: Any) -> None:
        plan_id = store.save_plan("user", plan_request("Week of 7 Dec"))
        copy = store.duplicate_plan_to_next_week("user", plan_id)
        assert [copy["weekStart"], copy["name"]] == ["2026-12-14", "Week of 14 Dec"]

    def test_deletes_a_plan_once_and_then_reports_it_missing(self, store: Any) -> None:
        plan_id = store.save_plan("user", plan_request("Busy week"))
        store.delete_plan("user", plan_id)
        with pytest.raises(UserDataError) as delete_error:
            store.delete_plan("user", plan_id)
        with pytest.raises(UserDataError) as get_error:
            store.get_plan("user", plan_id)
        assert [error_code(delete_error), error_code(get_error)] == ["not_found", "not_found"]

    def test_refuses_a_week_that_does_not_start_on_monday(self, store: Any) -> None:
        with pytest.raises(UserDataError) as error:
            store.save_plan("user", plan_request("Busy week", "2026-12-08"))
        assert error_code(error) == "validation_error"


class TestRatings:
    def test_lists_ratings_newest_first(self, store: Any) -> None:
        store.rate_recipe("user", rating(1, 4))
        store.rate_recipe("user", rating(2, 2))
        store.rate_recipe("user", rating(3, 5))

        listed = store.list_ratings("user")
        assert [[saved["recipeId"], saved["stars"]] for saved in listed] == [[3, 5], [2, 2], [1, 4]]

    def test_replaces_the_stars_keeps_when_it_was_first_rated_and_moves_it_to_the_top(self, store: Any) -> None:
        first = store.rate_recipe("user", rating(1, 2))
        store.rate_recipe("user", rating(2, 3))
        again = store.rate_recipe("user", rating(1, 5))

        listed = store.list_ratings("user")
        assert [[saved["recipeId"], saved["stars"]] for saved in listed] == [[1, 5], [2, 3]]
        assert again["createdAt"] == first["createdAt"]
        assert again["updatedAt"] > first["updatedAt"]
        assert listed[0] == again

    @pytest.mark.parametrize("stars", [0, 6, 3.5, -1])
    def test_accepts_only_whole_stars_from_1_to_5(self, store: Any, stars: float) -> None:
        with pytest.raises(UserDataError) as error:
            store.rate_recipe("user", rating(1, stars))
        assert error_code(error) == "validation_error"
        assert store.list_ratings("user") == []

    def test_removes_a_rating_once_and_then_reports_it_missing(self, store: Any) -> None:
        store.rate_recipe("user", rating(1, 4))
        store.remove_rating("user", 1)
        assert store.list_ratings("user") == []
        with pytest.raises(UserDataError) as error:
            store.remove_rating("user", 1)
        assert error_code(error) == "not_found"

    def test_keeps_each_roles_ratings_apart(self, store: Any) -> None:
        store.rate_recipe("admin", rating(1, 4))
        assert store.list_ratings("user") == []
        with pytest.raises(UserDataError) as error:
            store.remove_rating("user", 1)
        assert error_code(error) == "not_found"
        assert len(store.list_ratings("admin")) == 1

    def test_clears_the_ratings_with_the_roles_data(self, store: Any) -> None:
        store.rate_recipe("admin", rating(1, 4))
        store.rate_recipe("user", rating(1, 2))
        store.clear_data("admin")
        assert store.list_ratings("admin") == []
        assert len(store.list_ratings("user")) == 1


class TestExport:
    def test_exports_one_roles_searches_plans_and_ratings(self, store: Any) -> None:
        store.save_search("user", search_request(["egg"]))
        store.save_plan("user", plan_request("Busy week"))
        store.rate_recipe("user", rating(1, 4))
        store.save_search("admin", search_request(["rice"]))
        store.rate_recipe("admin", rating(2, 1))

        exported = store.export_data("user")
        assert exported["role"] == "user"
        assert [search["ingredients"] for search in exported["searches"]] == [["egg"]]
        assert [plan["name"] for plan in exported["plans"]] == ["Busy week"]
        assert [[saved["recipeName"], saved["stars"]] for saved in exported["ratings"]] == [["Omelette 1", 4]]
