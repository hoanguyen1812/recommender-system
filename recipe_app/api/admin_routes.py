from typing import Any

from flask import Blueprint

from recipe_app.database import app_connection
from recipe_app.user_data.admin import InteractionQuery, NoQuery, RecipeFeatureQuery
from recipe_app.user_data.http import AdminContext, admin_route
from recipe_app.user_data.knowledge_base import read_knowledge_base
from recipe_app.user_data.schemas import SAVING_ROLES

blueprint = Blueprint("admin_routes", __name__, url_prefix="/api")


@blueprint.get("/admin/overview")
@admin_route(NoQuery)
def overview(context: AdminContext, _query: NoQuery) -> Any:
    return context.repository.overview()


@blueprint.get("/admin/interactions")
@admin_route(InteractionQuery)
def interactions(context: AdminContext, query: InteractionQuery) -> Any:
    return context.repository.interactions(query)


@blueprint.get("/admin/preferences")
@admin_route(NoQuery)
def preferences(context: AdminContext, _query: NoQuery) -> Any:
    return context.repository.preferences()


@blueprint.get("/admin/saved-data")
@admin_route(NoQuery)
def saved_data(context: AdminContext, _query: NoQuery) -> Any:
    return [saved_data_of(context, user_id) for user_id in SAVING_ROLES]


def saved_data_of(context: AdminContext, user_id: str) -> dict[str, Any]:
    exported = context.user_data.export_data(user_id)
    return {
        "userId": user_id,
        "searches": exported["searches"],
        "plans": exported["plans"],
        "ratings": exported["ratings"],
    }


@blueprint.get("/admin/recipes")
@admin_route(RecipeFeatureQuery)
def recipes(context: AdminContext, query: RecipeFeatureQuery) -> Any:
    return context.repository.recipe_features(query)


@blueprint.get("/admin/knowledge-base")
@admin_route(NoQuery)
def knowledge_base(_context: AdminContext, _query: NoQuery) -> Any:
    return read_knowledge_base(app_connection())
