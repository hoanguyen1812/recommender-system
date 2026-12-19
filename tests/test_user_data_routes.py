import json
from typing import Any

import pytest
from flask import Flask
from flask.testing import FlaskClient
from werkzeug.test import TestResponse

from recipe_app.user_data.http import STORE_OPTIONS_KEY
from tests.user_data_support import (
    DEFAULT_FRIDGE_SETTINGS,
    ROLE_HEADER,
    ApiUserDataStore,
    deterministic_store_options,
    plan_request,
    search_request,
)

FOUR_STARS = json.dumps({"recipeName": "Omelette", "stars": 4})
UNKNOWN_RECIPE_ID = 10
KNOWN_RECIPE_ID = 9


@pytest.fixture
def client(preview_app: Flask) -> FlaskClient:
    preview_app.config[STORE_OPTIONS_KEY] = deterministic_store_options()
    return preview_app.test_client()


def me_request(
    client: FlaskClient, path: str, role: str | None = None, method: str = "GET", body: Any = None
) -> TestResponse:
    headers = {ROLE_HEADER: role} if role else {}
    return client.open(f"/api/me{path}", method=method, headers=headers, data=body)


def error_code(response: TestResponse) -> str:
    return response.get_json()["error"]["code"]


class TestMeRoutes:
    @pytest.mark.parametrize("role", [None, "guest", "root"])
    def test_refuses_the_guest_role_and_requests_without_a_role(self, client: FlaskClient, role: str | None) -> None:
        response = me_request(client, "/searches", role)
        assert response.status_code == 403
        assert error_code(response) == "guest_role"

    def test_answers_400_for_a_body_that_is_not_json(self, client: FlaskClient) -> None:
        response = me_request(client, "/searches", "user", "POST", "{nope")
        assert response.status_code == 400
        assert response.get_json() == {
            "error": {"code": "invalid_json", "message": "The request body must be valid JSON."}
        }

    def test_answers_422_for_a_missing_body(self, client: FlaskClient) -> None:
        response = me_request(client, "/plans", "user", "POST")
        assert response.status_code == 422
        assert error_code(response) == "validation_error"

    def test_answers_422_with_the_validation_message_for_a_bad_search(self, client: FlaskClient) -> None:
        response = me_request(client, "/searches", "user", "POST", json.dumps(search_request([])))
        assert response.status_code == 422
        assert error_code(response) == "validation_error"
        assert set(response.get_json()["error"]) == {"code", "message"}

    @pytest.mark.parametrize("limit", ["0", "", "abc", "1001", "2.5"])
    def test_answers_422_for_a_search_limit_that_is_not_a_positive_whole_number(
        self, client: FlaskClient, limit: str
    ) -> None:
        response = me_request(client, f"/searches?limit={limit}", "user")
        assert response.status_code == 422

    def test_reads_a_search_limit_the_way_javascript_numbers_do(self, client: FlaskClient) -> None:
        api = ApiUserDataStore(client)
        for ingredient in ["a", "b", "c"]:
            api.save_search("user", search_request([ingredient]))
        response = me_request(client, "/searches?limit=%202.0%20", "user")
        assert [search["ingredients"] for search in response.get_json()] == [["c"], ["b"]]

    def test_answers_json_with_no_store_and_204_without_a_body(self, client: FlaskClient) -> None:
        api = ApiUserDataStore(client)
        plan_id = api.save_plan("user", plan_request("Busy week"))

        listed = me_request(client, "/plans", "user")
        assert listed.status_code == 200
        assert listed.headers["Cache-Control"] == "no-store"
        assert listed.mimetype == "application/json"

        deleted = me_request(client, f"/plans/{plan_id}", "user", "DELETE")
        assert deleted.status_code == 204
        assert deleted.data == b""
        assert "Cache-Control" not in deleted.headers

    def test_answers_409_when_a_rename_clashes(self, client: FlaskClient) -> None:
        api = ApiUserDataStore(client)
        api.save_plan("user", plan_request("Busy week"))
        other = api.save_plan("user", plan_request("Quiet week"))
        response = me_request(client, f"/plans/{other}", "user", "PATCH", json.dumps({"name": "Busy week"}))
        assert response.status_code == 409
        assert error_code(response) == "plan_exists"

    @pytest.mark.parametrize("changes", [{}, {"name": None}, {"weekStart": "2026-12-08"}, {"items": None}])
    def test_answers_422_for_a_plan_change_that_changes_nothing_or_is_invalid(
        self, client: FlaskClient, changes: dict[str, Any]
    ) -> None:
        plan_id = ApiUserDataStore(client).save_plan("user", plan_request("Busy week"))
        response = me_request(client, f"/plans/{plan_id}", "user", "PATCH", json.dumps(changes))
        assert response.status_code == 422

    def test_stores_the_fridge_preference_and_rejects_unknown_keys_and_bad_values(self, client: FlaskClient) -> None:
        api = ApiUserDataStore(client)
        assert api.get_fridge_preference("user") is None
        api.save_fridge_preference("user", {**DEFAULT_FRIDGE_SETTINGS, "ingredients": ["egg"], "extra": True})
        assert api.get_fridge_preference("user") == {**DEFAULT_FRIDGE_SETTINGS, "ingredients": ["egg"]}

        unknown = me_request(client, "/preferences/theme", "user")
        assert unknown.status_code == 404
        assert unknown.get_json()["error"]["message"] == 'The preference "theme" was not found.'
        bad = me_request(client, "/preferences/fridge", "user", "PUT", '{"sort":"x"}')
        assert bad.status_code == 422

    def test_lists_the_interaction_log_for_the_role(self, client: FlaskClient) -> None:
        api = ApiUserDataStore(client)
        search_id = api.save_search("user", search_request(["egg"]))
        api.record_opened("user", search_id, {"recipeId": 9, "recipeName": "Omelette", "bucket": "cook_now", "rank": 1})

        events = me_request(client, "/interactions", "user").get_json()
        assert [[event["eventType"], event["recipeId"]] for event in events] == [
            ["search_saved", None],
            ["recipe_opened", 9],
        ]

    def test_exports_and_clears_the_roles_data(self, client: FlaskClient) -> None:
        api = ApiUserDataStore(client)
        api.save_search("user", search_request(["egg"]))
        exported = me_request(client, "/export", "user").get_json()
        assert list(exported) == ["exportedAt", "role", "searches", "plans", "ratings"]
        assert me_request(client, "/data", "user", "DELETE").status_code == 204
        assert me_request(client, "/searches", "user").get_json() == []


class TestRatingRoutes:
    def test_saves_lists_and_removes_a_rating_with_200_200_and_204(self, client: FlaskClient) -> None:
        saved = me_request(client, f"/ratings/{KNOWN_RECIPE_ID}", "user", "PUT", FOUR_STARS)
        assert saved.status_code == 200
        assert saved.get_json() == {
            "recipeId": KNOWN_RECIPE_ID,
            "recipeName": "Omelette",
            "stars": 4,
            "createdAt": "2026-12-04T09:00:01.000Z",
            "updatedAt": "2026-12-04T09:00:01.000Z",
        }

        listed = me_request(client, "/ratings", "user")
        assert listed.status_code == 200
        assert len(listed.get_json()["ratings"]) == 1

        assert me_request(client, f"/ratings/{KNOWN_RECIPE_ID}", "user", "DELETE").status_code == 204

    @pytest.mark.parametrize("method", ["GET", "PUT", "DELETE"])
    def test_refuses_the_guest_role_with_403(self, client: FlaskClient, method: str) -> None:
        path = "/ratings" if method == "GET" else f"/ratings/{KNOWN_RECIPE_ID}"
        body = FOUR_STARS if method == "PUT" else None
        assert me_request(client, path, "guest", method, body).status_code == 403

    def test_answers_404_when_the_rating_to_remove_does_not_exist(self, client: FlaskClient) -> None:
        response = me_request(client, f"/ratings/{KNOWN_RECIPE_ID}", "user", "DELETE")
        assert response.status_code == 404
        assert error_code(response) == "not_found"

    @pytest.mark.parametrize("recipe_id", ["abc", "1.5", "-3", "9999999999", "\u0663"])
    def test_answers_422_for_the_recipe_id(self, client: FlaskClient, recipe_id: str) -> None:
        put = me_request(client, f"/ratings/{recipe_id}", "user", "PUT", FOUR_STARS)
        remove = me_request(client, f"/ratings/{recipe_id}", "user", "DELETE")
        assert [put.status_code, remove.status_code] == [422, 422]

    @pytest.mark.parametrize("stars", [0, 6, 2.5, "4", None, True])
    def test_answers_422_for_the_stars(self, client: FlaskClient, stars: Any) -> None:
        body = json.dumps({"recipeName": "Omelette", "stars": stars})
        response = me_request(client, f"/ratings/{KNOWN_RECIPE_ID}", "user", "PUT", body)
        assert response.status_code == 422
        assert error_code(response) == "validation_error"

    def test_accepts_whole_stars_written_with_a_decimal_point(self, client: FlaskClient) -> None:
        body = '{"recipeName": "Omelette", "stars": 4.0}'
        response = me_request(client, f"/ratings/{KNOWN_RECIPE_ID}", "user", "PUT", body)
        assert response.status_code == 200
        assert response.get_json()["stars"] == 4

    def test_answers_422_for_a_recipe_that_is_not_in_the_data_set(self, client: FlaskClient) -> None:
        known = me_request(client, f"/ratings/{KNOWN_RECIPE_ID}", "user", "PUT", FOUR_STARS)
        unknown = me_request(client, f"/ratings/{UNKNOWN_RECIPE_ID}", "user", "PUT", FOUR_STARS)
        assert [known.status_code, unknown.status_code] == [200, 422]
        assert unknown.get_json()["error"]["message"] == f"There is no recipe with the id {UNKNOWN_RECIPE_ID}."
