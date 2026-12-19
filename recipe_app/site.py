import mimetypes
import threading
from dataclasses import dataclass
from pathlib import Path

from flask import Blueprint, Response, abort, current_app, request

BASE_PATH_PLACEHOLDER = b"/__recsys_base__"
TEXT_SUFFIXES = frozenset({".html", ".js", ".css", ".txt", ".json", ".webmanifest"})
SEGMENT_PREFIX = "__next."
SEGMENT_SUFFIX = ".txt"
INDEX_FILE = "index.html"
NOT_FOUND_FILE = "404.html"
IMMUTABLE_ASSET_PREFIX = "_next/static/"
ONE_YEAR_SECONDS = 365 * 24 * 60 * 60

MIME_TYPES = {
    ".txt": "text/x-component",
    ".js": "application/javascript",
    ".css": "text/css",
    ".html": "text/html",
    ".woff2": "font/woff2",
    ".json": "application/json",
}

blueprint = Blueprint("site", __name__)


@dataclass(frozen=True)
class SiteFile:
    path: Path
    body: bytes


class SiteFiles:
    def __init__(self, root: Path):
        self.root = root.resolve()
        self._cache: dict[tuple[Path, bytes], bytes] = {}
        self._lock = threading.Lock()

    def inside_root(self, candidate: Path) -> Path | None:
        resolved = candidate.resolve()
        if resolved.is_file() and self.root in resolved.parents:
            return resolved
        return None

    def segment_file_name(self, name: str) -> str | None:
        if not (name.startswith(SEGMENT_PREFIX) and name.endswith(SEGMENT_SUFFIX)):
            return None
        segments = name[len(SEGMENT_PREFIX) : -len(SEGMENT_SUFFIX)]
        return SEGMENT_PREFIX + segments.replace(".", "/") + SEGMENT_SUFFIX

    def find(self, url_path: str) -> Path | None:
        relative = url_path.strip("/") or INDEX_FILE
        candidates = [self.root / relative, self.root / f"{relative}.html", self.root / relative / INDEX_FILE]
        folder, _, name = relative.rpartition("/")
        segment_name = self.segment_file_name(name)
        if segment_name:
            candidates.append(self.root / folder / segment_name)
        for candidate in candidates:
            found = self.inside_root(candidate)
            if found:
                return found
        return None

    def read(self, file: Path, base_path: bytes) -> bytes:
        key = (file, base_path)
        with self._lock:
            cached = self._cache.get(key)
        if cached is not None:
            return cached
        body = file.read_bytes()
        if file.suffix in TEXT_SUFFIXES:
            body = body.replace(BASE_PATH_PLACEHOLDER, base_path)
        with self._lock:
            self._cache[key] = body
        return body


def site_files() -> SiteFiles:
    return current_app.extensions["site_files"]


def mime_type_for(file: Path) -> str:
    return MIME_TYPES.get(file.suffix) or mimetypes.guess_type(file.name)[0] or "application/octet-stream"


def file_response(file: Path, status: int = 200) -> Response:
    files = site_files()
    body = files.read(file, request.script_root.encode("utf-8"))
    response = Response(body, status=status, mimetype=mime_type_for(file))
    relative = file.relative_to(files.root).as_posix()
    if relative.startswith(IMMUTABLE_ASSET_PREFIX):
        response.headers["Cache-Control"] = f"public, max-age={ONE_YEAR_SECONDS}, immutable"
    else:
        response.headers["Cache-Control"] = "no-cache"
    return response


@blueprint.get("/", defaults={"path": ""})
@blueprint.get("/<path:path>")
def serve(path: str) -> Response:
    if path == "api" or path.startswith("api/"):
        abort(404)
    files = site_files()
    file = files.find(path)
    if file is not None:
        return file_response(file)
    not_found = files.find(NOT_FOUND_FILE)
    if not_found is not None:
        return file_response(not_found, status=404)
    abort(404)
