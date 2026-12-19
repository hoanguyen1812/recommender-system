import json
import math
import re
from typing import Any

from flask import Blueprint, Response, jsonify, request
from pydantic import BaseModel

from recipe_app.engine import catalog_queries, fridge, planners, recommendations
from recipe_app.engine.js_compat import js_string
from recipe_app.engine.repository import DatasetRepository
from recipe_app.engine.requests import (
    AlgorithmParams,
    ConstraintSearchRequest,
    FridgeRequest,
    GroupPlanRequest,
    IngredientParams,
    IngredientResolveRequest,
    PantryRequest,
    PortionParams,
    RecipeListParams,
    SimilarParams,
    WeeklyPlanRequest,
)
from recipe_app.engine.startup import dataset_repository
from recipe_app.engine.state import Engine, current_engine
from recipe_app.errors import ApiError
from recipe_app.validation import parse_query, validate

blueprint = Blueprint("preview_routes", __name__, url_prefix="/api")

RECIPE_ID_PATTERN = re.compile("[0-9]+")
ARRAY_QUERY_KEYS = ("exclude",)


class RecipeIdentifier:
    def __init__(self, text: str):
        if not RECIPE_ID_PATTERN.fullmatch(text):
            raise ApiError(404, "not_found", f"Recipe {text} does not exist")
        number = float(text)
        self.label = js_string(number)
        self.value = int(number) if math.isfinite(number) else -1


def reject_json_constant(name: str) -> Any:
    raise ValueError(f"{name} is not valid JSON")


def json_body() -> Any:
    try:
        return json.loads(request.get_data(as_text=True), parse_constant=reject_json_constant)
    except ValueError as error:
        raise ApiError(400, "invalid_json", "The request body must be valid JSON.") from error


def body_as[ModelT: BaseModel](model: type[ModelT]) -> ModelT:
    return validate(model, json_body())


def engine() -> Engine:
    return current_engine()


def repository() -> DatasetRepository:
    return dataset_repository(engine().recipe_scope)


def answer(payload: object) -> Response:
    return jsonify(payload)


@blueprint.get("/health")
def health() -> Response:
    return answer(catalog_queries.health_check(engine()))


@blueprint.get("/stats")
def stats() -> Response:
    return answer(catalog_queries.catalog_stats(engine()))


@blueprint.get("/algorithms")
def algorithms() -> Response:
    params = parse_query(AlgorithmParams)
    return answer(catalog_queries.list_algorithms(params.use_case))


@blueprint.get("/ingredients")
def ingredients() -> Response:
    params = parse_query(IngredientParams)
    return answer(catalog_queries.suggest_ingredients(engine(), params))


@blueprint.post("/ingredients/resolve")
def resolve_ingredients() -> Response:
    body = body_as(IngredientResolveRequest)
    return answer(fridge.resolve_ingredient_terms(engine(), body.terms))


@blueprint.get("/recipes")
def recipes() -> Response:
    params = parse_query(RecipeListParams)
    return answer(catalog_queries.list_recipes(engine(), repository(), params))


@blueprint.get("/recipes/<recipe_id>")
def recipe(recipe_id: str) -> Response:
    identifier = RecipeIdentifier(recipe_id)
    params = parse_query(PortionParams)
    return answer(catalog_queries.get_recipe(repository(), identifier.value, identifier.label, params.portion_grams))


@blueprint.get("/recipes/<recipe_id>/similar")
def similar(recipe_id: str) -> Response:
    identifier = RecipeIdentifier(recipe_id)
    params = parse_query(SimilarParams, array_keys=ARRAY_QUERY_KEYS)
    return answer(recommendations.similar_recipes(engine(), identifier.value, identifier.label, params))


@blueprint.post("/recommendations/pantry")
def pantry() -> Response:
    body = body_as(PantryRequest)
    return answer(recommendations.pantry_recommendations(engine(), body))


@blueprint.post("/recommendations/constraints")
def constraints() -> Response:
    body = body_as(ConstraintSearchRequest)
    return answer(recommendations.constraint_search(engine(), body))


@blueprint.post("/fridge/recommendations")
def fridge_recommendations() -> Response:
    body = body_as(FridgeRequest)
    return answer(fridge.fridge_recommendations(engine(), body))


@blueprint.post("/plans/weekly")
def weekly_plan() -> Response:
    body = body_as(WeeklyPlanRequest)
    return answer(planners.weekly_plan(engine(), body))


@blueprint.post("/plans/group")
def group_plan() -> Response:
    body = body_as(GroupPlanRequest)
    return answer(planners.group_plan(engine(), body))
