import gzip
import hashlib
import logging
import os
import shutil
from pathlib import Path

from recipe_app.settings import Settings

logger = logging.getLogger(__name__)

COPY_CHUNK_BYTES = 1024 * 1024


class DatasetFileError(RuntimeError):
    pass


def sha256_of(file: Path) -> str:
    digest = hashlib.sha256()
    with file.open("rb") as handle:
        for chunk in iter(lambda: handle.read(COPY_CHUNK_BYTES), b""):
            digest.update(chunk)
    return digest.hexdigest()


def remove_old_unpacked_copies(folder: Path, keep: Path) -> None:
    for old_copy in folder.glob("recipes-*.sqlite"):
        if old_copy != keep:
            old_copy.unlink(missing_ok=True)


def unpack_archive(archive: Path, target: Path, expected_sha256: str) -> None:
    partial = target.with_name(f"{target.name}.{os.getpid()}.partial")
    try:
        with gzip.open(archive, "rb") as packed, partial.open("wb") as plain:
            shutil.copyfileobj(packed, plain, COPY_CHUNK_BYTES)
        actual_sha256 = sha256_of(partial)
        if actual_sha256 != expected_sha256:
            raise DatasetFileError(
                f"{archive.name} unpacked to SHA-256 {actual_sha256}, but dataset/manifest.json expects {expected_sha256}"
            )
        os.replace(partial, target)
    finally:
        partial.unlink(missing_ok=True)


def ensure_dataset_database(settings: Settings) -> Path:
    target = settings.dataset_database_path
    if target.exists():
        return target
    if not settings.dataset_archive.exists():
        raise DatasetFileError(f"{settings.dataset_archive} is missing; run npm run data:export")
    target.parent.mkdir(parents=True, exist_ok=True)
    logger.info("Unpacking %s to %s", settings.dataset_archive.name, target)
    unpack_archive(settings.dataset_archive, target, settings.dataset_sha256)
    remove_old_unpacked_copies(target.parent, keep=target)
    return target
