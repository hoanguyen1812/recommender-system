import sqlite3
from collections.abc import Iterator
from dataclasses import dataclass
from typing import Literal

from recipe_app.settings import RECIPE_SCOPE_PREVIEW

RecipeSort = Literal["relevance", "rating", "name", "duration"]

UNKNOWN_RATING = -1
LARGEST_SQLITE_INTEGER = 2**63 - 1

RECIPE_COLUMNS = """r.id, r.name, r.avg_rating, r.duration_minutes, r.servings, r.ingredient_count,
    r.kcal, r.protein, r.carbohydrates, r.fat"""

DETAIL_COLUMNS = f"{RECIPE_COLUMNS}, r.description, r.preparation_steps, r.url"

RATING_ORDER = f"coalesce(r.avg_rating, {UNKNOWN_RATING}) DESC, r.id ASC"

MATCH_TIER = """CASE
    WHEN r.name_lower = :phrase THEN 0
    WHEN substr(r.name_lower, 1, length(:phrase)) = :phrase THEN 1
    ELSE 2
END"""


@dataclass(frozen=True)
class RecipePageQuery:
    words: list[str]
    phrase: str
    sort: RecipeSort
    offset: int
    limit: int


@dataclass(frozen=True)
class RecipeIdPage:
    ids: list[int]
    total: int


def page_order(sort: RecipeSort, phrase: str) -> str:
    if sort == "name":
        return "r.name_sort_rank ASC"
    if sort == "duration":
        return "r.duration_minutes IS NULL ASC, r.duration_minutes ASC, r.id ASC"
    if sort == "relevance" and phrase:
        return f"{MATCH_TIER} ASC, length(r.name_lower) ASC, {RATING_ORDER}"
    return RATING_ORDER


def word_filter(words: list[str]) -> tuple[str, dict[str, str]]:
    if not words:
        return "", {}
    conditions = [f"instr(r.name_lower, :word{index}) > 0" for index in range(len(words))]
    parameters = {f"word{index}": word for index, word in enumerate(words)}
    return "WHERE " + " AND ".join(conditions), parameters


class DatasetRepository:
    def __init__(self, connection: sqlite3.Connection, recipe_scope: str):
        self.connection = connection
        self.scope_join = self.scope_join_for(recipe_scope)

    @staticmethod
    def scope_join_for(recipe_scope: str) -> str:
        if recipe_scope == RECIPE_SCOPE_PREVIEW:
            return "JOIN dataset_preview_sample s ON s.recipe_id = r.id"
        return ""

    def recipe_rows(self) -> Iterator[sqlite3.Row]:
        sql = f"SELECT {RECIPE_COLUMNS}, r.description FROM dataset_recipes r {self.scope_join} ORDER BY r.id"
        return self.connection.execute(sql)

    def ingredient_names(self) -> dict[int, str]:
        rows = self.connection.execute("SELECT id, name FROM dataset_ingredients")
        return {row["id"]: row["name"] for row in rows}

    def recipe_ingredient_rows(self) -> Iterator[sqlite3.Row]:
        sql = f"""SELECT ri.recipe_id, ri.ingredient_id
            FROM dataset_recipe_ingredients ri
            JOIN dataset_recipes r ON r.id = ri.recipe_id
            {self.scope_join}
            ORDER BY ri.recipe_id, ri.position"""
        return self.connection.execute(sql)

    def find_recipe(self, recipe_id: int) -> sqlite3.Row | None:
        if recipe_id > LARGEST_SQLITE_INTEGER:
            return None
        sql = f"SELECT {DETAIL_COLUMNS} FROM dataset_recipes r {self.scope_join} WHERE r.id = ?"
        return self.connection.execute(sql, (recipe_id,)).fetchone()

    def recipe_ingredients(self, recipe_id: int) -> list[str]:
        sql = """SELECT i.name FROM dataset_recipe_ingredients ri
            JOIN dataset_ingredients i ON i.id = ri.ingredient_id
            WHERE ri.recipe_id = ? ORDER BY ri.position"""
        return [row["name"] for row in self.connection.execute(sql, (recipe_id,))]

    def recipe_directions(self, recipe_id: int) -> list[str]:
        sql = "SELECT text FROM dataset_recipe_directions WHERE recipe_id = ? ORDER BY step_number"
        return [row["text"] for row in self.connection.execute(sql, (recipe_id,))]

    def find_page(self, query: RecipePageQuery) -> RecipeIdPage:
        where, parameters = word_filter(query.words)
        total_sql = f"SELECT count(*) AS total FROM dataset_recipes r {self.scope_join} {where}"
        total = self.connection.execute(total_sql, parameters).fetchone()["total"]
        page_sql = f"""SELECT r.id FROM dataset_recipes r {self.scope_join} {where}
            ORDER BY {page_order(query.sort, query.phrase)}
            LIMIT :limit OFFSET :offset"""
        page_parameters = {**parameters, "phrase": query.phrase, "limit": query.limit, "offset": query.offset}
        rows = self.connection.execute(page_sql, page_parameters)
        return RecipeIdPage(ids=[row["id"] for row in rows], total=total)
