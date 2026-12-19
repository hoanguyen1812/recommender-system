import sqlite3
from collections.abc import Iterable
from dataclasses import dataclass, field
from typing import Literal

from recipe_app.engine.js_compat import js_sum, locale_sort_key
from recipe_app.engine.repository import DatasetRepository
from recipe_app.engine.text import is_staple, without_staples

NutrientName = Literal["kcal", "protein", "carbohydrates", "fat"]

NUTRIENT_NAMES: tuple[NutrientName, ...] = ("kcal", "protein", "carbohydrates", "fat")
LOWEST_RATING = 1
HIGHEST_RATING = 5
DEFAULT_PORTION_GRAMS = 300


@dataclass(frozen=True, slots=True)
class Nutrition:
    kcal: float
    protein: float
    carbohydrates: float
    fat: float

    def value(self, nutrient: NutrientName) -> float:
        return getattr(self, nutrient)

    def as_dict(self) -> dict[str, float]:
        return {"kcal": self.kcal, "protein": self.protein, "carbohydrates": self.carbohydrates, "fat": self.fat}


@dataclass(frozen=True, slots=True)
class Recipe:
    id: int
    name: str
    rating: float | None
    duration_minutes: float | None
    servings: int
    ingredient_count: int
    per_hundred_grams: Nutrition
    ingredients: tuple[str, ...]
    non_staple_ingredients: tuple[str, ...]


@dataclass(frozen=True, slots=True)
class IngredientUsage:
    name: str
    recipe_count: int


@dataclass
class Catalog:
    recipes: list[Recipe]
    by_id: dict[int, Recipe] = field(init=False, repr=False)
    mean_rating: float = field(init=False)
    all_ingredient_usage: list[IngredientUsage] = field(init=False, repr=False)
    ingredient_usage: list[IngredientUsage] = field(init=False, repr=False)
    ingredient_vocabulary: dict[str, None] = field(init=False, repr=False)

    def __post_init__(self) -> None:
        self.by_id = {recipe.id: recipe for recipe in self.recipes}
        self.mean_rating = average_rating(self.recipes)
        self.all_ingredient_usage = sorted_by_usage(count_ingredient_usage(self.recipes))
        self.ingredient_usage = [usage for usage in self.all_ingredient_usage if not is_staple(usage.name)]
        self.ingredient_vocabulary = dict.fromkeys(usage.name for usage in self.all_ingredient_usage)

    def find(self, recipe_id: int) -> Recipe | None:
        return self.by_id.get(recipe_id)

    def rating_quality(self, recipe: Recipe) -> float:
        rating = self.mean_rating if recipe.rating is None else recipe.rating
        return (rating - LOWEST_RATING) / (HIGHEST_RATING - LOWEST_RATING)


def average_rating(recipes: Iterable[Recipe]) -> float:
    ratings = [recipe.rating for recipe in recipes if recipe.rating is not None]
    return js_sum(ratings) / max(len(ratings), 1)


def count_ingredient_usage(recipes: Iterable[Recipe]) -> list[IngredientUsage]:
    counts: dict[str, int] = {}
    for recipe in recipes:
        for name in dict.fromkeys(recipe.ingredients):
            counts[name] = counts.get(name, 0) + 1
    return [IngredientUsage(name, recipe_count) for name, recipe_count in counts.items()]


def sorted_by_usage(usages: list[IngredientUsage]) -> list[IngredientUsage]:
    return sorted(usages, key=lambda usage: (-usage.recipe_count, locale_sort_key(usage.name)))


def per_portion(nutrition: Nutrition, portion_grams: float) -> Nutrition:
    factor = portion_grams / 100
    return Nutrition(
        kcal=nutrition.kcal * factor,
        protein=nutrition.protein * factor,
        carbohydrates=nutrition.carbohydrates * factor,
        fat=nutrition.fat * factor,
    )


def recipe_summary(recipe: Recipe, portion_grams: float) -> dict[str, object]:
    return {
        "id": recipe.id,
        "name": recipe.name,
        "rating": recipe.rating,
        "durationMinutes": recipe.duration_minutes,
        "servings": recipe.servings,
        "ingredientCount": recipe.ingredient_count,
        "portionGrams": portion_grams,
        "perPortion": per_portion(recipe.per_hundred_grams, portion_grams).as_dict(),
    }


def nutrition_from_row(row: sqlite3.Row) -> Nutrition:
    return Nutrition(kcal=row["kcal"], protein=row["protein"], carbohydrates=row["carbohydrates"], fat=row["fat"])


def recipe_from_row(row: sqlite3.Row, ingredients: list[str]) -> Recipe:
    names = tuple(ingredients)
    return Recipe(
        id=row["id"],
        name=row["name"],
        rating=row["avg_rating"],
        duration_minutes=row["duration_minutes"],
        servings=row["servings"],
        ingredient_count=row["ingredient_count"],
        per_hundred_grams=nutrition_from_row(row),
        ingredients=names,
        non_staple_ingredients=tuple(without_staples(names)),
    )


def ingredients_by_recipe(repository: DatasetRepository) -> dict[int, list[str]]:
    names = repository.ingredient_names()
    grouped: dict[int, list[str]] = {}
    for row in repository.recipe_ingredient_rows():
        grouped.setdefault(row["recipe_id"], []).append(names[row["ingredient_id"]])
    return grouped


def load_catalog(repository: DatasetRepository) -> tuple[Catalog, dict[int, str]]:
    ingredients = ingredients_by_recipe(repository)
    recipes: list[Recipe] = []
    descriptions: dict[int, str] = {}
    for row in repository.recipe_rows():
        recipes.append(recipe_from_row(row, ingredients.get(row["id"], [])))
        descriptions[row["id"]] = row["description"]
    return Catalog(recipes=recipes), descriptions
