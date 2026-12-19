import math
import re
from collections.abc import Iterable, Mapping
from dataclasses import dataclass

from recipe_app.engine.catalog import NUTRIENT_NAMES, Catalog, NutrientName, Recipe
from recipe_app.engine.js_math import js_log

SparseVector = Mapping[str, float]

MIN_WORD_LENGTH = 3
WORD = re.compile(r"[a-z]+")
EMPTY_VECTOR: SparseVector = {}

STOP_WORDS = frozenset(
    (
        "the and for with this that you your are was but not have has from its it's all can will make made into "
        "than then they them our out one two use uses using just also very more most like"
    ).split(" ")
)


@dataclass(frozen=True)
class NutrientBound:
    nutrient: NutrientName
    lowest: float
    highest: float


def document_frequencies(documents: Iterable[Iterable[str]]) -> dict[str, int]:
    frequencies: dict[str, int] = {}
    for terms in documents:
        for term in dict.fromkeys(terms):
            frequencies[term] = frequencies.get(term, 0) + 1
    return frequencies


def smooth_inverse_frequencies(documents: list[list[str]]) -> dict[str, float]:
    total = len(documents)
    return {
        term: js_log((1 + total) / (1 + frequency)) + 1 for term, frequency in document_frequencies(documents).items()
    }


def squared_length(vector: Mapping[str, float]) -> float:
    total = 0
    for value in vector.values():
        total += value * value
    return total


def normalised(vector: dict[str, float]) -> SparseVector:
    length = math.sqrt(squared_length(vector))
    if length == 0:
        return vector
    return {term: value / length for term, value in vector.items()}


def weighted_vector(terms: Iterable[str], inverse_frequencies: Mapping[str, float]) -> SparseVector:
    counts: dict[str, float] = {}
    for term in terms:
        weight = inverse_frequencies.get(term)
        if weight is not None:
            counts[term] = counts.get(term, 0) + weight
    return normalised(counts)


def cosine(first: SparseVector, second: SparseVector) -> float:
    if len(first) <= len(second):
        smaller, larger = first, second
    else:
        smaller, larger = second, first
    total = 0
    for term, value in smaller.items():
        total += value * larger.get(term, 0)
    return total


def description_words(description: str) -> list[str]:
    words = WORD.findall(description.lower())
    return [word for word in words if len(word) >= MIN_WORD_LENGTH and word not in STOP_WORDS]


def euclidean_distance(first: list[float], second: list[float]) -> float:
    total = 0
    for value, other in zip(first, second, strict=True):
        difference = value - other
        total += difference * difference
    return math.sqrt(total)


def nutrient_bounds(recipes: list[Recipe]) -> list[NutrientBound]:
    bounds: list[NutrientBound] = []
    for nutrient in NUTRIENT_NAMES:
        values = [recipe.per_hundred_grams.value(nutrient) for recipe in recipes]
        bounds.append(NutrientBound(nutrient, min(values, default=math.inf), max(values, default=-math.inf)))
    return bounds


class FeatureIndex:
    def __init__(self, catalog: Catalog, descriptions: Mapping[int, str]):
        ingredient_documents = [list(dict.fromkeys(recipe.non_staple_ingredients)) for recipe in catalog.recipes]
        description_documents = [description_words(descriptions.get(recipe.id, "")) for recipe in catalog.recipes]
        self.ingredient_weights = smooth_inverse_frequencies(ingredient_documents)
        description_weights = smooth_inverse_frequencies(description_documents)
        self.ingredient_vectors = {
            recipe.id: weighted_vector(document, self.ingredient_weights)
            for recipe, document in zip(catalog.recipes, ingredient_documents, strict=True)
        }
        self.description_vectors = {
            recipe.id: weighted_vector(document, description_weights)
            for recipe, document in zip(catalog.recipes, description_documents, strict=True)
        }
        self.bounds = nutrient_bounds(catalog.recipes)

    def ingredient_vector(self, recipe: Recipe) -> SparseVector:
        return self.ingredient_vectors.get(recipe.id, EMPTY_VECTOR)

    def description_vector(self, recipe: Recipe) -> SparseVector:
        return self.description_vectors.get(recipe.id, EMPTY_VECTOR)

    def nutrition_profile(self, recipe: Recipe) -> list[float]:
        profile: list[float] = []
        for bound in self.bounds:
            spread = (bound.highest - bound.lowest) or 1
            profile.append((recipe.per_hundred_grams.value(bound.nutrient) - bound.lowest) / spread)
        return profile
