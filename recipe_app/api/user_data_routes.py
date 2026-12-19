from typing import Any

from flask import Blueprint, request

from recipe_app.user_data.errors import validated
from recipe_app.user_data.http import UserDataContext, user_data_route
from recipe_app.user_data.params import preference_schema_for, recipe_id_from, search_limit_from
from recipe_app.user_data.schemas import RATING_BODY

blueprint = Blueprint("user_data_routes", __name__, url_prefix="/api")


@blueprint.get("/me/searches")
@user_data_route
def list_searches(context: UserDataContext) -> Any:
    return context.store.list_searches(context.role, search_limit_from(request.args))


@blueprint.post("/me/searches")
@user_data_route
def save_search(context: UserDataContext) -> Any:
    return {"id": context.store.save_search(context.role, context.body)}


@blueprint.delete("/me/searches/<search_id>")
@user_data_route
def delete_search(context: UserDataContext, search_id: str) -> None:
    context.store.delete_search(context.role, search_id)


@blueprint.post("/me/searches/<search_id>/opened")
@user_data_route
def record_opened(context: UserDataContext, search_id: str) -> None:
    context.store.record_opened(context.role, search_id, context.body)


@blueprint.get("/me/plans")
@user_data_route
def list_plans(context: UserDataContext) -> Any:
    return context.store.list_plans(context.role)


@blueprint.post("/me/plans")
@user_data_route
def save_plan(context: UserDataContext) -> Any:
    return {"id": context.store.save_plan(context.role, context.body)}


@blueprint.get("/me/plans/<plan_id>")
@user_data_route
def get_plan(context: UserDataContext, plan_id: str) -> Any:
    return context.store.get_plan(context.role, plan_id)


@blueprint.patch("/me/plans/<plan_id>")
@user_data_route
def update_plan(context: UserDataContext, plan_id: str) -> None:
    context.store.update_plan(context.role, plan_id, context.body)


@blueprint.delete("/me/plans/<plan_id>")
@user_data_route
def delete_plan(context: UserDataContext, plan_id: str) -> None:
    context.store.delete_plan(context.role, plan_id)


@blueprint.post("/me/plans/<plan_id>/duplicate")
@user_data_route
def duplicate_plan(context: UserDataContext, plan_id: str) -> Any:
    return context.store.duplicate_plan_to_next_week(context.role, plan_id)


@blueprint.get("/me/ratings")
@user_data_route
def list_ratings(context: UserDataContext) -> Any:
    return {"ratings": context.store.list_ratings(context.role)}


@blueprint.put("/me/ratings/<recipe_id>")
@user_data_route
def rate_recipe(context: UserDataContext, recipe_id: str) -> Any:
    checked_id = recipe_id_from(recipe_id)
    rating = validated(RATING_BODY, context.body)
    return context.store.rate_recipe(context.role, {"recipeId": checked_id, **rating.as_json_value()})


@blueprint.delete("/me/ratings/<recipe_id>")
@user_data_route
def remove_rating(context: UserDataContext, recipe_id: str) -> None:
    context.store.remove_rating(context.role, recipe_id_from(recipe_id))


@blueprint.get("/me/preferences/<key>")
@user_data_route
def get_preference(context: UserDataContext, key: str) -> Any:
    preference_schema_for(key)
    return {"value": context.store.get_preference(context.role, key)}


@blueprint.put("/me/preferences/<key>")
@user_data_route
def save_preference(context: UserDataContext, key: str) -> None:
    value = validated(preference_schema_for(key), context.body)
    context.store.save_preference(context.role, key, value.as_json_value())


@blueprint.get("/me/export")
@user_data_route
def export_data(context: UserDataContext) -> Any:
    return context.store.export_data(context.role)


@blueprint.delete("/me/data")
@user_data_route
def clear_data(context: UserDataContext) -> None:
    context.store.clear_data(context.role)


@blueprint.get("/me/interactions")
@user_data_route
def list_interactions(context: UserDataContext) -> Any:
    return context.store.list_interactions(context.role)
