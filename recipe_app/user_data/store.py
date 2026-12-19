import sqlite3
import uuid
from collections.abc import Callable, Iterable
from dataclasses import dataclass, field
from datetime import UTC, datetime
from typing import Any

from recipe_app.user_data.errors import UserDataError, not_found, plan_exists, validated
from recipe_app.user_data.js_compat import iso_timestamp, js_trim, json_text, parse_json_text
from recipe_app.user_data.rules import (
    first_free_plan_name,
    name_for_week,
    plan_name_key,
    search_query_key,
    sorted_items,
)
from recipe_app.user_data.schemas import (
    OPENED_RECIPE,
    RATE_RECIPE,
    RECIPE_ID,
    SAVE_MEAL_PLAN,
    SAVE_SEARCH,
    SEARCH_HISTORY_LIMIT,
    UPDATE_MEAL_PLAN,
    MealPlanItem,
)
from recipe_app.user_data.transactions import read_transaction, write_transaction
from recipe_app.user_data.weeks import DAYS_IN_WEEK, add_days

UNLIMITED = -1
ROLE_TABLES = (
    "app_saved_searches",
    "app_meal_plans",
    "app_recipe_ratings",
    "app_user_preferences",
    "app_interaction_events",
)

JsonObject = dict[str, Any]


def current_time() -> datetime:
    return datetime.now(UTC)


def random_id() -> str:
    return str(uuid.uuid4())


def any_recipe_exists(_recipe_id: int) -> bool:
    return True


@dataclass(frozen=True)
class StoreOptions:
    clock: Callable[[], datetime] = current_time
    create_id: Callable[[], str] = random_id
    history_limit: int = SEARCH_HISTORY_LIMIT


@dataclass(frozen=True)
class Interaction:
    event_type: str
    recipe_id: int | None = None
    search_id: str | None = None
    plan_id: str | None = None
    details: JsonObject = field(default_factory=dict)


def requested_recipe_ids(items: Iterable[MealPlanItem]) -> list[int]:
    return [item.recipe_id for item in items]


def stored_recipe_ids(items: Iterable[JsonObject]) -> list[int]:
    return [item["recipeId"] for item in items]


def placeholders(count: int) -> str:
    return ", ".join("?" for _ in range(count))


def rating_from_row(row: sqlite3.Row) -> JsonObject:
    return {
        "recipeId": row["recipe_id"],
        "recipeName": row["recipe_name"],
        "stars": row["stars"],
        "createdAt": row["created_at"],
        "updatedAt": row["updated_at"],
    }


def opened_recipe_from_row(row: sqlite3.Row) -> JsonObject:
    return {
        "recipeId": row["recipe_id"],
        "recipeName": row["recipe_name"],
        "bucket": row["bucket"],
        "rank": row["rank"],
        "openCount": row["open_count"],
        "lastOpenedAt": row["last_opened_at"],
    }


def saved_search_from_row(row: sqlite3.Row, opened: list[JsonObject]) -> JsonObject:
    return {
        "id": row["id"],
        "ingredients": parse_json_text(row["ingredients_json"]),
        "useStaples": bool(row["use_staples"]),
        "staples": parse_json_text(row["staples_json"]),
        "filters": parse_json_text(row["filters_json"]),
        "resultCount": row["result_count"],
        "createdAt": row["created_at"],
        "updatedAt": row["updated_at"],
        "opened": opened,
    }


def interaction_from_row(row: sqlite3.Row) -> JsonObject:
    return {
        "id": row["id"],
        "eventType": row["event_type"],
        "recipeId": row["recipe_id"],
        "searchId": row["search_id"],
        "planId": row["plan_id"],
        "details": parse_json_text(row["details_json"]),
        "occurredAt": row["occurred_at"],
    }


def plan_item_from_row(row: sqlite3.Row) -> JsonObject:
    return {
        "day": row["day"],
        "position": row["position"],
        "recipeId": row["recipe_id"],
        "recipeName": row["recipe_name"],
    }


def next_recency(connection: sqlite3.Connection, table: str) -> int:
    latest = connection.execute(f"SELECT max(recency) FROM {table}").fetchone()[0]
    return (latest or 0) + 1


class UserDataStore:
    def __init__(
        self,
        connection: sqlite3.Connection,
        options: StoreOptions | None = None,
        recipe_exists: Callable[[int], bool] = any_recipe_exists,
    ):
        self.connection = connection
        self.options = options or StoreOptions()
        self.recipe_exists = recipe_exists

    def list_searches(self, role: str, limit: int) -> list[JsonObject]:
        with read_transaction(self.connection):
            return self.searches_of(role, limit)

    def save_search(self, role: str, search: Any) -> str:
        request = validated(SAVE_SEARCH, search)
        now = self.now()
        query_key = search_query_key(request)
        with write_transaction(self.connection):
            existing = self.connection.execute(
                "SELECT id FROM app_saved_searches WHERE user_id = ? AND query_key = ?", (role, query_key)
            ).fetchone()
            columns = {
                "ingredients_json": json_text(request.ingredients),
                "use_staples": request.use_staples,
                "staples_json": json_text(request.staples),
                "filters_json": json_text(request.filters.as_json_value()),
                "result_count": request.result_count,
                "updated_at": now,
                "recency": next_recency(self.connection, "app_saved_searches"),
            }
            if existing is None:
                search_id = self.options.create_id()
                self.insert_row(
                    "app_saved_searches",
                    {"id": search_id, "user_id": role, "query_key": query_key, "created_at": now, **columns},
                )
            else:
                search_id = existing["id"]
                self.update_row("app_saved_searches", columns, "id = ?", (search_id,))
            self.trim_search_history(role)
            self.log(
                role,
                Interaction(
                    "search_saved",
                    search_id=search_id,
                    details={
                        "ingredients": request.ingredients,
                        "filters": request.filters.as_json_value(),
                        "resultCount": request.result_count,
                    },
                ),
            )
            return search_id

    def record_opened(self, role: str, search_id: str, opened: Any) -> None:
        request = validated(OPENED_RECIPE, opened)
        now = self.now()
        with write_transaction(self.connection):
            self.require_search(role, search_id)
            previous = self.connection.execute(
                "SELECT open_count FROM app_search_opened_recipes WHERE search_id = ? AND recipe_id = ?",
                (search_id, request.recipe_id),
            ).fetchone()
            previous_count = previous["open_count"] if previous else 0
            self.upsert_row(
                "app_search_opened_recipes",
                {
                    "search_id": search_id,
                    "recipe_id": request.recipe_id,
                    "recipe_name": request.recipe_name,
                    "bucket": request.bucket,
                    "rank": request.rank,
                    "open_count": previous_count + 1,
                    "last_opened_at": now,
                    "recency": next_recency(self.connection, "app_search_opened_recipes"),
                },
                ("search_id", "recipe_id"),
            )
            self.log(
                role,
                Interaction(
                    "recipe_opened",
                    recipe_id=request.recipe_id,
                    search_id=search_id,
                    details={"recipeName": request.recipe_name, "bucket": request.bucket, "rank": request.rank},
                ),
            )

    def delete_search(self, role: str, search_id: str) -> None:
        with write_transaction(self.connection):
            self.require_search(role, search_id)
            self.connection.execute("DELETE FROM app_saved_searches WHERE id = ?", (search_id,))
            self.log(role, Interaction("search_deleted", search_id=search_id))

    def list_plans(self, role: str) -> list[JsonObject]:
        with read_transaction(self.connection):
            return self.plans_of(role)

    def get_plan(self, role: str, plan_id: str) -> JsonObject:
        with read_transaction(self.connection):
            return self.meal_plan_from_row(self.require_plan(role, plan_id))

    def save_plan(self, role: str, plan: Any) -> str:
        request = validated(SAVE_MEAL_PLAN, plan)
        now = self.now()
        with write_transaction(self.connection):
            existing = self.find_plan_by_week_and_name(role, request.week_start, request.name)
            columns = {
                "name": request.name,
                "name_key": plan_name_key(request.name),
                "settings_json": json_text(request.settings.as_json_value()),
                "updated_at": now,
                "recency": next_recency(self.connection, "app_meal_plans"),
            }
            if existing is None:
                plan_id = self.options.create_id()
                self.insert_row(
                    "app_meal_plans",
                    {"id": plan_id, "user_id": role, "week_start": request.week_start, "created_at": now, **columns},
                )
            else:
                plan_id = existing["id"]
                self.update_row("app_meal_plans", columns, "id = ?", (plan_id,))
            self.replace_items(plan_id, request.items)
            self.log(
                role,
                Interaction(
                    "plan_saved",
                    plan_id=plan_id,
                    details={"weekStart": request.week_start, "recipeIds": requested_recipe_ids(request.items)},
                ),
            )
            return plan_id

    def update_plan(self, role: str, plan_id: str, changes: Any) -> None:
        request = validated(UPDATE_MEAL_PLAN, changes)
        now = self.now()
        with write_transaction(self.connection):
            plan = self.require_plan(role, plan_id)
            name = js_trim(request.name if request.name is not None else plan["name"])
            week_start = request.week_start if request.week_start is not None else plan["week_start"]
            if self.find_plan_by_week_and_name(role, week_start, name, excluded_plan_id=plan_id) is not None:
                raise plan_exists()
            self.update_row(
                "app_meal_plans",
                {"name": name, "name_key": plan_name_key(name), "week_start": week_start, "updated_at": now},
                "id = ?",
                (plan_id,),
            )
            details: JsonObject = {"weekStart": week_start}
            if request.items is not None:
                self.replace_items(plan_id, request.items)
                details["recipeIds"] = requested_recipe_ids(request.items)
            self.log(role, Interaction("plan_updated", plan_id=plan_id, details=details))

    def duplicate_plan_to_next_week(self, role: str, plan_id: str) -> JsonObject:
        now = self.now()
        with write_transaction(self.connection):
            plan = self.meal_plan_from_row(self.require_plan(role, plan_id))
            week_start = add_days(plan["weekStart"], DAYS_IN_WEEK)
            wanted_name = name_for_week(plan["name"], plan["weekStart"], week_start)
            name = first_free_plan_name(
                wanted_name,
                lambda candidate: self.find_plan_by_week_and_name(role, week_start, candidate) is not None,
            )
            copy_id = self.options.create_id()
            self.insert_row(
                "app_meal_plans",
                {
                    "id": copy_id,
                    "user_id": role,
                    "name": name,
                    "name_key": plan_name_key(name),
                    "week_start": week_start,
                    "settings_json": json_text(plan["settings"]),
                    "created_at": now,
                    "updated_at": now,
                    "recency": next_recency(self.connection, "app_meal_plans"),
                },
            )
            self.insert_items(copy_id, plan["items"])
            self.log(
                role,
                Interaction(
                    "plan_duplicated",
                    plan_id=copy_id,
                    details={
                        "fromPlanId": plan_id,
                        "weekStart": week_start,
                        "recipeIds": stored_recipe_ids(plan["items"]),
                    },
                ),
            )
            return {**plan, "id": copy_id, "name": name, "weekStart": week_start, "createdAt": now, "updatedAt": now}

    def delete_plan(self, role: str, plan_id: str) -> None:
        with write_transaction(self.connection):
            self.require_plan(role, plan_id)
            self.connection.execute("DELETE FROM app_meal_plans WHERE id = ?", (plan_id,))
            self.log(role, Interaction("plan_deleted", plan_id=plan_id))

    def list_ratings(self, role: str) -> list[JsonObject]:
        return self.ratings_of(role)

    def rate_recipe(self, role: str, rating: Any) -> JsonObject:
        request = validated(RATE_RECIPE, rating)
        if not self.recipe_exists(request.recipe_id):
            raise UserDataError("validation_error", f"There is no recipe with the id {request.recipe_id}.")
        now = self.now()
        with write_transaction(self.connection):
            previous = self.find_rating(role, request.recipe_id)
            row = {
                "user_id": role,
                "recipe_id": request.recipe_id,
                "recipe_name": request.recipe_name,
                "stars": request.stars,
                "created_at": previous["created_at"] if previous else now,
                "updated_at": now,
                "recency": next_recency(self.connection, "app_recipe_ratings"),
            }
            self.upsert_row("app_recipe_ratings", row, ("user_id", "recipe_id"))
            self.log(
                role,
                Interaction(
                    "recipe_rated",
                    recipe_id=request.recipe_id,
                    details={
                        "recipeName": request.recipe_name,
                        "stars": request.stars,
                        "previousStars": previous["stars"] if previous else None,
                    },
                ),
            )
            return {
                "recipeId": row["recipe_id"],
                "recipeName": row["recipe_name"],
                "stars": row["stars"],
                "createdAt": row["created_at"],
                "updatedAt": row["updated_at"],
            }

    def remove_rating(self, role: str, recipe_id: Any) -> None:
        checked_id = validated(RECIPE_ID, recipe_id)
        with write_transaction(self.connection):
            previous = self.find_rating(role, checked_id)
            if previous is None:
                raise not_found("That rating")
            self.connection.execute(
                "DELETE FROM app_recipe_ratings WHERE user_id = ? AND recipe_id = ?", (role, checked_id)
            )
            self.log(
                role,
                Interaction(
                    "rating_removed",
                    recipe_id=checked_id,
                    details={"recipeName": previous["recipe_name"], "previousStars": previous["stars"]},
                ),
            )

    def export_data(self, role: str) -> JsonObject:
        exported_at = self.now()
        with read_transaction(self.connection):
            return {
                "exportedAt": exported_at,
                "role": role,
                "searches": self.searches_of(role, UNLIMITED),
                "plans": self.plans_of(role),
                "ratings": self.ratings_of(role),
            }

    def clear_data(self, role: str) -> None:
        with write_transaction(self.connection):
            for table in ROLE_TABLES:
                self.connection.execute(f"DELETE FROM {table} WHERE user_id = ?", (role,))

    def get_preference(self, role: str, preference_key: str) -> Any:
        row = self.connection.execute(
            "SELECT value_json FROM app_user_preferences WHERE user_id = ? AND preference_key = ?",
            (role, preference_key),
        ).fetchone()
        if row is None:
            return None
        return parse_json_text(row["value_json"])

    def save_preference(self, role: str, preference_key: str, value: Any) -> None:
        row = {
            "user_id": role,
            "preference_key": preference_key,
            "value_json": json_text(value),
            "updated_at": self.now(),
        }
        with write_transaction(self.connection):
            self.upsert_row("app_user_preferences", row, ("user_id", "preference_key"))
            self.log(role, Interaction("preference_saved", details={"preferenceKey": preference_key}))

    def list_interactions(self, role: str) -> list[JsonObject]:
        rows = self.connection.execute(
            "SELECT * FROM app_interaction_events WHERE user_id = ? ORDER BY id", (role,)
        ).fetchall()
        return [interaction_from_row(row) for row in rows]

    def now(self) -> str:
        return iso_timestamp(self.options.clock())

    def log(self, role: str, interaction: Interaction) -> None:
        self.insert_row(
            "app_interaction_events",
            {
                "user_id": role,
                "event_type": interaction.event_type,
                "recipe_id": interaction.recipe_id,
                "search_id": interaction.search_id,
                "plan_id": interaction.plan_id,
                "details_json": json_text(interaction.details),
                "occurred_at": self.now(),
            },
        )

    def insert_row(self, table: str, row: JsonObject) -> None:
        columns = ", ".join(row)
        self.connection.execute(
            f"INSERT INTO {table} ({columns}) VALUES ({placeholders(len(row))})", tuple(row.values())
        )

    def update_row(self, table: str, changes: JsonObject, where: str, where_values: tuple[Any, ...]) -> None:
        assignments = ", ".join(f"{column} = ?" for column in changes)
        self.connection.execute(
            f"UPDATE {table} SET {assignments} WHERE {where}", (*changes.values(), *where_values)
        )

    def upsert_row(self, table: str, row: JsonObject, key_columns: tuple[str, ...]) -> None:
        columns = ", ".join(row)
        assignments = ", ".join(f"{column} = excluded.{column}" for column in row)
        self.connection.execute(
            f"INSERT INTO {table} ({columns}) VALUES ({placeholders(len(row))}) "
            f"ON CONFLICT ({', '.join(key_columns)}) DO UPDATE SET {assignments}",
            tuple(row.values()),
        )

    def require_search(self, role: str, search_id: str) -> None:
        search = self.connection.execute(
            "SELECT id FROM app_saved_searches WHERE id = ? AND user_id = ?", (search_id, role)
        ).fetchone()
        if search is None:
            raise not_found("That search")

    def require_plan(self, role: str, plan_id: str) -> sqlite3.Row:
        plan = self.connection.execute(
            "SELECT * FROM app_meal_plans WHERE id = ? AND user_id = ?", (plan_id, role)
        ).fetchone()
        if plan is None:
            raise not_found("That plan")
        return plan

    def find_rating(self, role: str, recipe_id: int) -> sqlite3.Row | None:
        return self.connection.execute(
            "SELECT * FROM app_recipe_ratings WHERE user_id = ? AND recipe_id = ?", (role, recipe_id)
        ).fetchone()

    def ratings_of(self, role: str) -> list[JsonObject]:
        rows = self.connection.execute(
            "SELECT * FROM app_recipe_ratings WHERE user_id = ? ORDER BY updated_at DESC, recency DESC", (role,)
        ).fetchall()
        return [rating_from_row(row) for row in rows]

    def find_plan_by_week_and_name(
        self, role: str, week_start: str, name: str, excluded_plan_id: str | None = None
    ) -> sqlite3.Row | None:
        query = "SELECT * FROM app_meal_plans WHERE user_id = ? AND week_start = ? AND name_key = ?"
        values: list[Any] = [role, week_start, plan_name_key(name)]
        if excluded_plan_id is not None:
            query += " AND id <> ?"
            values.append(excluded_plan_id)
        return self.connection.execute(query, values).fetchone()

    def trim_search_history(self, role: str) -> None:
        surplus = self.connection.execute(
            "SELECT id FROM app_saved_searches WHERE user_id = ? "
            "ORDER BY updated_at DESC, recency DESC LIMIT -1 OFFSET ?",
            (role, self.options.history_limit),
        ).fetchall()
        surplus_ids = [row["id"] for row in surplus]
        if surplus_ids:
            self.connection.execute(
                f"DELETE FROM app_saved_searches WHERE id IN ({placeholders(len(surplus_ids))})", surplus_ids
            )

    def replace_items(self, plan_id: str, items: Iterable[MealPlanItem]) -> None:
        self.connection.execute("DELETE FROM app_meal_plan_items WHERE plan_id = ?", (plan_id,))
        self.insert_items(plan_id, [item.as_json_value() for item in sorted_items(items)])

    def insert_items(self, plan_id: str, items: list[JsonObject]) -> None:
        self.connection.executemany(
            "INSERT INTO app_meal_plan_items (plan_id, day, position, recipe_id, recipe_name) VALUES (?, ?, ?, ?, ?)",
            [(plan_id, item["day"], item["position"], item["recipeId"], item["recipeName"]) for item in items],
        )

    def searches_of(self, role: str, limit: int) -> list[JsonObject]:
        rows = self.connection.execute(
            "SELECT * FROM app_saved_searches WHERE user_id = ? ORDER BY updated_at DESC, recency DESC LIMIT ?",
            (role, limit),
        ).fetchall()
        opened = self.opened_by_search([row["id"] for row in rows])
        return [saved_search_from_row(row, opened.get(row["id"], [])) for row in rows]

    def opened_by_search(self, search_ids: list[str]) -> dict[str, list[JsonObject]]:
        by_search: dict[str, list[JsonObject]] = {}
        if not search_ids:
            return by_search
        rows = self.connection.execute(
            f"SELECT * FROM app_search_opened_recipes WHERE search_id IN ({placeholders(len(search_ids))}) "
            "ORDER BY recency DESC",
            search_ids,
        )
        for row in rows:
            by_search.setdefault(row["search_id"], []).append(opened_recipe_from_row(row))
        return by_search

    def plans_of(self, role: str) -> list[JsonObject]:
        rows = self.connection.execute(
            "SELECT * FROM app_meal_plans WHERE user_id = ? ORDER BY week_start DESC, updated_at DESC, recency DESC",
            (role,),
        ).fetchall()
        return [self.meal_plan_from_row(row) for row in rows]

    def meal_plan_from_row(self, row: sqlite3.Row) -> JsonObject:
        items = self.connection.execute(
            "SELECT day, position, recipe_id, recipe_name FROM app_meal_plan_items WHERE plan_id = ? "
            "ORDER BY day, position",
            (row["id"],),
        ).fetchall()
        return {
            "id": row["id"],
            "name": row["name"],
            "weekStart": row["week_start"],
            "settings": parse_json_text(row["settings_json"]),
            "items": [plan_item_from_row(item) for item in items],
            "createdAt": row["created_at"],
            "updatedAt": row["updated_at"],
        }
