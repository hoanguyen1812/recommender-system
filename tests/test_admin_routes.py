import json
from pathlib import Path

import pytest
from flask import Flask
from flask.testing import FlaskClient
from werkzeug.test import TestResponse

from recipe_app.settings import RECIPE_SCOPE_ALL, RECIPE_SCOPE_PREVIEW, settings_from_environment
from recipe_app.user_data.http import STORE_OPTIONS_KEY
from tests.conftest import make_app
from tests.user_data_support import (
    DEFAULT_FRIDGE_SETTINGS,
    ROLE_HEADER,
    ApiUserDataStore,
    deterministic_store_options,
    plan_request,
    search_request,
)

ADMIN_ROUTES = ("overview", "interactions", "preferences", "saved-data", "recipes", "knowledge-base")
CHEESY_CHICKEN = {"recipeId": 43911, "recipeName": "Cheesy Chicken", "bucket": "cook_now", "rank": 1}


@pytest.fixture
def client(preview_app: Flask) -> FlaskClient:
    preview_app.config[STORE_OPTIONS_KEY] = deterministic_store_options()
    return preview_app.test_client()


def preview_sample_size() -> int:
    manifest = json.loads(settings_from_environment().dataset_manifest.read_text("utf-8"))
    return manifest["rowCounts"]["dataset_preview_sample"]


def admin_request(client: FlaskClient, name: str, query: str = "", role: str | None = "admin") -> TestResponse:
    headers = {ROLE_HEADER: role} if role else {}
    return client.get(f"/api/admin/{name}{query}", headers=headers)


def record_some_activity(client: FlaskClient) -> None:
    api = ApiUserDataStore(client)
    search_id = api.save_search("user", search_request(["chicken", "rice"]))
    api.record_opened("user", search_id, CHEESY_CHICKEN)
    api.record_opened("user", search_id, CHEESY_CHICKEN)
    api.save_plan("admin", plan_request("Admin week"))
    api.save_fridge_preference("user", {**DEFAULT_FRIDGE_SETTINGS, "ingredients": ["egg"]})


class TestAdminRoutes:
    @pytest.mark.parametrize("name", ADMIN_ROUTES)
    @pytest.mark.parametrize("role", [None, "guest", "user"])
    def test_refuses_every_role_except_admin(self, client: FlaskClient, name: str, role: str | None) -> None:
        response = admin_request(client, name, role=role)
        assert response.status_code == 403
        assert response.get_json()["error"]["code"] == "admin_only"

    @pytest.mark.parametrize(
        ("name", "query"),
        [
            ("interactions", "?limit=0"),
            ("interactions", "?user=guest"),
            ("interactions", "?type=%20"),
            ("recipes", "?offset=-1"),
            ("recipes", "?preview=yes"),
            ("recipes", "?limit=101"),
            ("recipes", "?limit="),
        ],
    )
    def test_answers_422_for_bad_paging_or_filters(self, client: FlaskClient, name: str, query: str) -> None:
        response = admin_request(client, name, query)
        assert response.status_code == 422
        assert response.get_json()["error"]["code"] == "validation_error"

    def test_answers_json_that_is_not_cached(self, client: FlaskClient) -> None:
        response = admin_request(client, "preferences")
        assert response.status_code == 200
        assert response.headers["Cache-Control"] == "no-store"
        assert response.get_json() == []

    def test_counts_tables_activity_and_the_most_opened_recipes(self, client: FlaskClient) -> None:
        record_some_activity(client)
        overview = admin_request(client, "overview").get_json()
        assert list(overview) == ["tables", "importRun", "eventCounts", "mostOpenedRecipes"]
        tables = {table["name"]: table for table in overview["tables"]}
        assert tables["app_interaction_events"] == {"name": "app_interaction_events", "group": "app", "rows": 5}
        assert any(table["group"] == "knowledge" and table["rows"] > 0 for table in overview["tables"])
        assert tables["dataset_preview_sample"]["group"] == "dataset"
        assert [table["name"] for table in overview["tables"]] == sorted(tables)
        assert set(overview["importRun"]) == {"finishedAt", "sourcePath", "rowsRead", "rowsImported", "rowsRejected"}
        assert overview["eventCounts"][0] == {"eventType": "recipe_opened", "count": 2}
        assert overview["mostOpenedRecipes"] == [
            {"recipeId": 43911, "recipeName": "Cheesy Chicken", "opens": 2, "users": 1}
        ]

    def test_pages_and_filters_the_activity_log_newest_first(self, client: FlaskClient) -> None:
        record_some_activity(client)
        page = admin_request(client, "interactions", "?limit=2").get_json()
        assert page["total"] == 5
        assert [event["eventType"] for event in page["events"]] == ["preference_saved", "plan_saved"]

        opens = admin_request(client, "interactions", "?user=user&type=recipe_opened&offset=1").get_json()
        assert opens["total"] == 2
        assert len(opens["events"]) == 1
        event = opens["events"][0]
        assert [event["userId"], event["recipeId"], event["details"]["rank"]] == ["user", 43911, 1]
        assert list(event) == [
            "id", "userId", "eventType", "recipeId", "searchId", "planId", "details", "occurredAt"
        ]

    def test_uses_the_last_value_of_a_repeated_query_parameter(self, client: FlaskClient) -> None:
        record_some_activity(client)
        page = admin_request(client, "interactions", "?limit=0&limit=1").get_json()
        assert len(page["events"]) == 1

    def test_lists_preferences_and_each_roles_saved_data(self, client: FlaskClient) -> None:
        record_some_activity(client)
        preferences = admin_request(client, "preferences").get_json()
        assert len(preferences) == 1
        assert [preferences[0]["userId"], preferences[0]["value"]["ingredients"]] == ["user", ["egg"]]

        saved = admin_request(client, "saved-data").get_json()
        assert [[data["userId"], len(data["searches"]), len(data["plans"])] for data in saved] == [
            ["admin", 0, 1],
            ["user", 1, 0],
        ]
        assert list(saved[0]) == ["userId", "searches", "plans", "ratings"]

    def test_searches_recipe_features_and_limits_them_to_the_preview_sample(self, client: FlaskClient) -> None:
        page = admin_request(client, "recipes", "?q=Casserole&preview=true&limit=5").get_json()
        assert page["total"] > 0
        assert len(page["recipes"]) <= 5
        for recipe in page["recipes"]:
            assert "casserole" in recipe["name"].lower()
            assert recipe["inPreview"] is True
            assert len(recipe["ingredients"]) == recipe["ingredientCount"]

    def test_marks_recipes_outside_the_preview_sample(self, client: FlaskClient) -> None:
        everything = admin_request(client, "recipes", "?q=casserole&limit=100").get_json()
        preview_only = admin_request(client, "recipes", "?q=casserole&preview=true").get_json()
        assert everything["total"] > preview_only["total"]
        assert any(recipe["inPreview"] is False for recipe in everything["recipes"])

    def test_returns_the_knowledge_base_stored_in_the_kb_tables(self, client: FlaskClient) -> None:
        knowledge = admin_request(client, "knowledge-base").get_json()
        assert "olive oil" in knowledge["wordLists"]["default_pantry_staples"]
        assert any("scallion" in group for group in knowledge["ingredientGroups"]["synonym"])


class TestRecipeScope:
    def test_serves_every_recipe_when_the_scope_is_all(self, tmp_path: Path) -> None:
        client = make_app(tmp_path, RECIPE_SCOPE_ALL).test_client()
        everything = admin_request(client, "recipes", "?q=casserole").get_json()
        served = admin_request(client, "recipes", "?q=casserole&preview=true").get_json()
        assert served["total"] == everything["total"]
        assert all(recipe["inPreview"] for recipe in served["recipes"])

    def test_limits_to_the_preview_sample_when_the_scope_is_preview(self, tmp_path: Path) -> None:
        client = make_app(tmp_path, RECIPE_SCOPE_PREVIEW).test_client()
        served = admin_request(client, "recipes", "?preview=true").get_json()
        assert served["total"] == preview_sample_size()
