from collections.abc import Callable, Iterable
from dataclasses import dataclass, field, replace
from typing import Literal

from recipe_app.engine.catalog import DEFAULT_PORTION_GRAMS, NUTRIENT_NAMES, Catalog, NutrientName, Recipe, per_portion
from recipe_app.engine.js_compat import js_string, js_trim
from recipe_app.engine.text import format_quantity, unique_in_order, whole_word_pattern

NUTRIENT_UNITS: dict[NutrientName, str] = {
    "kcal": "kcal",
    "protein": "g protein",
    "carbohydrates": "g carbohydrates",
    "fat": "g fat",
}

CheckGroup = Literal["kcal", "protein", "carbohydrates", "fat", "duration", "excluded_ingredients", "servings"]
BoundKind = Literal["min", "max"]
RecipeFilter = Callable[[Recipe], bool]


@dataclass(frozen=True)
class NumericRange:
    minimum: float | None = None
    maximum: float | None = None

    def as_dict(self) -> dict[str, float | None]:
        return {"minimum": self.minimum, "maximum": self.maximum}


@dataclass(frozen=True)
class Constraints:
    portion_grams: float = DEFAULT_PORTION_GRAMS
    max_duration_minutes: float | None = None
    kcal: NumericRange = NumericRange()
    protein: NumericRange = NumericRange()
    carbohydrates: NumericRange = NumericRange()
    fat: NumericRange = NumericRange()
    excluded_ingredients: list[str] = field(default_factory=list)
    min_servings: int | None = None

    def nutrient_range(self, nutrient: NutrientName) -> NumericRange:
        return getattr(self, nutrient)

    def with_nutrient_range(self, nutrient: NutrientName, numeric_range: NumericRange) -> "Constraints":
        return replace(self, **{nutrient: numeric_range})

    def as_dict(self) -> dict[str, object]:
        return {
            "portionGrams": self.portion_grams,
            "maxDurationMinutes": self.max_duration_minutes,
            "kcal": self.kcal.as_dict(),
            "protein": self.protein.as_dict(),
            "carbohydrates": self.carbohydrates.as_dict(),
            "fat": self.fat.as_dict(),
            "excludedIngredients": list(self.excluded_ingredients),
            "minServings": self.min_servings,
        }


@dataclass(frozen=True)
class NumericLimit:
    bound: float
    kind: BoundKind
    value_of: Callable[[Recipe], float | None]


@dataclass(frozen=True, eq=False)
class ConstraintCheck:
    key: str
    group: CheckGroup
    label: str
    passes: RecipeFilter
    limit: NumericLimit | None


@dataclass(frozen=True)
class ConstraintsInput:
    portion_grams: float | None = None
    max_duration_minutes: float | None = None
    kcal: NumericRange | None = None
    protein: NumericRange | None = None
    carbohydrates: NumericRange | None = None
    fat: NumericRange | None = None
    excluded_ingredients: list[str] | None = None
    min_servings: int | None = None


def range_from(numeric_range: NumericRange | None) -> NumericRange:
    if numeric_range is None:
        return NumericRange()
    return NumericRange(minimum=numeric_range.minimum, maximum=numeric_range.maximum)


def cleaned_terms(terms: Iterable[str] | None) -> list[str]:
    cleaned = (js_trim(term).lower() for term in terms or [])
    return unique_in_order(term for term in cleaned if term)


def resolve_constraints(constraints_input: ConstraintsInput | None) -> Constraints:
    given = constraints_input or ConstraintsInput()
    return Constraints(
        portion_grams=given.portion_grams or DEFAULT_PORTION_GRAMS,
        max_duration_minutes=given.max_duration_minutes,
        kcal=range_from(given.kcal),
        protein=range_from(given.protein),
        carbohydrates=range_from(given.carbohydrates),
        fat=range_from(given.fat),
        excluded_ingredients=cleaned_terms(given.excluded_ingredients),
        min_servings=given.min_servings,
    )


def numeric_check(key: str, group: CheckGroup, label: str, limit: NumericLimit) -> ConstraintCheck:
    def passes(recipe: Recipe) -> bool:
        value = limit.value_of(recipe)
        if value is None:
            return False
        if limit.kind == "min":
            return value >= limit.bound
        return value <= limit.bound

    return ConstraintCheck(key=key, group=group, label=label, passes=passes, limit=limit)


def recipe_duration(recipe: Recipe) -> float | None:
    return recipe.duration_minutes


def recipe_servings(recipe: Recipe) -> float | None:
    return recipe.servings


def duration_checks(constraints: Constraints) -> list[ConstraintCheck]:
    limit = constraints.max_duration_minutes
    if limit is None:
        return []
    label = f"ready in {format_quantity(limit)} min or less"
    return [numeric_check("duration_max", "duration", label, NumericLimit(limit, "max", recipe_duration))]


def portion_value_reader(portion_grams: float, nutrient: NutrientName) -> Callable[[Recipe], float | None]:
    def value_of(recipe: Recipe) -> float | None:
        return per_portion(recipe.per_hundred_grams, portion_grams).value(nutrient)

    return value_of


def nutrient_checks(constraints: Constraints, nutrient: NutrientName) -> list[ConstraintCheck]:
    numeric_range = constraints.nutrient_range(nutrient)
    unit = NUTRIENT_UNITS[nutrient]
    value_of = portion_value_reader(constraints.portion_grams, nutrient)
    checks: list[ConstraintCheck] = []
    if numeric_range.minimum is not None:
        label = f"at least {format_quantity(numeric_range.minimum)} {unit} per portion"
        limit = NumericLimit(numeric_range.minimum, "min", value_of)
        checks.append(numeric_check(f"{nutrient}_min", nutrient, label, limit))
    if numeric_range.maximum is not None:
        label = f"at most {format_quantity(numeric_range.maximum)} {unit} per portion"
        limit = NumericLimit(numeric_range.maximum, "max", value_of)
        checks.append(numeric_check(f"{nutrient}_max", nutrient, label, limit))
    return checks


def contains_ingredient(recipe: Recipe, term: str) -> bool:
    pattern = whole_word_pattern(term)
    return any(pattern.search(ingredient) for ingredient in recipe.ingredients)


def exclusion_check(term: str) -> ConstraintCheck:
    def passes(recipe: Recipe) -> bool:
        return not contains_ingredient(recipe, term)

    return ConstraintCheck(
        key=f"exclude:{term}", group="excluded_ingredients", label=f"no {term}", passes=passes, limit=None
    )


def servings_checks(constraints: Constraints) -> list[ConstraintCheck]:
    minimum = constraints.min_servings
    if minimum is None:
        return []
    label = f"serves at least {js_string(minimum)}"
    return [numeric_check("servings_min", "servings", label, NumericLimit(minimum, "min", recipe_servings))]


def build_checks(constraints: Constraints) -> list[ConstraintCheck]:
    checks = duration_checks(constraints)
    for nutrient in NUTRIENT_NAMES:
        checks.extend(nutrient_checks(constraints, nutrient))
    checks.extend(exclusion_check(term) for term in constraints.excluded_ingredients)
    checks.extend(servings_checks(constraints))
    return checks


def passes_all(checks: list[ConstraintCheck]) -> RecipeFilter:
    def passes(recipe: Recipe) -> bool:
        return all(check.passes(recipe) for check in checks)

    return passes


def feasible_filter(constraints: Constraints) -> RecipeFilter:
    return passes_all(build_checks(constraints))


def candidate_recipes(catalog: Catalog, constraints: Constraints, allowed: RecipeFilter) -> list[Recipe]:
    feasible = feasible_filter(constraints)
    return [recipe for recipe in catalog.recipes if allowed(recipe) and feasible(recipe)]


def count_limits(constraints: Constraints) -> int:
    return len(build_checks(constraints))


def applied_constraints(constraints: Constraints) -> dict[str, object]:
    return {"values": constraints.as_dict(), "labels": [check.label for check in build_checks(constraints)]}


def allow_every_recipe(recipe: Recipe) -> bool:
    return True


def allow_all_except(recipe_id: int | None) -> RecipeFilter:
    def allowed(recipe: Recipe) -> bool:
        return recipe.id != recipe_id

    return allowed
