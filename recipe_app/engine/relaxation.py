import math
from dataclasses import dataclass, replace

from recipe_app.engine.catalog import Catalog, NutrientName, Recipe
from recipe_app.engine.constraints import (
    NUTRIENT_UNITS,
    ConstraintCheck,
    Constraints,
    NumericRange,
    RecipeFilter,
    build_checks,
    feasible_filter,
    passes_all,
)
from recipe_app.engine.js_compat import js_sum
from recipe_app.engine.text import format_quantity

MAX_SUGGESTIONS = 3
MAX_COMBINATIONS_PER_SIZE = 2000
BOUND_STEPS = {"duration": 5, "kcal": 10, "servings": 1}
DEFAULT_BOUND_STEP = 1
EXCLUSION_KEY_PREFIX = "exclude:"


@dataclass(frozen=True)
class Relaxation:
    changes: list[str]
    result_count: int
    constraints: Constraints

    def as_dict(self) -> dict[str, object]:
        return {"changes": self.changes, "resultCount": self.result_count, "constraints": self.constraints.as_dict()}


@dataclass(frozen=True)
class RankedRelaxation:
    dropped_exclusions: int
    total_violation: float
    relaxation: Relaxation

    def sort_key(self) -> tuple[int, float, int]:
        return (self.dropped_exclusions, self.total_violation, -self.relaxation.result_count)


@dataclass(frozen=True)
class Loosening:
    constraints: Constraints
    change: str


def binomial(total: int, chosen: int) -> float:
    result: float = 1
    for index in range(1, chosen + 1):
        result = (result * (total - chosen + index)) / index
    return result


def combinations(items: list[ConstraintCheck], size: int) -> list[list[ConstraintCheck]]:
    if size == 0:
        return [[]]
    result: list[list[ConstraintCheck]] = []
    for index, item in enumerate(items):
        for rest in combinations(items[index + 1 :], size - 1):
            result.append([item, *rest])
    return result


def violation_of(recipe: Recipe, loosened: list[ConstraintCheck]) -> float:
    total: float = 0
    for check in loosened:
        if check.limit is None:
            continue
        value = check.limit.value_of(recipe)
        if value is None:
            return math.inf
        scale = abs(check.limit.bound) or 1
        if check.limit.kind == "max":
            gap = value - check.limit.bound
        else:
            gap = check.limit.bound - value
        total += max(gap, 0) / scale
    return total


def round_outward(value: float, check: ConstraintCheck) -> float:
    step = BOUND_STEPS.get(check.group, DEFAULT_BOUND_STEP)
    if check.limit is not None and check.limit.kind == "max":
        return math.ceil(value / step) * step
    return math.floor(value / step) * step


def drop_check(constraints: Constraints, check: ConstraintCheck) -> Loosening:
    if check.group == "excluded_ingredients":
        term = check.key.removeprefix(EXCLUSION_KEY_PREFIX)
        remaining = [item for item in constraints.excluded_ingredients if item != term]
        return Loosening(replace(constraints, excluded_ingredients=remaining), f"Allow {term}")
    if check.group == "duration":
        return Loosening(replace(constraints, max_duration_minutes=None), "Remove the time limit")
    if check.group == "servings":
        return Loosening(replace(constraints, min_servings=None), "Remove the servings requirement")
    nutrient: NutrientName = check.group
    current = constraints.nutrient_range(nutrient)
    if check.limit is not None and check.limit.kind == "min":
        loosened_range = NumericRange(minimum=None, maximum=current.maximum)
        return Loosening(constraints.with_nutrient_range(nutrient, loosened_range), f"Remove the {nutrient} minimum")
    loosened_range = NumericRange(minimum=current.minimum, maximum=None)
    return Loosening(constraints.with_nutrient_range(nutrient, loosened_range), f"Remove the {nutrient} maximum")


def with_bound(constraints: Constraints, check: ConstraintCheck, new_bound: float) -> Loosening:
    old_bound = check.limit.bound if check.limit is not None else 0
    old = format_quantity(old_bound)
    upcoming = format_quantity(new_bound)
    if check.group == "duration":
        change = f"Allow up to {upcoming} min (was {old})"
        return Loosening(replace(constraints, max_duration_minutes=new_bound), change)
    if check.group == "servings":
        change = f"Accept recipes that serve {upcoming} (was {old})"
        return Loosening(replace(constraints, min_servings=math.trunc(new_bound)), change)
    nutrient: NutrientName = check.group
    unit = NUTRIENT_UNITS[nutrient]
    current = constraints.nutrient_range(nutrient)
    if check.limit is not None and check.limit.kind == "max":
        change = f"Allow up to {upcoming} {unit} per portion (was {old})"
        raised_range = NumericRange(minimum=current.minimum, maximum=new_bound)
        return Loosening(constraints.with_nutrient_range(nutrient, raised_range), change)
    change = f"Lower the minimum to {upcoming} {unit} per portion (was {old})"
    lowered_range = NumericRange(minimum=new_bound, maximum=current.maximum)
    return Loosening(constraints.with_nutrient_range(nutrient, lowered_range), change)


def loosen(constraints: Constraints, check: ConstraintCheck, closest: list[Recipe]) -> Loosening:
    limit = check.limit
    if limit is None:
        return drop_check(constraints, check)
    values = [limit.value_of(recipe) for recipe in closest]
    if any(value is None for value in values):
        return drop_check(constraints, check)
    needed = max(values) if limit.kind == "max" else min(values)
    return with_bound(constraints, check, round_outward(needed, check))


def count_matching(catalog: Catalog, constraints: Constraints, allowed: RecipeFilter) -> int:
    feasible = feasible_filter(constraints)
    return sum(1 for recipe in catalog.recipes if allowed(recipe) and feasible(recipe))


@dataclass(frozen=True)
class RelaxationSearch:
    catalog: Catalog
    constraints: Constraints
    checks: list[ConstraintCheck]
    allowed: RecipeFilter
    min_results: int

    def try_relaxation(self, loosened: list[ConstraintCheck]) -> RankedRelaxation | None:
        kept_filter = passes_all([check for check in self.checks if check not in loosened])
        pool = [recipe for recipe in self.catalog.recipes if self.allowed(recipe) and kept_filter(recipe)]
        if len(pool) < self.min_results:
            return None
        scored = sorted(((recipe, violation_of(recipe, loosened)) for recipe in pool), key=lambda entry: entry[1])
        closest = scored[: self.min_results]
        closest_recipes = [recipe for recipe, _violation in closest]
        relaxed = self.constraints
        changes: list[str] = []
        for check in loosened:
            step = loosen(relaxed, check, closest_recipes)
            relaxed = step.constraints
            changes.append(step.change)
        result_count = count_matching(self.catalog, relaxed, self.allowed)
        if result_count < self.min_results:
            return None
        return RankedRelaxation(
            dropped_exclusions=sum(1 for check in loosened if check.group == "excluded_ingredients"),
            total_violation=js_sum(violation for _recipe, violation in closest),
            relaxation=Relaxation(changes=changes, result_count=result_count, constraints=relaxed),
        )


def find_relaxations(
    catalog: Catalog, constraints: Constraints, allowed: RecipeFilter, min_results: int
) -> list[Relaxation]:
    checks = build_checks(constraints)
    if count_matching(catalog, constraints, allowed) >= min_results:
        return []
    search = RelaxationSearch(catalog, constraints, checks, allowed, min_results)
    for size in range(1, len(checks) + 1):
        if binomial(len(checks), size) > MAX_COMBINATIONS_PER_SIZE:
            break
        candidates = [search.try_relaxation(loosened) for loosened in combinations(checks, size)]
        ranked = [candidate for candidate in candidates if candidate is not None]
        if ranked:
            ranked.sort(key=RankedRelaxation.sort_key)
            return [candidate.relaxation for candidate in ranked[:MAX_SUGGESTIONS]]
    return []
