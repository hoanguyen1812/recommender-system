import logging
from collections.abc import Callable
from dataclasses import dataclass
from functools import wraps
from typing import Any

from flask import Response, current_app, jsonify, request
from pydantic import BaseModel, ValidationError

from recipe_app.database import app_connection, dataset_connection
from recipe_app.errors import ApiError, error_response
from recipe_app.user_data.admin import AdminRepository
from recipe_app.user_data.errors import validation_message
from recipe_app.user_data.js_compat import parse_json_text, with_js_numbers
from recipe_app.user_data.recipe_scope import current_recipe_scope, dataset_recipe_exists
from recipe_app.user_data.schemas import SAVING_ROLES
from recipe_app.user_data.store import StoreOptions, UserDataStore

logger = logging.getLogger(__name__)

ROLE_HEADER = "x-demo-role"
ADMIN_ROLE = "admin"
STORE_OPTIONS_KEY = "USER_DATA_STORE_OPTIONS"
METHODS_WITH_BODY = frozenset({"POST", "PUT", "PATCH"})
INVALID_JSON = object()
NO_BODY = None


@dataclass(frozen=True)
class UserDataContext:
    store: UserDataStore
    role: str
    body: Any


@dataclass(frozen=True)
class AdminContext:
    repository: AdminRepository
    user_data: UserDataStore


def server_store() -> UserDataStore:
    options: StoreOptions = current_app.config[STORE_OPTIONS_KEY]
    return UserDataStore(app_connection(), options, recipe_exists=dataset_recipe_exists)


def admin_context() -> AdminContext:
    repository = AdminRepository(
        app_connection(),
        dataset_connection(),
        current_app.config["DATASET_DATABASE_PATH"],
        current_recipe_scope(),
    )
    return AdminContext(repository=repository, user_data=server_store())


def request_body() -> Any:
    if request.method not in METHODS_WITH_BODY:
        return NO_BODY
    text = request.get_data(as_text=True).removeprefix("\ufeff")
    if text == "":
        return NO_BODY
    try:
        return parse_json_text(text)
    except ValueError:
        return INVALID_JSON


def json_response(result: Any) -> Response:
    response = jsonify(with_js_numbers(result))
    response.headers["Cache-Control"] = "no-store"
    return response


def no_content_response() -> Response:
    response = Response(status=204)
    response.headers.remove("Content-Type")
    return response


def handler_result_response(result: Any) -> Response:
    if result is None:
        return no_content_response()
    return json_response(result)


def user_data_route(handler: Callable[..., Any]) -> Callable[..., Response]:
    @wraps(handler)
    def respond(**params: str) -> Response:
        role = request.headers.get(ROLE_HEADER)
        if role not in SAVING_ROLES:
            return error_response(403, "guest_role", "Only the Admin and User roles save data. Switch role to save.")
        body = request_body()
        if body is INVALID_JSON:
            return error_response(400, "invalid_json", "The request body must be valid JSON.")
        try:
            result = handler(UserDataContext(store=server_store(), role=role, body=body), **params)
        except ApiError as error:
            return error_response(error.status, error.code, error.message)
        except Exception:
            logger.exception("Could not answer %s %s", request.method, request.path)
            return error_response(500, "internal_error", "Something went wrong while reading or saving your data.")
        return handler_result_response(result)

    return respond


def last_query_values() -> dict[str, str]:
    return {key: request.args.getlist(key)[-1] for key in request.args}


def parsed_admin_query[QueryT: BaseModel](query_model: type[QueryT]) -> QueryT:
    try:
        return query_model.model_validate(last_query_values())
    except ValidationError as error:
        raise ApiError(422, "validation_error", validation_message(error)) from error


def admin_route[QueryT: BaseModel](
    query_model: type[QueryT],
) -> Callable[[Callable[[AdminContext, QueryT], Any]], Callable[[], Response]]:
    def decorate(handler: Callable[[AdminContext, QueryT], Any]) -> Callable[[], Response]:
        @wraps(handler)
        def respond() -> Response:
            if request.headers.get(ROLE_HEADER) != ADMIN_ROLE:
                return error_response(
                    403, "admin_only", "Only the Admin role can view the stored data. Switch role to Admin."
                )
            try:
                query = parsed_admin_query(query_model)
                result = handler(admin_context(), query)
            except ApiError as error:
                return error_response(error.status, error.code, error.message)
            except Exception:
                logger.exception("Could not answer %s %s", request.method, request.path)
                return error_response(500, "internal_error", "Something went wrong while reading the stored data.")
            return json_response(result)

        return respond

    return decorate
