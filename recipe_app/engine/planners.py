import math
from collections.abc import Callable
from dataclasses import dataclass, field

from recipe_app.engine.catalog import NUTRIENT_NAMES, Catalog, Recipe, per_portion, recipe_summary
from recipe_app.engine.constraints import (
    Constraints,
    ConstraintsInput,
    allow_every_recipe,
    applied_constraints,
    candidate_recipes,
    resolve_constraints,
)
from recipe_app.engine.js_compat import js_string, js_sum, js_trim, locale_sort_key, utf16_sort_key
from recipe_app.engine.models import (
    DEFAULT_RATING_WEIGHT,
    UtilityQuery,
    knowledge_model,
    knowledge_reasons,
    resolve_ingredients,
    similarity_model,
    unprocessable,
)
from recipe_app.engine.relaxation import find_relaxations
from recipe_app.engine.requests import GroupMember, GroupPlanRequest, WeeklyPlanRequest
from recipe_app.engine.state import Engine
from recipe_app.engine.text import count_of, format_percent, listed, unique_in_order

NEAR_DUPLICATE_JACCARD = 0.8
MAX_UTILITY_REASONS = 2
WEEKLY_SHORTLIST_SIZE = 300
GROUP_SHORTLIST_SIZE = 200
DEFAULT_WEIGHTS = {"kcal": 1, "protein": 1, "carbohydrates": 1, "fat": 1, "duration": 1}

PreferenceScore = Callable[[Recipe], float]


@dataclass(frozen=True, eq=False)
class Candidate:
    recipe: Recipe
    name: str
    ingredients: dict[str, None]
    base: float


@dataclass(frozen=True, eq=False)
class Selection:
    candidate: Candidate
    score: float


@dataclass(frozen=True)
class MemberPreference:
    name: str
    preference: PreferenceScore


def jaccard(first: dict[str, None], second: dict[str, None]) -> float:
    union_size = len(first.keys() | second.keys())
    if union_size == 0:
        return 0
    shared = sum(1 for name in first if name in second)
    return shared / union_size


@dataclass
class DiversityGuard:
    chosen: list[Candidate] = field(default_factory=list)

    def accepts(self, candidate: Candidate) -> bool:
        return all(
            candidate.name != other.name and jaccard(candidate.ingredients, other.ingredients) < NEAR_DUPLICATE_JACCARD
            for other in self.chosen
        )

    def add(self, candidate: Candidate) -> None:
        self.chosen.append(candidate)


def shortlist(recipes: list[Recipe], score_of: Callable[[Recipe], float], size: int) -> list[Candidate]:
    candidates = [
        Candidate(
            recipe=recipe,
            name=js_trim(recipe.name).lower(),
            ingredients=dict.fromkeys(recipe.non_staple_ingredients),
            base=score_of(recipe),
        )
        for recipe in recipes
    ]
    candidates.sort(key=lambda candidate: (-candidate.base, candidate.recipe.id))
    return candidates[:size]


def blend_with_rating(catalog: Catalog, value: float, recipe: Recipe, rating_weight: float) -> float:
    return (1 - rating_weight) * value + rating_weight * catalog.rating_quality(recipe)


def build_shopping_list(recipes: list[Recipe]) -> list[dict[str, object]]:
    usage: dict[str, list[int]] = {}
    for recipe in recipes:
        for ingredient in recipe.non_staple_ingredients:
            usage.setdefault(ingredient, []).append(recipe.id)
    items = [{"ingredient": ingredient, "recipeIds": recipe_ids} for ingredient, recipe_ids in usage.items()]
    return sorted(items, key=lambda item: (-len(item["recipeIds"]), locale_sort_key(item["ingredient"])))


def shared_ingredient_ratio(recipes: list[Recipe]) -> float:
    mentions = [name for recipe in recipes for name in recipe.non_staple_ingredients]
    if not mentions:
        return 0
    return 1 - len(set(mentions)) / len(mentions)


def average_per_portion(recipes: list[Recipe], portion_grams: float) -> dict[str, float] | None:
    if not recipes:
        return None
    portions = [per_portion(recipe.per_hundred_grams, portion_grams) for recipe in recipes]
    return {
        nutrient: js_sum(portion.value(nutrient) for portion in portions) / len(portions) for nutrient in NUTRIENT_NAMES
    }


def overlap_share(candidate: Candidate, covered: set[str]) -> float:
    if not candidate.ingredients:
        return 0
    return sum(1 for name in candidate.ingredients if name in covered) / len(candidate.ingredients)


def best_selection(
    remaining: list[Candidate], guard: DiversityGuard, covered: set[str], overlap_weight: float
) -> Selection | None:
    best: Selection | None = None
    for candidate in remaining:
        if not guard.accepts(candidate):
            continue
        score = candidate.base + overlap_weight * overlap_share(candidate, covered)
        if best is None or score > best.score:
            best = Selection(candidate, score)
    return best


def select_meals(candidates: list[Candidate], meals: int, overlap_weight: float) -> list[Selection]:
    guard = DiversityGuard()
    covered: set[str] = set()
    selected: list[Selection] = []
    remaining = list(candidates)
    while len(selected) < meals:
        best = best_selection(remaining, guard, covered, overlap_weight)
        if best is None:
            break
        selected.append(best)
        guard.add(best.candidate)
        covered.update(best.candidate.ingredients)
        remaining.remove(best.candidate)
    return selected


def describe_meal(selection: Selection, selected: list[Selection], query: UtilityQuery) -> dict[str, object]:
    others = {name for other in selected if other is not selection for name in other.candidate.ingredients}
    shared = sorted((name for name in selection.candidate.ingredients if name in others), key=utf16_sort_key)
    reasons = knowledge_reasons(query, selection.candidate.recipe)[:MAX_UTILITY_REASONS]
    if shared:
        reasons.append(f"Shares {count_of(len(shared), 'ingredient')} with other meals: {listed(shared)}")
    recipe = selection.candidate.recipe
    return {
        "recipe": recipe_summary(recipe, query.constraints.portion_grams),
        "score": selection.score,
        "utility": knowledge_model(query).score(recipe).total,
        "sharedIngredients": shared,
        "reasons": reasons,
    }


def weekly_plan(engine: Engine, request: WeeklyPlanRequest) -> dict[str, object]:
    catalog = engine.catalog
    constraints = resolve_constraints(request.constraints_input())
    query = UtilityQuery(constraints=constraints, targets=request.targets_given(), weights=request.weights_dict())
    utility = knowledge_model(query)
    rating_weight = DEFAULT_RATING_WEIGHT if request.rating_weight is None else request.rating_weight
    candidates = candidate_recipes(catalog, constraints, allow_every_recipe)

    def score_of(recipe: Recipe) -> float:
        return blend_with_rating(catalog, utility.score(recipe).total, recipe, rating_weight)

    selected = select_meals(
        shortlist(candidates, score_of, WEEKLY_SHORTLIST_SIZE), request.meals, request.overlap_weight
    )
    recipes = [selection.candidate.recipe for selection in selected]
    relaxations = []
    if len(selected) < request.meals:
        relaxations = find_relaxations(catalog, constraints, allow_every_recipe, request.meals)
    return {
        "meals": [describe_meal(selection, selected, query) for selection in selected],
        "shoppingList": build_shopping_list(recipes),
        "sharedIngredientRatio": shared_ingredient_ratio(recipes),
        "feasibleCount": len(candidates),
        "averagePerPortion": average_per_portion(recipes, constraints.portion_grams),
        "applied": applied_constraints(constraints),
        "relaxations": [relaxation.as_dict() for relaxation in relaxations],
    }


def combined_exclusions(request: GroupPlanRequest) -> list[str]:
    shared = []
    if request.constraints is not None and request.constraints.excluded_ingredients is not None:
        shared = request.constraints.excluded_ingredients
    personal = [term for member in request.members for term in member.excluded_ingredients]
    cleaned = (js_trim(term).lower() for term in [*shared, *personal])
    return unique_in_order(term for term in cleaned if term)


def liked_recipe_score(engine: Engine, recipe_id: int) -> PreferenceScore:
    liked = engine.catalog.find(recipe_id)
    if liked is None:
        raise unprocessable("unknown_recipe", f"Recipe {js_string(recipe_id)} is not in the catalog")
    model = similarity_model(engine, liked)

    def score(recipe: Recipe) -> float:
        return model.score(recipe).total

    return score


def liked_ingredient_score(engine: Engine, term: str) -> PreferenceScore:
    resolved = set(resolve_ingredients(engine.catalog, [term]))

    def score(recipe: Recipe) -> float:
        if any(name in resolved for name in recipe.non_staple_ingredients):
            return 1
        return 0

    return score


def member_preference(engine: Engine, member: GroupMember) -> PreferenceScore | None:
    signals: list[PreferenceScore] = []
    if member.liked_recipe_id is not None:
        signals.append(liked_recipe_score(engine, member.liked_recipe_id))
    if member.liked_ingredient:
        signals.append(liked_ingredient_score(engine, member.liked_ingredient))
    if not signals:
        return None

    def preference(recipe: Recipe) -> float:
        return js_sum(signal(recipe) for signal in signals) / len(signals)

    return preference


def choose_dishes(candidates: list[Candidate], dishes: int) -> list[Candidate]:
    guard = DiversityGuard()
    chosen: list[Candidate] = []
    for candidate in candidates:
        if len(chosen) == dishes:
            break
        if guard.accepts(candidate):
            guard.add(candidate)
            chosen.append(candidate)
    return chosen


def aggregate(scores: list[float], aggregation: str) -> float:
    if aggregation == "least_misery":
        return min(scores)
    return js_sum(scores) / len(scores)


def dish_reasons(
    exclusion_count: int, member_scores: dict[str, float], servings: int, group_size: int, scale: int
) -> list[str]:
    reasons: list[str] = []
    if exclusion_count > 0:
        reasons.append(f"Free of everyone's exclusions ({exclusion_count})")
    if member_scores:
        reasons.append(f"Fits every member: lowest match {format_percent(min(member_scores.values()))}")
    if scale == 1:
        reasons.append(f"Serves {js_string(servings)}, enough for {js_string(group_size)}")
    else:
        reasons.append(f"Serves {js_string(servings)}: make it x{js_string(scale)} for {js_string(group_size)}")
    return reasons


def member_preferences(engine: Engine, request: GroupPlanRequest) -> list[MemberPreference]:
    preferences: list[MemberPreference] = []
    for member in request.members:
        preference = member_preference(engine, member)
        if preference is not None:
            preferences.append(MemberPreference(member.name, preference))
    return preferences


def group_constraints_input(request: GroupPlanRequest, exclusions: list[str]) -> ConstraintsInput:
    if request.constraints is None:
        return ConstraintsInput(excluded_ingredients=exclusions)
    return request.constraints.to_input(exclusions)


def describe_dish(
    candidate: Candidate,
    preferences: list[MemberPreference],
    request: GroupPlanRequest,
    exclusion_count: int,
    constraints: Constraints,
) -> dict[str, object]:
    recipe = candidate.recipe
    scale = max(1, math.ceil(request.group_size / recipe.servings))
    member_scores = {member.name: member.preference(recipe) for member in preferences}
    return {
        "recipe": recipe_summary(recipe, constraints.portion_grams),
        "score": candidate.base,
        "memberScores": member_scores,
        "servingsScale": scale,
        "reasons": dish_reasons(exclusion_count, member_scores, recipe.servings, request.group_size, scale),
    }


def group_plan(engine: Engine, request: GroupPlanRequest) -> dict[str, object]:
    catalog = engine.catalog
    exclusions = combined_exclusions(request)
    constraints = resolve_constraints(group_constraints_input(request, exclusions))
    preferences = member_preferences(engine, request)
    fallback = knowledge_model(UtilityQuery(constraints=constraints, targets={}, weights=DEFAULT_WEIGHTS))

    def preference_of(recipe: Recipe) -> float:
        if not preferences:
            return fallback.score(recipe).total
        return aggregate([member.preference(recipe) for member in preferences], request.aggregation)

    rating_weight = DEFAULT_RATING_WEIGHT if request.rating_weight is None else request.rating_weight
    candidates = candidate_recipes(catalog, constraints, allow_every_recipe)

    def score_of(recipe: Recipe) -> float:
        return blend_with_rating(catalog, preference_of(recipe), recipe, rating_weight)

    chosen = choose_dishes(shortlist(candidates, score_of, GROUP_SHORTLIST_SIZE), request.dishes)
    relaxations = []
    if len(chosen) < request.dishes:
        relaxations = find_relaxations(catalog, constraints, allow_every_recipe, request.dishes)
    return {
        "dishes": [
            describe_dish(candidate, preferences, request, len(exclusions), constraints) for candidate in chosen
        ],
        "combinedExclusions": exclusions,
        "shoppingList": build_shopping_list([candidate.recipe for candidate in chosen]),
        "feasibleCount": len(candidates),
        "applied": applied_constraints(constraints),
        "relaxations": [relaxation.as_dict() for relaxation in relaxations],
    }
