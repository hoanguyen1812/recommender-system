import json
from collections.abc import Iterable
from typing import Any

from flask import request
from pydantic import BaseModel, ValidationError

from recipe_app.errors import ApiError

INVALID_JSON = object()


def field_path(location: tuple[int | str, ...]) -> str:
    return ".".join(str(part) for part in location) or "body"


def validation_details(error: ValidationError) -> list[dict[str, str]]:
    return [{"field": field_path(issue["loc"]), "message": issue["msg"]} for issue in error.errors()]


def validation_error(error: ValidationError) -> ApiError:
    details = validation_details(error)
    summary = "; ".join(f"{detail['field']}: {detail['message']}" for detail in details)
    return ApiError(422, "validation_error", summary, details)


def validate[ModelT: BaseModel](model: type[ModelT], data: Any) -> ModelT:
    try:
        return model.model_validate(data)
    except ValidationError as error:
        raise validation_error(error) from error


def read_json_body() -> Any:
    text = request.get_data(as_text=True)
    if text == "":
        return None
    try:
        return json.loads(text)
    except ValueError:
        return INVALID_JSON


def require_json_body() -> Any:
    body = read_json_body()
    if body is INVALID_JSON or body is None:
        raise ApiError(400, "invalid_json", "The request body must be valid JSON.")
    return body


def parse_body[ModelT: BaseModel](model: type[ModelT]) -> ModelT:
    return validate(model, require_json_body())


def query_object(array_keys: Iterable[str] = ()) -> dict[str, str | list[str]]:
    repeated = set(array_keys)
    result: dict[str, str | list[str]] = {}
    for key in request.args.keys():
        result[key] = request.args.getlist(key) if key in repeated else request.args.get(key, "")
    return result


def parse_query[ModelT: BaseModel](model: type[ModelT], array_keys: Iterable[str] = ()) -> ModelT:
    return validate(model, query_object(array_keys))
