from typing import Any

from pydantic import TypeAdapter, ValidationError

from recipe_app.errors import ApiError

ERROR_STATUS = {
    "not_found": 404,
    "plan_exists": 409,
    "validation_error": 422,
    "storage_unavailable": 503,
}


class UserDataError(ApiError):
    def __init__(self, code: str, message: str):
        super().__init__(ERROR_STATUS[code], code, message)


def issue_text(issue: dict[str, Any]) -> str:
    path = ".".join(str(part) for part in issue["loc"])
    if path == "":
        return issue["msg"]
    return f"{path}: {issue['msg']}"


def validation_message(error: ValidationError) -> str:
    return "; ".join(issue_text(issue) for issue in error.errors())


def validated[T](adapter: TypeAdapter[T], value: Any) -> T:
    try:
        return adapter.validate_python(value)
    except ValidationError as error:
        raise UserDataError("validation_error", validation_message(error)) from error


def not_found(what: str) -> UserDataError:
    return UserDataError("not_found", f"{what} was not found.")


def plan_exists() -> UserDataError:
    return UserDataError("plan_exists", "You already have a plan with that name for that week.")
