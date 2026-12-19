import sqlite3
from functools import cache
from pathlib import Path
from typing import Annotated, Any, Literal

from pydantic import AfterValidator, BaseModel, BeforeValidator, ConfigDict, Field

from recipe_app.database import open_dataset_connection
from recipe_app.user_data.js_compat import MAX_SAFE_INTEGER, js_number, parse_json_text
from recipe_app.user_data.recipe_scope import served_recipe_condition
from recipe_app.user_data.schemas import SavingRole, trimmed_between

ADMIN_PAGE_SIZE = 25
ADMIN_MAX_PAGE_SIZE = 100
TOP_RECIPES_LIMIT = 10
RECIPE_OPENED = "recipe_opened"
TABLE_GROUP_PREFIXES = (("dataset_", "dataset"), ("app_", "app"), ("kb_", "knowledge"))

JsonObject = dict[str, Any]


def number_from_query(value: Any) -> Any:
    if isinstance(value, str):
        return js_number(value)
    return value


PageSize = Annotated[int, BeforeValidator(number_from_query), Field(ge=1, le=ADMIN_MAX_PAGE_SIZE)]
PageOffset = Annotated[int, BeforeValidator(number_from_query), Field(ge=0, le=MAX_SAFE_INTEGER)]


class QueryModel(BaseModel):
    model_config = ConfigDict(strict=True, extra="ignore")


class NoQuery(QueryModel):
    pass


class InteractionQuery(QueryModel):
    user: SavingRole | None = None
    event_type: Annotated[str, AfterValidator(trimmed_between(1, 40))] | None = Field(default=None, alias="type")
    limit: PageSize = ADMIN_PAGE_SIZE
    offset: PageOffset = 0


class RecipeFeatureQuery(QueryModel):
    q: Annotated[str, AfterValidator(trimmed_between(0, 80))] = ""
    preview: Literal["true", "false"] = "false"
    limit: PageSize = ADMIN_PAGE_SIZE
    offset: PageOffset = 0


def group_of(table: str) -> str | None:
    for prefix, group in TABLE_GROUP_PREFIXES:
        if table.startswith(prefix):
            return group
    return None


def table_sizes_of(connection: sqlite3.Connection) -> list[JsonObject]:
    names = [row[0] for row in connection.execute("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")]
    sizes = []
    for name in names:
        group = group_of(name)
        if group is not None:
            rows = connection.execute(f'SELECT count(*) FROM "{name}"').fetchone()[0]
            sizes.append({"name": name, "group": group, "rows": rows})
    return sizes


@cache
def dataset_table_sizes(dataset_path: Path) -> tuple[JsonObject, ...]:
    connection = open_dataset_connection(dataset_path)
    try:
        return tuple(table_sizes_of(connection))
    finally:
        connection.close()


class AdminRepository:
    def __init__(self, app: sqlite3.Connection, dataset: sqlite3.Connection, dataset_path: Path, recipe_scope: str):
        self.app = app
        self.dataset = dataset
        self.dataset_path = dataset_path
        self.recipe_scope = recipe_scope

    def overview(self) -> JsonObject:
        return {
            "tables": self.table_sizes(),
            "importRun": self.latest_import_run(),
            "eventCounts": self.event_counts(),
            "mostOpenedRecipes": self.most_opened_recipes(),
        }

    def interactions(self, query: InteractionQuery) -> JsonObject:
        conditions = []
        values: list[Any] = []
        if query.user:
            conditions.append("user_id = ?")
            values.append(query.user)
        if query.event_type:
            conditions.append("event_type = ?")
            values.append(query.event_type)
        where = f"WHERE {' AND '.join(conditions)}" if conditions else ""
        total = self.app.execute(f"SELECT count(*) FROM app_interaction_events {where}", values).fetchone()[0]
        rows = self.app.execute(
            f"SELECT * FROM app_interaction_events {where} ORDER BY id DESC LIMIT ? OFFSET ?",
            [*values, query.limit, query.offset],
        ).fetchall()
        return {"total": total, "events": [self.admin_interaction(row) for row in rows]}

    def preferences(self) -> list[JsonObject]:
        rows = self.app.execute("SELECT * FROM app_user_preferences ORDER BY user_id, preference_key").fetchall()
        return [
            {
                "userId": row["user_id"],
                "preferenceKey": row["preference_key"],
                "value": parse_json_text(row["value_json"]),
                "updatedAt": row["updated_at"],
            }
            for row in rows
        ]

    def recipe_features(self, query: RecipeFeatureQuery) -> JsonObject:
        served = served_recipe_condition(self.recipe_scope)
        conditions = []
        values: list[Any] = []
        if query.q != "":
            conditions.append("instr(name_lower, ?) > 0")
            values.append(query.q.lower())
        if query.preview == "true":
            conditions.append(served)
        where = f"WHERE {' AND '.join(conditions)}" if conditions else ""
        total = self.dataset.execute(f"SELECT count(*) FROM dataset_recipes {where}", values).fetchone()[0]
        rows = self.dataset.execute(
            f"""SELECT id, name, kcal, protein, carbohydrates, fat, duration_minutes, avg_rating, servings,
                ingredient_count, {served} AS in_preview
                FROM dataset_recipes {where} ORDER BY id LIMIT ? OFFSET ?""",
            [*values, query.limit, query.offset],
        ).fetchall()
        ingredients = self.ingredients_of([row["id"] for row in rows])
        recipes = [self.recipe_features_row(row, ingredients.get(row["id"], [])) for row in rows]
        return {"total": total, "recipes": recipes}

    def recipe_features_row(self, row: sqlite3.Row, ingredients: list[str]) -> JsonObject:
        return {
            "id": row["id"],
            "name": row["name"],
            "kcal": row["kcal"],
            "protein": row["protein"],
            "carbohydrates": row["carbohydrates"],
            "fat": row["fat"],
            "durationMinutes": row["duration_minutes"],
            "avgRating": row["avg_rating"],
            "servings": row["servings"],
            "ingredientCount": row["ingredient_count"],
            "inPreview": row["in_preview"] == 1,
            "ingredients": ingredients,
        }

    def ingredients_of(self, recipe_ids: list[int]) -> dict[int, list[str]]:
        by_recipe: dict[int, list[str]] = {}
        if not recipe_ids:
            return by_recipe
        marks = ", ".join("?" for _ in recipe_ids)
        rows = self.dataset.execute(
            f"""SELECT links.recipe_id, ingredients.name FROM dataset_recipe_ingredients links
                JOIN dataset_ingredients ingredients ON ingredients.id = links.ingredient_id
                WHERE links.recipe_id IN ({marks}) ORDER BY links.recipe_id, links.position""",
            recipe_ids,
        )
        for row in rows:
            by_recipe.setdefault(row["recipe_id"], []).append(row["name"])
        return by_recipe

    def table_sizes(self) -> list[JsonObject]:
        sizes = [*dataset_table_sizes(self.dataset_path), *table_sizes_of(self.app)]
        return sorted((dict(size) for size in sizes), key=lambda size: size["name"])

    def latest_import_run(self) -> JsonObject | None:
        row = self.dataset.execute(
            """SELECT finished_at, source_path, rows_read, rows_imported, rows_rejected
               FROM dataset_import_runs ORDER BY finished_at DESC LIMIT 1"""
        ).fetchone()
        if row is None:
            return None
        return {
            "finishedAt": row["finished_at"],
            "sourcePath": row["source_path"],
            "rowsRead": row["rows_read"],
            "rowsImported": row["rows_imported"],
            "rowsRejected": row["rows_rejected"],
        }

    def event_counts(self) -> list[JsonObject]:
        rows = self.app.execute(
            """SELECT event_type, count(*) AS events FROM app_interaction_events
               GROUP BY event_type ORDER BY count(*) DESC, event_type"""
        )
        return [{"eventType": row["event_type"], "count": row["events"]} for row in rows]

    def most_opened_recipes(self) -> list[JsonObject]:
        rows = self.app.execute(
            """SELECT recipe_id, max(json_extract(details_json, '$.recipeName')) AS recipe_name,
                      count(*) AS opens, count(DISTINCT user_id) AS users
               FROM app_interaction_events WHERE event_type = ?
               GROUP BY recipe_id ORDER BY count(*) DESC, recipe_id LIMIT ?""",
            (RECIPE_OPENED, TOP_RECIPES_LIMIT),
        )
        return [
            {
                "recipeId": row["recipe_id"],
                "recipeName": row["recipe_name"] or "",
                "opens": row["opens"],
                "users": row["users"],
            }
            for row in rows
            if row["recipe_id"] is not None
        ]

    def admin_interaction(self, row: sqlite3.Row) -> JsonObject:
        return {
            "id": row["id"],
            "userId": row["user_id"],
            "eventType": row["event_type"],
            "recipeId": row["recipe_id"],
            "searchId": row["search_id"],
            "planId": row["plan_id"],
            "details": parse_json_text(row["details_json"]),
            "occurredAt": row["occurred_at"],
        }
