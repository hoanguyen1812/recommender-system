from collections.abc import Callable, Mapping
from dataclasses import dataclass
from typing import Literal

from recipe_app.engine.algorithms import PREVIEW_ALGORITHMS, find_algorithm
from recipe_app.engine.catalog import Catalog, NutrientName, Recipe, per_portion
from recipe_app.engine.constraints import NUTRIENT_UNITS, Constraints, count_limits
from recipe_app.engine.features import cosine, euclidean_distance, weighted_vector
from recipe_app.engine.js_compat import fnv1a_hash, js_trim, json_stringify, to_fixed, utf16_sort_key
from recipe_app.engine.state import Engine
from recipe_app.engine.text import count_of, format_quantity, is_staple, listed, whole_word_pattern
from recipe_app.errors import ApiError

DEFAULT_RATING_WEIGHT = 0.1
COVERAGE_TIE_BREAK = 1e-3
MAX_NUTRITION_DISTANCE = 2
SIMILAR_NUTRITION_THRESHOLD = 0.9
INGREDIENT_SIMILARITY_WEIGHT = 5 / 9
DESCRIPTION_SIMILARITY_WEIGHT = 2 / 9
NUTRITION_SIMILARITY_WEIGHT = 2 / 9
DURATION_REFERENCE_MINUTES = 120
UNKNOWN_DURATION_UTILITY = 0.5
MAX_KNOWLEDGE_REASONS = 3
MAX_CONTENT_REASONS = 2
UNRATED_SCORE = -1
HASH_RANGE = 2**32
TARGET_NUTRIENTS: tuple[NutrientName, ...] = ("kcal", "protein", "carbohydrates", "fat")

Breakdown = dict[str, float]
PantryScoring = Literal["dice", "coverage", "tfidf"]


@dataclass(frozen=True)
class Scored:
    total: float
    parts: Breakdown


@dataclass(frozen=True)
class Model:
    score: Callable[[Recipe], Scored]
    reasons: Callable[[Recipe, Breakdown], list[str]]


@dataclass(frozen=True)
class Ranked:
    recipe: Recipe
    score: float
    breakdown: Breakdown
    reasons: list[str]


@dataclass(frozen=True)
class UtilityQuery:
    constraints: Constraints
    targets: dict[str, float | None]
    weights: dict[str, float]

    def as_dict(self) -> dict[str, object]:
        return {"constraints": self.constraints.as_dict(), "targets": self.targets, "weights": self.weights}


def unprocessable(code: str, message: str) -> ApiError:
    return ApiError(422, code, message)


def require_algorithm(algorithm_id: str, use_case: str) -> None:
    algorithm = find_algorithm(algorithm_id)
    if algorithm is None:
        known = ", ".join(str(candidate["id"]) for candidate in PREVIEW_ALGORITHMS if use_case in candidate["useCases"])
        raise unprocessable("unknown_algorithm", f"Unknown algorithm '{algorithm_id}'; choose one of {known}")
    if use_case not in algorithm["useCases"]:
        raise unprocessable("unsupported_use_case", f"{algorithm['name']} does not support the {use_case} use case")


def rank_top_k(candidates: list[Recipe], model: Model, k: int) -> list[Ranked]:
    scored = [(recipe, model.score(recipe)) for recipe in candidates]
    scored.sort(key=lambda entry: (-entry[1].total, entry[0].id))
    return [
        Ranked(recipe=recipe, score=result.total, breakdown=result.parts, reasons=model.reasons(recipe, result.parts))
        for recipe, result in scored[:k]
    ]


def random_model(fingerprint: str) -> Model:
    def score(recipe: Recipe) -> Scored:
        return Scored(total=fnv1a_hash(f"{fingerprint}:{recipe.id}") / HASH_RANGE, parts={})

    def reasons(recipe: Recipe, breakdown: Breakdown) -> list[str]:
        return ["Random pick (baseline)"]

    return Model(score=score, reasons=reasons)


def rating_reason(recipe: Recipe) -> str:
    if recipe.rating is None:
        return "Not rated yet"
    return f"Rated {to_fixed(recipe.rating, 1)} out of 5"


def top_rated_score(recipe: Recipe) -> Scored:
    if recipe.rating is None:
        return Scored(total=UNRATED_SCORE, parts={})
    return Scored(total=recipe.rating, parts={})


def top_rated_reasons(recipe: Recipe, breakdown: Breakdown) -> list[str]:
    return [rating_reason(recipe)]


TOP_RATED_MODEL = Model(score=top_rated_score, reasons=top_rated_reasons)


def with_rating(catalog: Catalog, content: Model, rating_weight: float) -> Model:
    def score(recipe: Recipe) -> Scored:
        scored = content.score(recipe)
        quality = catalog.rating_quality(recipe)
        total = (1 - rating_weight) * scored.total + rating_weight * quality
        return Scored(total=total, parts={**scored.parts, "content": scored.total, "rating": quality})

    def reasons(recipe: Recipe, breakdown: Breakdown) -> list[str]:
        return [*content.reasons(recipe, breakdown)[:MAX_CONTENT_REASONS], rating_reason(recipe)]

    return Model(score=score, reasons=reasons)


def vocabulary_matches(vocabulary: Mapping[str, None], cleaned: str) -> list[str]:
    if cleaned in vocabulary:
        return [cleaned]
    pattern = whole_word_pattern(cleaned)
    return [name for name in vocabulary if pattern.search(name)]


def resolve_ingredients(catalog: Catalog, terms: list[str]) -> list[str]:
    resolved: dict[str, None] = {}
    for term in terms:
        cleaned = js_trim(term).lower()
        for name in vocabulary_matches(catalog.ingredient_vocabulary, cleaned):
            if not is_staple(name):
                resolved[name] = None
    return list(resolved)


@dataclass(frozen=True)
class PantryOverlap:
    overlap: int
    pantry_share: float
    recipe_share: float
    dice: float


def pantry_overlap(recipe: Recipe, pantry: set[str]) -> PantryOverlap:
    ingredients = set(recipe.non_staple_ingredients)
    overlap = sum(1 for name in ingredients if name in pantry)
    pantry_share = overlap / len(pantry) if pantry else 0
    recipe_share = overlap / len(ingredients) if ingredients else 0
    sizes = len(ingredients) + len(pantry)
    dice = (2 * overlap) / sizes if sizes > 0 else 0
    return PantryOverlap(overlap, pantry_share, recipe_share, dice)


def pantry_reasons(recipe: Recipe, pantry: set[str]) -> list[str]:
    ingredients = recipe.non_staple_ingredients
    have = [name for name in ingredients if name in pantry]
    missing = [name for name in ingredients if name not in pantry]
    if not have:
        return ["Uses none of your ingredients"]
    reasons = [f"Uses {len(have)} of your {count_of(len(pantry), 'ingredient')}: {listed(have)}"]
    if missing:
        reasons.append(f"You still need {len(missing)}: {listed(missing)}")
    else:
        reasons.append("You have every ingredient apart from staples")
    return reasons


def pantry_content_model(engine: Engine, pantry: list[str], scoring: PantryScoring) -> Model:
    pantry_set = set(pantry)
    pantry_vector = weighted_vector(pantry, engine.features.ingredient_weights)

    def score(recipe: Recipe) -> Scored:
        shares = pantry_overlap(recipe, pantry_set)
        parts: Breakdown = {
            "pantry_share": shares.pantry_share,
            "recipe_share": shares.recipe_share,
            "dice": shares.dice,
        }
        if scoring == "tfidf":
            parts["tfidf"] = cosine(pantry_vector, engine.features.ingredient_vector(recipe))
            return Scored(total=parts["tfidf"], parts=parts)
        if scoring == "coverage":
            return Scored(total=shares.recipe_share + COVERAGE_TIE_BREAK * shares.dice, parts=parts)
        return Scored(total=shares.dice, parts=parts)

    def reasons(recipe: Recipe, breakdown: Breakdown) -> list[str]:
        return pantry_reasons(recipe, pantry_set)

    return Model(score=score, reasons=reasons)


def pantry_fingerprint(pantry: list[str]) -> str:
    return "pantry:" + "|".join(sorted(pantry, key=utf16_sort_key))


def pantry_model(engine: Engine, algorithm_id: str, pantry: list[str]) -> Model:
    match algorithm_id:
        case "content_coverage":
            return pantry_content_model(engine, pantry, "coverage")
        case "content_tfidf":
            return pantry_content_model(engine, pantry, "tfidf")
        case "hybrid":
            return with_rating(engine.catalog, pantry_content_model(engine, pantry, "dice"), DEFAULT_RATING_WEIGHT)
        case "random":
            return random_model(pantry_fingerprint(pantry))
        case "top_rated":
            return TOP_RATED_MODEL
        case _:
            return pantry_content_model(engine, pantry, "dice")


def similarity_parts(engine: Engine, seed: Recipe, recipe: Recipe) -> Breakdown:
    features = engine.features
    distance = euclidean_distance(features.nutrition_profile(seed), features.nutrition_profile(recipe))
    return {
        "ingredients": cosine(features.ingredient_vector(seed), features.ingredient_vector(recipe)),
        "description": cosine(features.description_vector(seed), features.description_vector(recipe)),
        "nutrition": 1 - distance / MAX_NUTRITION_DISTANCE,
    }


def similarity_reasons(seed: Recipe, recipe: Recipe, breakdown: Breakdown) -> list[str]:
    seed_ingredients = set(seed.non_staple_ingredients)
    shared = [name for name in recipe.non_staple_ingredients if name in seed_ingredients]
    reasons: list[str] = []
    if shared:
        reasons.append(f"Shares {count_of(len(shared), 'ingredient')} with {seed.name}: {listed(shared)}")
    if breakdown.get("nutrition", 0) >= SIMILAR_NUTRITION_THRESHOLD:
        reasons.append("Similar nutrition per 100 g")
    return reasons or ["Similar description"]


def similarity_model(engine: Engine, seed: Recipe) -> Model:
    def score(recipe: Recipe) -> Scored:
        parts = similarity_parts(engine, seed, recipe)
        total = (
            INGREDIENT_SIMILARITY_WEIGHT * parts["ingredients"]
            + DESCRIPTION_SIMILARITY_WEIGHT * parts["description"]
            + NUTRITION_SIMILARITY_WEIGHT * parts["nutrition"]
        )
        return Scored(total=total, parts=parts)

    def reasons(recipe: Recipe, breakdown: Breakdown) -> list[str]:
        return similarity_reasons(seed, recipe, breakdown)

    return Model(score=score, reasons=reasons)


def similar_model(engine: Engine, algorithm_id: str, seed: Recipe) -> Model:
    match algorithm_id:
        case "hybrid":
            return with_rating(engine.catalog, similarity_model(engine, seed), DEFAULT_RATING_WEIGHT)
        case "random":
            return random_model(f"similar:{seed.id}")
        case "top_rated":
            return TOP_RATED_MODEL
        case _:
            return similarity_model(engine, seed)


def nearer_is_better(value: float, target: float) -> float:
    tolerance = max(target, 1)
    return min(max(1 - abs(value - target) / tolerance, 0), 1)


def less_is_better(value: float | None, reference: float) -> float:
    if value is None:
        return UNKNOWN_DURATION_UTILITY
    return min(max(1 - value / reference, 0), 1)


def active_targets(targets: Mapping[str, float | None]) -> list[tuple[NutrientName, float]]:
    active: list[tuple[NutrientName, float]] = []
    for name in TARGET_NUTRIENTS:
        target = targets.get(name)
        if target is not None:
            active.append((name, target))
    return active


def utility_parts(query: UtilityQuery, recipe: Recipe) -> Breakdown:
    portion = per_portion(recipe.per_hundred_grams, query.constraints.portion_grams)
    parts: Breakdown = {}
    for nutrient, target in active_targets(query.targets):
        parts[nutrient] = nearer_is_better(portion.value(nutrient), target)
    reference = query.constraints.max_duration_minutes
    if reference is None:
        reference = DURATION_REFERENCE_MINUTES
    parts["duration"] = less_is_better(recipe.duration_minutes, reference)
    return parts


def weighted_total(parts: Breakdown, weights: Mapping[str, float]) -> float:
    total_weight = 0
    for name in parts:
        total_weight += weights[name]
    if total_weight <= 0:
        return 0
    weighted = 0
    for name, value in parts.items():
        weighted += weights[name] * value
    return weighted / total_weight


def limit_reason(constraints: Constraints) -> list[str]:
    limit_count = count_limits(constraints)
    if limit_count == 1:
        return ["Meets your limit"]
    if limit_count > 1:
        return [f"Meets all {limit_count} of your limits"]
    return []


def target_reasons(query: UtilityQuery, recipe: Recipe) -> list[str]:
    portion = per_portion(recipe.per_hundred_grams, query.constraints.portion_grams)
    return [
        f"{format_quantity(portion.value(nutrient))} {NUTRIENT_UNITS[nutrient]} per portion "
        f"(target {format_quantity(target)})"
        for nutrient, target in active_targets(query.targets)
    ]


def duration_reason(query: UtilityQuery, recipe: Recipe) -> str:
    if recipe.duration_minutes is None:
        return "Cooking time not given"
    limit = query.constraints.max_duration_minutes
    suffix = "" if limit is None else f" (limit {format_quantity(limit)})"
    return f"Ready in {format_quantity(recipe.duration_minutes)} min{suffix}"


def knowledge_reasons(query: UtilityQuery, recipe: Recipe) -> list[str]:
    reasons = [*limit_reason(query.constraints), *target_reasons(query, recipe), duration_reason(query, recipe)]
    return reasons[:MAX_KNOWLEDGE_REASONS]


def knowledge_model(query: UtilityQuery) -> Model:
    def score(recipe: Recipe) -> Scored:
        parts = utility_parts(query, recipe)
        return Scored(total=weighted_total(parts, query.weights), parts=parts)

    def reasons(recipe: Recipe, breakdown: Breakdown) -> list[str]:
        return knowledge_reasons(query, recipe)

    return Model(score=score, reasons=reasons)


def constraint_model(algorithm_id: str, query: UtilityQuery) -> Model:
    match algorithm_id:
        case "random":
            return random_model(f"constraints:{json_stringify(query.as_dict())}")
        case "top_rated":
            return TOP_RATED_MODEL
        case _:
            return knowledge_model(query)
