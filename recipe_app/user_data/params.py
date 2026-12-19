import re
from typing import Annotated, Any

from pydantic import BeforeValidator, Field, Strict, TypeAdapter
from werkzeug.datastructures import MultiDict

from recipe_app.user_data.admin import number_from_query
from recipe_app.user_data.errors import UserDataError, not_found, validated
from recipe_app.user_data.schemas import PREFERENCE_SCHEMAS, SEARCH_HISTORY_LIMIT

MAX_LISTED_SEARCHES = 1000
RECIPE_ID_PATTERN = re.compile(r"[0-9]{1,9}")

SEARCH_LIMIT = TypeAdapter(
    Annotated[int, BeforeValidator(number_from_query), Strict(), Field(ge=1, le=MAX_LISTED_SEARCHES)]
)


def search_limit_from(params: MultiDict[str, str]) -> int:
    limit = params.get("limit")
    if limit is None:
        return SEARCH_HISTORY_LIMIT
    return validated(SEARCH_LIMIT, limit)


def recipe_id_from(param: str) -> int:
    if not RECIPE_ID_PATTERN.fullmatch(param):
        raise UserDataError("validation_error", "the recipe id must be a whole number")
    return int(param)


def preference_schema_for(key: str) -> TypeAdapter[Any]:
    if key not in PREFERENCE_SCHEMAS:
        raise not_found(f'The preference "{key}"')
    return PREFERENCE_SCHEMAS[key]
