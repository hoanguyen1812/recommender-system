import logging

from flask import Flask

from recipe_app.database import dataset_connection
from recipe_app.engine.repository import DatasetRepository
from recipe_app.engine.state import ENGINE_EXTENSION, build_engine

logger = logging.getLogger(__name__)


def dataset_repository(recipe_scope: str) -> DatasetRepository:
    return DatasetRepository(dataset_connection(), recipe_scope)


def load_engine(app: Flask) -> None:
    recipe_scope = app.config["RECIPE_SETTINGS"].recipe_scope
    engine = build_engine(dataset_repository(recipe_scope), recipe_scope)
    app.extensions[ENGINE_EXTENSION] = engine
    logger.info(
        "Loaded %d recipes (scope %s) in %.1f s", len(engine.catalog.recipes), recipe_scope, engine.load_seconds
    )
