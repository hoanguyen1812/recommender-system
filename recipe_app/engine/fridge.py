from collections.abc import Callable
from dataclasses import dataclass, field, replace
from functools import cmp_to_key
from typing import Literal

from recipe_app.engine.catalog import DEFAULT_PORTION_GRAMS, Recipe, recipe_summary
from recipe_app.engine.constraints import ConstraintsInput, applied_constraints, resolve_constraints
from recipe_app.engine.fridge_config import (
    ALMOST_THERE_MAX_MISSING,
    FRIDGE_WEIGHTS,
    MAX_REASONS,
    MAX_SUGGESTIONS,
    MISSING_CAP,
    NOT_VEGAN_WORDS,
    NOT_VEGETARIAN_WORDS,
    PLANT_BASED_EXCEPTIONS,
    QUICK_RECIPE_MINUTES,
)
from recipe_app.engine.ingredient_matching import TermResolution, covering_item
from recipe_app.engine.js_compat import js_string, js_trim
from recipe_app.engine.models import unprocessable
from recipe_app.engine.requests import Diet, FridgeRequest, FridgeSort
from recipe_app.engine.state import Engine
from recipe_app.engine.text import any_whole_word_pattern, count_of, is_staple, unique_in_order

MAX_LISTED_NAMES = 3

FridgeBucket = Literal["cook_now", "almost_there", "shopping_needed"]
FridgeItem = dict[str, object]
Comparator = Callable[[FridgeItem, FridgeItem], float]

DIET_PATTERNS = {
    "vegetarian": any_whole_word_pattern(NOT_VEGETARIAN_WORDS),
    "vegan": any_whole_word_pattern(NOT_VEGAN_WORDS),
}

_UNCHANGED = object()


@dataclass(frozen=True)
class FridgeSettings:
    fridge: list[str]
    staples: list[str]
    exclude: list[str]
    diet: Diet | None
    max_duration_minutes: float | None
    max_missing: int | None


@dataclass
class RecipeMatch:
    recipe: Recipe
    matched: list[dict[str, str | None]] = field(default_factory=list)
    missing: list[str] = field(default_factory=list)
    staples_used: list[str] = field(default_factory=list)

    @property
    def need(self) -> int:
        return len(self.matched) + len(self.missing)


def is_plant_based_exception(ingredient: str) -> bool:
    return any(exception in ingredient for exception in PLANT_BASED_EXCEPTIONS)


def fits_diet(recipe: Recipe, diet: Diet | None) -> bool:
    if diet is None:
        return True
    pattern = DIET_PATTERNS[diet]
    return all(
        is_plant_based_exception(ingredient) or pattern.search(ingredient) is None for ingredient in recipe.ingredients
    )


def fits_time(recipe: Recipe, max_duration_minutes: float | None) -> bool:
    if max_duration_minutes is None:
        return True
    return recipe.duration_minutes is not None and recipe.duration_minutes <= max_duration_minutes


def hard_filter(engine: Engine, settings: FridgeSettings) -> Callable[[Recipe], bool]:
    exclusion_tests = [engine.matcher.mention_test(term) for term in settings.exclude]

    def passes(recipe: Recipe) -> bool:
        if not fits_time(recipe, settings.max_duration_minutes):
            return False
        if not fits_diet(recipe, settings.diet):
            return False
        return not any(mentions(recipe) for mentions in exclusion_tests)

    return passes


def match_recipe(engine: Engine, recipe: Recipe, settings: FridgeSettings) -> RecipeMatch | None:
    match = RecipeMatch(recipe)
    for name in engine.matcher.canonical_ingredients(recipe):
        if is_staple(name) or covering_item(settings.staples, name) is not None:
            match.staples_used.append(name)
            continue
        fridge_item = covering_item(settings.fridge, name)
        if fridge_item is None:
            match.missing.append(name)
        else:
            via = None if fridge_item == name else fridge_item
            match.matched.append({"name": name, "via": via})
    if not match.matched or match.need == 0:
        return None
    return match


def bucket_for(missing_count: int) -> FridgeBucket:
    if missing_count == 0:
        return "cook_now"
    if missing_count <= ALMOST_THERE_MAX_MISSING:
        return "almost_there"
    return "shopping_needed"


def within_missing_limit(missing_count: int, max_missing: int | None) -> bool:
    return max_missing is None or missing_count <= max_missing


def score_breakdown(engine: Engine, match: RecipeMatch, fridge_size: int) -> dict[str, float]:
    have = len(match.matched)
    return {
        "coverage": have / match.need,
        "fridgeShare": min(1, have / fridge_size) if fridge_size > 0 else 0,
        "fewMissing": 1 - min(len(match.missing), MISSING_CAP) / MISSING_CAP,
        "quality": engine.catalog.rating_quality(match.recipe),
    }


def weighted_score(breakdown: dict[str, float]) -> float:
    return (
        FRIDGE_WEIGHTS["coverage"] * breakdown["coverage"]
        + FRIDGE_WEIGHTS["fridgeShare"] * breakdown["fridgeShare"]
        + FRIDGE_WEIGHTS["fewMissing"] * breakdown["fewMissing"]
        + FRIDGE_WEIGHTS["quality"] * breakdown["quality"]
    )


def fridge_items_used(match: RecipeMatch, fridge: list[str]) -> list[str]:
    used = {entry["via"] or entry["name"] for entry in match.matched}
    return [item for item in fridge if item in used]


def natural_list(names: list[str]) -> str:
    shown = names[:MAX_LISTED_NAMES]
    hidden = len(names) - len(shown)
    if hidden > 0:
        return f"{', '.join(shown)} and {hidden} more"
    if len(shown) <= 1:
        return "".join(shown)
    return f"{', '.join(shown[:-1])} and {shown[-1]}"


def missing_reason(missing: list[str]) -> str:
    if not missing:
        return "You have everything you need."
    if len(missing) <= ALMOST_THERE_MAX_MISSING:
        return f"You only need to buy {' and '.join(missing)}."
    return f"You need {count_of(len(missing), 'more ingredient')}: {natural_list(missing)}."


def swap_reason(match: RecipeMatch) -> str | None:
    for entry in match.matched:
        if entry["via"] is not None:
            return f"Your {entry['via']} works for {entry['name']}."
    return None


def reasons_for(match: RecipeMatch, fridge: list[str]) -> list[str]:
    reasons = [f"Uses your {natural_list(fridge_items_used(match, fridge))}.", missing_reason(match.missing)]
    swap = swap_reason(match)
    if swap:
        reasons.append(swap)
    minutes = match.recipe.duration_minutes
    if minutes is not None and minutes <= QUICK_RECIPE_MINUTES:
        reasons.append(f"Ready in {js_string(minutes)} minutes.")
    return reasons[:MAX_REASONS]


def to_fridge_item(engine: Engine, match: RecipeMatch, fridge: list[str]) -> FridgeItem:
    breakdown = score_breakdown(engine, match, len(fridge))
    return {
        "recipe": recipe_summary(match.recipe, DEFAULT_PORTION_GRAMS),
        "bucket": bucket_for(len(match.missing)),
        "matched": match.matched,
        "missing": match.missing,
        "staplesUsed": match.staples_used,
        "have": len(match.matched),
        "need": match.need,
        "matchRatio": len(match.matched) / match.need,
        "score": weighted_score(breakdown),
        "breakdown": breakdown,
        "reasons": reasons_for(match, fridge),
    }


def ascending_with_unknown_last(first: float | None, second: float | None) -> float:
    if first == second:
        return 0
    if first is None:
        return 1
    if second is None:
        return -1
    return first - second


def negated(value: float | None) -> float | None:
    if value is None:
        return None
    return -value


def item_recipe(item: FridgeItem) -> dict[str, object]:
    return item["recipe"]


def missing_count(item: FridgeItem) -> int:
    return len(item["missing"])


def by_rating(first: FridgeItem, second: FridgeItem) -> float:
    return ascending_with_unknown_last(negated(item_recipe(first)["rating"]), negated(item_recipe(second)["rating"]))


def by_duration(first: FridgeItem, second: FridgeItem) -> float:
    return ascending_with_unknown_last(item_recipe(first)["durationMinutes"], item_recipe(second)["durationMinutes"])


def tie_break(first: FridgeItem, second: FridgeItem) -> float:
    return (
        missing_count(first) - missing_count(second)
        or by_rating(first, second)
        or by_duration(first, second)
        or item_recipe(first)["id"] - item_recipe(second)["id"]
    )


def by_best_match(first: FridgeItem, second: FridgeItem) -> float:
    return second["score"] - first["score"] or tie_break(first, second)


def by_fewest_missing(first: FridgeItem, second: FridgeItem) -> float:
    return missing_count(first) - missing_count(second) or by_best_match(first, second)


def by_quickest(first: FridgeItem, second: FridgeItem) -> float:
    return by_duration(first, second) or by_best_match(first, second)


def by_top_rated(first: FridgeItem, second: FridgeItem) -> float:
    return by_rating(first, second) or by_best_match(first, second)


COMPARATORS: dict[str, Comparator] = {
    "best": by_best_match,
    "fewest_missing": by_fewest_missing,
    "quickest": by_quickest,
    "top_rated": by_top_rated,
}


def eligible_matches(engine: Engine, settings: FridgeSettings) -> list[RecipeMatch]:
    passes = hard_filter(engine, settings)
    matches: list[RecipeMatch] = []
    for recipe in engine.catalog.recipes:
        if not passes(recipe):
            continue
        match = match_recipe(engine, recipe, settings)
        if match is not None and within_missing_limit(len(match.missing), settings.max_missing):
            matches.append(match)
    return matches


def rank_fridge(engine: Engine, settings: FridgeSettings, sort: FridgeSort = "best") -> list[FridgeItem]:
    items = [to_fridge_item(engine, match, settings.fridge) for match in eligible_matches(engine, settings)]
    return sorted(items, key=cmp_to_key(COMPARATORS[sort]))


def apply_patch(settings: FridgeSettings, patch: dict[str, object]) -> FridgeSettings:
    changes = {
        "max_missing": patch.get("maxMissing", _UNCHANGED),
        "max_duration_minutes": patch.get("maxDurationMinutes", _UNCHANGED),
        "diet": patch.get("diet", _UNCHANGED),
    }
    updates = {name: value for name, value in changes.items() if value is not _UNCHANGED}
    if patch.get("exclude") is not None:
        updates["exclude"] = patch["exclude"]
    return replace(settings, **updates)


def next_missing_limit(max_missing: int) -> int | None:
    if max_missing >= ALMOST_THERE_MAX_MISSING:
        return None
    return max_missing + 1


def missing_limit_label(upcoming: int | None) -> str:
    if upcoming is None:
        return "Allow any number of missing ingredients"
    return f"Allow up to {count_of(upcoming, 'missing ingredient')}"


def candidate_suggestions(settings: FridgeSettings) -> list[dict[str, object]]:
    candidates: list[dict[str, object]] = []
    if settings.max_missing is not None:
        upcoming = next_missing_limit(settings.max_missing)
        candidates.append(
            {"kind": "allow_more_missing", "label": missing_limit_label(upcoming), "patch": {"maxMissing": upcoming}}
        )
    if settings.max_duration_minutes is not None:
        label = f"Remove the {js_string(settings.max_duration_minutes)}-minute limit"
        candidates.append({"kind": "remove_filter", "label": label, "patch": {"maxDurationMinutes": None}})
    if settings.diet is not None:
        label = f"Remove the {settings.diet} filter"
        candidates.append({"kind": "remove_filter", "label": label, "patch": {"diet": None}})
    for term in settings.exclude:
        remaining = [other for other in settings.exclude if other != term]
        label = f"Allow {term} (check it is safe for you)"
        candidates.append({"kind": "remove_exclusion", "label": label, "patch": {"exclude": remaining}})
    return candidates


def relaxation_suggestions(engine: Engine, settings: FridgeSettings) -> list[dict[str, object]]:
    suggestions: list[dict[str, object]] = []
    for candidate in candidate_suggestions(settings):
        result_count = len(eligible_matches(engine, apply_patch(settings, candidate["patch"])))
        if result_count > 0:
            suggestions.append({**candidate, "resultCount": result_count})
    return suggestions[:MAX_SUGGESTIONS]


def unique_clean_terms(terms: list[str]) -> list[str]:
    cleaned = (js_trim(term).lower() for term in terms)
    return unique_in_order(term for term in cleaned if term)


def unknown_ingredients_message(unknown: list[str]) -> str:
    if unknown:
        return f"We couldn't find these ingredients: {', '.join(unknown)}. Try another name."
    return "Add at least one ingredient other than salt, pepper or water."


def missing_limit_applied_label(max_missing: int) -> str:
    if max_missing == 0:
        return "nothing missing"
    return f"at most {count_of(max_missing, 'missing ingredient')}"


def applied_for(settings: FridgeSettings) -> dict[str, object]:
    constraints = resolve_constraints(
        ConstraintsInput(max_duration_minutes=settings.max_duration_minutes, excluded_ingredients=settings.exclude)
    )
    applied = applied_constraints(constraints)
    labels = list(applied["labels"])
    if settings.diet is not None:
        labels.append(f"{settings.diet} (approximate)")
    if settings.max_missing is not None:
        labels.append(missing_limit_applied_label(settings.max_missing))
    return {"values": applied["values"], "labels": labels}


def group_by_bucket(items: list[FridgeItem]) -> dict[str, list[FridgeItem]]:
    groups: dict[str, list[FridgeItem]] = {"cook_now": [], "almost_there": [], "shopping_needed": []}
    for item in items:
        groups[item["bucket"]].append(item)
    return groups


def fridge_settings_from(engine: Engine, request: FridgeRequest) -> tuple[FridgeSettings, TermResolution]:
    resolution = engine.matcher.resolve_terms(request.ingredients)
    fridge = [term.canonical for term in resolution.resolved if not is_staple(term.canonical)]
    if not fridge:
        raise unprocessable("unknown_ingredients", unknown_ingredients_message(resolution.unknown))
    staples = [term.canonical for term in engine.matcher.resolve_terms(request.pantry_staples).resolved]
    settings = FridgeSettings(
        fridge=fridge,
        staples=staples,
        exclude=unique_clean_terms(request.exclude),
        diet=request.filters.diet,
        max_duration_minutes=request.filters.max_duration_minutes,
        max_missing=request.max_missing,
    )
    return settings, resolution


def fridge_recommendations(engine: Engine, request: FridgeRequest) -> dict[str, object]:
    settings, resolution = fridge_settings_from(engine, request)
    groups = group_by_bucket(rank_fridge(engine, settings, request.sort))
    total = len(groups["cook_now"]) + len(groups["almost_there"]) + len(groups["shopping_needed"])
    suggestions = relaxation_suggestions(engine, settings) if total == 0 else []
    return {
        "fridge": {
            "resolved": [term.as_dict() for term in resolution.resolved],
            "unknown": resolution.unknown,
            "staples": settings.staples,
        },
        "counts": {
            "cookNow": len(groups["cook_now"]),
            "almostThere": len(groups["almost_there"]),
            "shoppingNeeded": len(groups["shopping_needed"]),
        },
        "buckets": {
            "cookNow": groups["cook_now"][: request.count],
            "almostThere": groups["almost_there"][: request.count],
            "shoppingNeeded": groups["shopping_needed"][: request.count],
        },
        "applied": applied_for(settings),
        "suggestions": suggestions,
        "scoring": {"weights": FRIDGE_WEIGHTS},
    }


def resolve_ingredient_terms(engine: Engine, terms: list[str]) -> dict[str, object]:
    return engine.matcher.resolve_terms(terms).as_dict()
