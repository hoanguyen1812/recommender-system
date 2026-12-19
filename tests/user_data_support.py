import itertools
import sqlite3
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any

from flask.testing import FlaskClient

from recipe_app.database import open_app_connection
from recipe_app.user_data.errors import ERROR_STATUS, UserDataError
from recipe_app.user_data.startup import prepare_app_database
from recipe_app.user_data.store import StoreOptions, UserDataStore

ROLE_HEADER = "x-demo-role"
CLOCK_START = datetime(2026, 12, 4, 9, 0, 0, tzinfo=UTC)

SETTINGS = {
    "limits": {
        "portionGrams": 300,
        "maxDurationMinutes": 30,
        "maxKcal": 700,
        "minProtein": 30,
        "maxCarbohydrates": None,
        "maxFat": None,
        "excludedIngredients": [],
    },
    "kcalTarget": None,
    "proteinTarget": 40,
    "meals": 3,
    "overlapWeight": 0.3,
}

DEFAULT_FRIDGE_SETTINGS = {
    "ingredients": [],
    "useStaples": True,
    "staples": ["salt", "pepper", "olive oil"],
    "exclude": [],
    "diet": None,
    "maxDurationMinutes": None,
    "maxMissing": None,
    "sort": "best",
}

OMELETTE = {"recipeId": 1, "recipeName": "Omelette", "bucket": "cook_now", "rank": 2}


def search_request(ingredients: list[str], **overrides: Any) -> dict[str, Any]:
    request = {
        "ingredients": ingredients,
        "useStaples": True,
        "staples": ["salt", "water"],
        "filters": {"exclude": [], "diet": None, "maxDurationMinutes": None, "maxMissing": None, "sort": "best"},
        "resultCount": 12,
    }
    return {**request, **overrides}


def plan_request(name: str, week_start: str = "2026-12-07") -> dict[str, Any]:
    return {
        "name": name,
        "weekStart": week_start,
        "settings": SETTINGS,
        "items": [
            {"day": 1, "position": 0, "recipeId": 1001, "recipeName": "Lentil soup"},
            {"day": 0, "position": 0, "recipeId": 135599, "recipeName": "Chicken stir fry"},
        ],
    }


def rating(recipe_id: int, stars: Any) -> dict[str, Any]:
    return {"recipeId": recipe_id, "recipeName": f"Omelette {recipe_id}", "stars": stars}


def deterministic_store_options() -> StoreOptions:
    ticks = itertools.count(1)
    ids = itertools.count(1)
    return StoreOptions(
        clock=lambda: CLOCK_START + timedelta(seconds=next(ticks)),
        create_id=lambda: f"id-{next(ids)}",
        history_limit=3,
    )


def open_prepared_database(folder: Path) -> sqlite3.Connection:
    connection = open_app_connection(folder / "user-data.db")
    prepare_app_database(connection)
    return connection


def count_rows(connection: sqlite3.Connection, table: str) -> int:
    return connection.execute(f"SELECT count(*) FROM {table}").fetchone()[0]


def sqlite_store(folder: Path, **store_arguments: Any) -> UserDataStore:
    return UserDataStore(open_prepared_database(folder), deterministic_store_options(), **store_arguments)


class ApiUserDataStore:
    def __init__(self, client: FlaskClient):
        self.client = client

    def send(self, role: str, method: str, path: str, body: Any = None) -> Any:
        response = self.client.open(
            f"/api/me{path}", method=method, headers={ROLE_HEADER: role}, json=body
        )
        if response.status_code >= 400:
            error = response.get_json()["error"]
            if error["code"] in ERROR_STATUS:
                raise UserDataError(error["code"], error["message"])
            raise UserDataError("storage_unavailable", error["message"])
        if response.status_code == 204:
            return None
        return response.get_json()

    def list_searches(self, role: str, limit: int) -> list[dict[str, Any]]:
        return self.send(role, "GET", f"/searches?limit={limit}")

    def save_search(self, role: str, search: Any) -> str:
        return self.send(role, "POST", "/searches", search)["id"]

    def record_opened(self, role: str, search_id: str, opened: Any) -> None:
        self.send(role, "POST", f"/searches/{search_id}/opened", opened)

    def delete_search(self, role: str, search_id: str) -> None:
        self.send(role, "DELETE", f"/searches/{search_id}")

    def list_plans(self, role: str) -> list[dict[str, Any]]:
        return self.send(role, "GET", "/plans")

    def get_plan(self, role: str, plan_id: str) -> dict[str, Any]:
        return self.send(role, "GET", f"/plans/{plan_id}")

    def save_plan(self, role: str, plan: Any) -> str:
        return self.send(role, "POST", "/plans", plan)["id"]

    def update_plan(self, role: str, plan_id: str, changes: Any) -> None:
        self.send(role, "PATCH", f"/plans/{plan_id}", changes)

    def duplicate_plan_to_next_week(self, role: str, plan_id: str) -> dict[str, Any]:
        return self.send(role, "POST", f"/plans/{plan_id}/duplicate", {})

    def delete_plan(self, role: str, plan_id: str) -> None:
        self.send(role, "DELETE", f"/plans/{plan_id}")

    def list_ratings(self, role: str) -> list[dict[str, Any]]:
        return self.send(role, "GET", "/ratings")["ratings"]

    def rate_recipe(self, role: str, request: dict[str, Any]) -> dict[str, Any]:
        body = {key: value for key, value in request.items() if key != "recipeId"}
        return self.send(role, "PUT", f"/ratings/{request['recipeId']}", body)

    def remove_rating(self, role: str, recipe_id: int) -> None:
        self.send(role, "DELETE", f"/ratings/{recipe_id}")

    def export_data(self, role: str) -> dict[str, Any]:
        return self.send(role, "GET", "/export")

    def clear_data(self, role: str) -> None:
        self.send(role, "DELETE", "/data")

    def get_fridge_preference(self, role: str) -> Any:
        return self.send(role, "GET", "/preferences/fridge")["value"]

    def save_fridge_preference(self, role: str, settings: dict[str, Any]) -> None:
        self.send(role, "PUT", "/preferences/fridge", settings)
