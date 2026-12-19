from dataclasses import dataclass, field

from recipe_app.engine.catalog import recipe_summary
from recipe_app.engine.constraints import (
    Constraints,
    ConstraintsInput,
    NumericRange,
    allow_all_except,
    allow_every_recipe,
    applied_constraints,
    candidate_recipes,
    resolve_constraints,
)
from recipe_app.engine.models import (
    Ranked,
    UtilityQuery,
    constraint_model,
    pantry_model,
    rank_top_k,
    require_algorithm,
    resolve_ingredients,
    similar_model,
    unprocessable,
)
from recipe_app.engine.relaxation import find_relaxations
from recipe_app.engine.requests import ConstraintSearchRequest, PantryRequest, SimilarParams
from recipe_app.engine.state import Engine
from recipe_app.engine.text import is_staple
from recipe_app.errors import ApiError


@dataclass
class PantryTerms:
    resolved: list[str] = field(default_factory=list)
    unknown: list[str] = field(default_factory=list)
    ignored_staples: list[str] = field(default_factory=list)


def split_pantry_terms(engine: Engine, terms: list[str]) -> PantryTerms:
    split = PantryTerms()
    for term in terms:
        lowered = term.lower()
        if is_staple(lowered):
            split.ignored_staples.append(lowered)
            continue
        matches = resolve_ingredients(engine.catalog, [lowered])
        if not matches:
            split.unknown.append(lowered)
        for name in matches:
            if name not in split.resolved:
                split.resolved.append(name)
    return split


def no_ingredients_message(terms: PantryTerms) -> str:
    if terms.unknown:
        return f"None of these ingredients are in the catalog: {', '.join(terms.unknown)}"
    return "Add at least one ingredient other than salt, pepper or water"


def recommendation_item(ranked: Ranked, constraints: Constraints) -> dict[str, object]:
    return {
        "recipe": recipe_summary(ranked.recipe, constraints.portion_grams),
        "score": ranked.score,
        "reasons": ranked.reasons,
        "breakdown": ranked.breakdown,
    }


def pantry_recommendations(engine: Engine, request: PantryRequest) -> dict[str, object]:
    require_algorithm(request.algorithm, "pantry")
    terms = split_pantry_terms(engine, request.ingredients)
    if not terms.resolved:
        raise unprocessable("unknown_ingredients", no_ingredients_message(terms))
    constraints = resolve_constraints(request.constraints_input())
    candidates = candidate_recipes(engine.catalog, constraints, allow_every_recipe)
    ranked = rank_top_k(candidates, pantry_model(engine, request.algorithm, terms.resolved), request.k)
    pantry = set(terms.resolved)
    items = []
    for entry in ranked:
        needed = entry.recipe.non_staple_ingredients
        items.append(
            {
                **recommendation_item(entry, constraints),
                "matchedIngredients": [name for name in needed if name in pantry],
                "missingIngredients": [name for name in needed if name not in pantry],
            }
        )
    return {
        "algorithm": request.algorithm,
        "resolvedIngredients": terms.resolved,
        "unknownIngredients": terms.unknown,
        "ignoredStaples": terms.ignored_staples,
        "applied": applied_constraints(constraints),
        "items": items,
    }


def recipe_not_found(recipe_id: str) -> ApiError:
    return ApiError(404, "not_found", f"Recipe {recipe_id} does not exist")


def similar_constraints(params: SimilarParams) -> Constraints:
    return resolve_constraints(
        ConstraintsInput(
            portion_grams=params.portion_grams,
            max_duration_minutes=params.max_duration_minutes,
            kcal=NumericRange(maximum=params.max_kcal),
            protein=NumericRange(minimum=params.min_protein),
            excluded_ingredients=params.exclude,
        )
    )


def similar_recipes(engine: Engine, recipe_id: int, recipe_label: str, params: SimilarParams) -> dict[str, object]:
    seed = engine.catalog.find(recipe_id)
    if seed is None:
        raise recipe_not_found(recipe_label)
    require_algorithm(params.algorithm, "similar")
    constraints = similar_constraints(params)
    candidates = candidate_recipes(engine.catalog, constraints, allow_all_except(seed.id))
    ranked = rank_top_k(candidates, similar_model(engine, params.algorithm, seed), params.k)
    seed_ingredients = set(seed.non_staple_ingredients)
    items = [
        {
            **recommendation_item(entry, constraints),
            "sharedIngredients": [name for name in entry.recipe.non_staple_ingredients if name in seed_ingredients],
        }
        for entry in ranked
    ]
    return {
        "algorithm": params.algorithm,
        "seed": recipe_summary(seed, constraints.portion_grams),
        "applied": applied_constraints(constraints),
        "items": items,
    }


def constraint_search(engine: Engine, request: ConstraintSearchRequest) -> dict[str, object]:
    require_algorithm(request.algorithm, "constraints")
    constraints = resolve_constraints(request.constraints_input())
    query = UtilityQuery(constraints=constraints, targets=request.targets_given(), weights=request.weights_dict())
    candidates = candidate_recipes(engine.catalog, constraints, allow_every_recipe)
    ranked = rank_top_k(candidates, constraint_model(request.algorithm, query), request.k)
    relaxations = []
    if len(ranked) < request.k:
        relaxations = find_relaxations(engine.catalog, constraints, allow_every_recipe, request.k)
    return {
        "algorithm": request.algorithm,
        "feasibleCount": len(candidates),
        "applied": applied_constraints(constraints),
        "items": [recommendation_item(entry, constraints) for entry in ranked],
        "relaxations": [relaxation.as_dict() for relaxation in relaxations],
    }
