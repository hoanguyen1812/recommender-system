from recipe_app.engine.algorithms import PREVIEW_ALGORITHMS, algorithms_for
from recipe_app.engine.catalog import DEFAULT_PORTION_GRAMS, nutrition_from_row, per_portion, recipe_summary
from recipe_app.engine.js_compat import js_split_on_whitespace, js_sum
from recipe_app.engine.repository import LARGEST_SQLITE_INTEGER, DatasetRepository, RecipePageQuery
from recipe_app.engine.requests import IngredientParams, RecipeListParams
from recipe_app.engine.state import Engine
from recipe_app.errors import ApiError

TOP_INGREDIENTS = 15
UNKNOWN_LABEL = "Not given"
RATING_EDGES = [1.5, 2, 2.5, 3, 3.5, 4, 4.5]
RATING_LABELS = ["1-1.5", "1.5-2", "2-2.5", "2.5-3", "3-3.5", "3.5-4", "4-4.5", "4.5-5"]
KCAL_EDGES = [50, 100, 150, 200, 250, 300, 400, 500]
KCAL_LABELS = [
    "up to 50",
    "50-100",
    "100-150",
    "150-200",
    "200-250",
    "250-300",
    "300-400",
    "400-500",
    "over 500",
]
DURATION_EDGES = [15, 30, 45, 60, 90, 120, 240]
DURATION_LABELS = [
    "up to 15 min",
    "15-30 min",
    "30-45 min",
    "45-60 min",
    "1-1.5 h",
    "1.5-2 h",
    "2-4 h",
    "over 4 h",
]


def health_check(engine: Engine) -> dict[str, object]:
    return {
        "status": "ok",
        "recipes": len(engine.catalog.recipes),
        "algorithms": len(PREVIEW_ALGORITHMS),
        "evaluationAvailable": False,
    }


def list_algorithms(use_case: str | None) -> list[dict[str, object]]:
    return algorithms_for(use_case)


def bucket_index(value: float, upper_edges: list[float]) -> int:
    for index, edge in enumerate(upper_edges):
        if value <= edge:
            return index
    return len(upper_edges)


def bucket_counts(values: list[float | None], upper_edges: list[float], labels: list[str]) -> list[dict[str, object]]:
    counts = [0 for _label in labels]
    unknown = 0
    for value in values:
        if value is None:
            unknown += 1
        else:
            counts[bucket_index(value, upper_edges)] += 1
    buckets: list[dict[str, object]] = [
        {"label": label, "count": count} for label, count in zip(labels, counts, strict=True)
    ]
    if unknown > 0:
        buckets.append({"label": UNKNOWN_LABEL, "count": unknown})
    return buckets


def median(values: list[float]) -> float:
    if not values:
        return 0
    ordered = sorted(values)
    middle = len(ordered) // 2
    if len(ordered) % 2 == 0:
        return (ordered[middle - 1] + ordered[middle]) / 2
    return ordered[middle]


def mean(values: list[float]) -> float:
    if not values:
        return 0
    return js_sum(values) / len(values)


def known_values(values: list[float | None]) -> list[float]:
    return [value for value in values if value is not None]


def share(part: int, total: int) -> float | None:
    if total == 0:
        return None
    return part / total


def catalog_stats(engine: Engine) -> dict[str, object]:
    recipes = engine.catalog.recipes
    ratings = [recipe.rating for recipe in recipes]
    durations = [recipe.duration_minutes for recipe in recipes]
    kcal = [recipe.per_hundred_grams.kcal for recipe in recipes]
    total = len(kcal)
    return {
        "kpis": {
            "recipes": total,
            "ingredients": len(engine.catalog.ingredient_usage),
            "ratedShare": share(len(known_values(ratings)), total),
            "meanRating": mean(known_values(ratings)),
            "durationKnownShare": share(len(known_values(durations)), total),
            "medianDurationMinutes": median(known_values(durations)),
            "medianKcalPerHundredGrams": median(kcal),
        },
        "ratings": bucket_counts(ratings, RATING_EDGES, RATING_LABELS),
        "kcalPerHundredGrams": bucket_counts(kcal, KCAL_EDGES, KCAL_LABELS),
        "durations": bucket_counts(durations, DURATION_EDGES, DURATION_LABELS),
        "topIngredients": [
            {"label": usage.name, "count": usage.recipe_count}
            for usage in engine.catalog.ingredient_usage[:TOP_INGREDIENTS]
        ],
    }


def suggest_ingredients(engine: Engine, params: IngredientParams) -> list[dict[str, object]]:
    return [suggestion.as_dict() for suggestion in engine.matcher.suggest(params.search, params.limit)]


def recipe_not_found(recipe_label: str) -> ApiError:
    return ApiError(404, "not_found", f"Recipe {recipe_label} does not exist")


def page_summary(engine: Engine, recipe_id: int, portion_grams: float) -> dict[str, object]:
    recipe = engine.catalog.find(recipe_id)
    if recipe is None:
        raise recipe_not_found(str(recipe_id))
    return recipe_summary(recipe, portion_grams)


def list_recipes(engine: Engine, repository: DatasetRepository, params: RecipeListParams) -> dict[str, object]:
    words = [word for word in js_split_on_whitespace(params.search.lower()) if word]
    page = repository.find_page(
        RecipePageQuery(
            words=words,
            phrase=" ".join(words),
            sort=params.sort,
            offset=min((params.page - 1) * params.page_size, LARGEST_SQLITE_INTEGER),
            limit=params.page_size,
        )
    )
    portion_grams = DEFAULT_PORTION_GRAMS if params.portion_grams is None else params.portion_grams
    return {
        "items": [page_summary(engine, recipe_id, portion_grams) for recipe_id in page.ids],
        "total": page.total,
        "page": params.page,
        "pageSize": params.page_size,
    }


def get_recipe(
    repository: DatasetRepository, recipe_id: int, recipe_label: str, portion_grams: float | None
) -> dict[str, object]:
    row = repository.find_recipe(recipe_id)
    if row is None:
        raise recipe_not_found(recipe_label)
    chosen_portion = DEFAULT_PORTION_GRAMS if portion_grams is None else portion_grams
    per_hundred_grams = nutrition_from_row(row)
    return {
        "id": row["id"],
        "name": row["name"],
        "rating": row["avg_rating"],
        "durationMinutes": row["duration_minutes"],
        "servings": row["servings"],
        "ingredientCount": row["ingredient_count"],
        "portionGrams": chosen_portion,
        "perPortion": per_portion(per_hundred_grams, chosen_portion).as_dict(),
        "description": row["description"],
        "directions": repository.recipe_directions(recipe_id),
        "ingredients": repository.recipe_ingredients(recipe_id),
        "preparationSteps": row["preparation_steps"],
        "url": row["url"],
        "perHundredGrams": per_hundred_grams.as_dict(),
    }
