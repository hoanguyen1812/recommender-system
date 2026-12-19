import logging

from flask import Flask, Response, jsonify, request
from werkzeug.exceptions import HTTPException

logger = logging.getLogger(__name__)

API_PREFIX = "/api/"


class ApiError(Exception):
    def __init__(self, status: int, code: str, message: str, details: list[dict[str, str]] | None = None):
        super().__init__(message)
        self.status = status
        self.code = code
        self.message = message
        self.details = details


def error_response(status: int, code: str, message: str, details: list[dict[str, str]] | None = None) -> Response:
    error: dict[str, object] = {"code": code, "message": message}
    if details is not None:
        error["details"] = details
    response = jsonify({"error": error})
    response.status_code = status
    return response


def is_api_request() -> bool:
    return request.path.startswith(API_PREFIX)


def handle_api_error(error: ApiError) -> Response:
    return error_response(error.status, error.code, error.message, error.details)


def handle_http_error(error: HTTPException) -> Response | HTTPException:
    if not is_api_request():
        return error
    code = "not_found" if error.code == 404 else "http_error"
    return error_response(error.code or 500, code, error.description or "Request failed.")


def handle_unexpected_error(error: Exception) -> Response:
    logger.exception("Unhandled error while answering %s %s", request.method, request.path)
    return error_response(500, "internal_error", "Something went wrong while answering the request.")


def register_error_handlers(app: Flask) -> None:
    app.register_error_handler(ApiError, handle_api_error)
    app.register_error_handler(HTTPException, handle_http_error)
    app.register_error_handler(Exception, handle_unexpected_error)
