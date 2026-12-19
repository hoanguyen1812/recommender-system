import time
from dataclasses import dataclass

from flask import current_app

from recipe_app.engine.catalog import Catalog, load_catalog
from recipe_app.engine.features import FeatureIndex
from recipe_app.engine.ingredient_matching import IngredientMatcher
from recipe_app.engine.repository import DatasetRepository

ENGINE_EXTENSION = "recipe_engine"


@dataclass(frozen=True)
class Engine:
    recipe_scope: str
    catalog: Catalog
    matcher: IngredientMatcher
    features: FeatureIndex
    load_seconds: float


def build_engine(repository: DatasetRepository, recipe_scope: str) -> Engine:
    started = time.perf_counter()
    catalog, descriptions = load_catalog(repository)
    features = FeatureIndex(catalog, descriptions)
    matcher = IngredientMatcher(catalog)
    return Engine(
        recipe_scope=recipe_scope,
        catalog=catalog,
        matcher=matcher,
        features=features,
        load_seconds=time.perf_counter() - started,
    )


def current_engine() -> Engine:
    return current_app.extensions[ENGINE_EXTENSION]
