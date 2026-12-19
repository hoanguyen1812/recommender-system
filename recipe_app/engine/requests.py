import math
from collections.abc import Callable
from typing import Annotated, Literal

from pydantic import BaseModel, BeforeValidator, ConfigDict, Field, PlainValidator
from pydantic.alias_generators import to_camel

from recipe_app.engine.constraints import ConstraintsInput, NumericRange
from recipe_app.engine.ingredient_rules import DEFAULT_PANTRY_STAPLES
from recipe_app.engine.js_compat import js_number, js_trim, string_to_number, utf16_length
from recipe_app.engine.repository import RecipeSort

MAX_RESULTS = 50
LARGEST_SAFE_INTEGER = 2**53 - 1
TARGET_NAMES = ("kcal", "protein", "carbohydrates", "fat")
WEIGHT_NAMES = ("kcal", "protein", "carbohydrates", "fat", "duration")

Diet = Literal["vegetarian", "vegan"]
FridgeSort = Literal["best", "fewest_missing", "quickest", "top_rated"]
GroupAggregation = Literal["least_misery", "average"]


def json_number(value: object) -> int | float:
    if isinstance(value, bool) or not isinstance(value, int | float):
        raise ValueError("Expected a number")
    if not math.isfinite(value):
        raise ValueError("Expected a finite number")
    return js_number(value)


def query_number(value: object) -> int | float:
    if not isinstance(value, str):
        raise ValueError("Expected a single value")
    number = string_to_number(value)
    if math.isnan(number):
        raise ValueError("Expected a number")
    if math.isinf(number):
        raise ValueError("Expected a finite number")
    return number


def check_bounds(
    number: int | float,
    minimum: float | None,
    maximum: float | None,
    above: float | None,
    integer: bool,
) -> int | float:
    if integer and not float(number).is_integer():
        raise ValueError("Expected an integer")
    if integer and abs(number) > LARGEST_SAFE_INTEGER:
        raise ValueError("Integers must be within the safe integer range")
    if minimum is not None and number < minimum:
        raise ValueError(f"Must be at least {minimum}")
    if maximum is not None and number > maximum:
        raise ValueError(f"Must be at most {maximum}")
    if above is not None and number <= above:
        raise ValueError(f"Must be greater than {above}")
    if integer:
        return int(number)
    return number


def number_rule(
    read: Callable[[object], int | float],
    minimum: float | None = None,
    maximum: float | None = None,
    above: float | None = None,
    integer: bool = False,
) -> PlainValidator:
    def validate(value: object) -> int | float:
        return check_bounds(read(value), minimum, maximum, above, integer)

    return PlainValidator(validate)


def text_rule(minimum: int = 0, maximum: int | None = None, trimmed: bool = False) -> PlainValidator:
    def validate(value: object) -> str:
        if not isinstance(value, str):
            raise ValueError("Expected a string")
        text = js_trim(value) if trimmed else value
        length = utf16_length(text)
        if length < minimum:
            raise ValueError(f"Must contain at least {minimum} character(s)")
        if maximum is not None and length > maximum:
            raise ValueError(f"Must contain at most {maximum} character(s)")
        return text

    return PlainValidator(validate)


def reject_null(value: object) -> object:
    if value is None:
        raise ValueError("Expected a value, received null")
    return value


NotNull = BeforeValidator(reject_null)

IngredientTerm = Annotated[str, text_rule(1, 60, trimmed=True)]
PlainText = Annotated[str, text_rule()]
ExcludedTerms = Annotated[list[IngredientTerm], Field(max_length=30)]
NonNegative = Annotated[float, number_rule(json_number, minimum=0)]
PortionGrams = Annotated[float, number_rule(json_number, minimum=50, maximum=1000)]
Weight = Annotated[float, number_rule(json_number, minimum=0, maximum=10)]
ResultCount = Annotated[int, number_rule(json_number, minimum=1, maximum=MAX_RESULTS, integer=True)]
Share = Annotated[float, number_rule(json_number, minimum=0, maximum=1)]

QueryResultCount = Annotated[int, number_rule(query_number, minimum=1, maximum=MAX_RESULTS, integer=True)]
QueryPortionGrams = Annotated[float, number_rule(query_number, minimum=50, maximum=1000)]
QueryNonNegative = Annotated[float, number_rule(query_number, minimum=0)]


class RequestModel(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, extra="ignore", frozen=True)


class RangeInput(RequestModel):
    minimum: NonNegative | None = None
    maximum: NonNegative | None = None

    def to_range(self) -> NumericRange:
        return NumericRange(minimum=self.minimum, maximum=self.maximum)


def optional_range(range_input: RangeInput | None) -> NumericRange | None:
    if range_input is None:
        return None
    return range_input.to_range()


class ConstraintsRequest(RequestModel):
    portion_grams: PortionGrams | None = None
    max_duration_minutes: Annotated[float, number_rule(json_number, maximum=1440, above=0)] | None = None
    kcal: Annotated[RangeInput | None, NotNull] = None
    protein: Annotated[RangeInput | None, NotNull] = None
    carbohydrates: Annotated[RangeInput | None, NotNull] = None
    fat: Annotated[RangeInput | None, NotNull] = None
    excluded_ingredients: Annotated[ExcludedTerms | None, NotNull] = None
    min_servings: Annotated[int, number_rule(json_number, minimum=1, maximum=100, integer=True)] | None = None

    def to_input(self, excluded_ingredients: list[str] | None = None) -> ConstraintsInput:
        return ConstraintsInput(
            portion_grams=self.portion_grams,
            max_duration_minutes=self.max_duration_minutes,
            kcal=optional_range(self.kcal),
            protein=optional_range(self.protein),
            carbohydrates=optional_range(self.carbohydrates),
            fat=optional_range(self.fat),
            excluded_ingredients=self.excluded_ingredients if excluded_ingredients is None else excluded_ingredients,
            min_servings=self.min_servings,
        )


def constraints_input_of(constraints: ConstraintsRequest | None) -> ConstraintsInput | None:
    if constraints is None:
        return None
    return constraints.to_input()


class Targets(RequestModel):
    kcal: NonNegative | None = None
    protein: NonNegative | None = None
    carbohydrates: NonNegative | None = None
    fat: NonNegative | None = None

    def given(self) -> dict[str, float | None]:
        return {name: getattr(self, name) for name in TARGET_NAMES if name in self.model_fields_set}


class Weights(RequestModel):
    kcal: Weight = 1
    protein: Weight = 1
    carbohydrates: Weight = 1
    fat: Weight = 1
    duration: Weight = 1

    def as_dict(self) -> dict[str, float]:
        return {name: getattr(self, name) for name in WEIGHT_NAMES}


class UtilityRequest(RequestModel):
    constraints: Annotated[ConstraintsRequest | None, NotNull] = None
    targets: Targets = Field(default_factory=Targets)
    weights: Weights = Field(default_factory=Weights)

    def constraints_input(self) -> ConstraintsInput | None:
        return constraints_input_of(self.constraints)

    def targets_given(self) -> dict[str, float | None]:
        return self.targets.given()

    def weights_dict(self) -> dict[str, float]:
        return self.weights.as_dict()


class PantryRequest(RequestModel):
    ingredients: Annotated[list[IngredientTerm], Field(min_length=1, max_length=30)]
    k: ResultCount = 10
    algorithm: PlainText = "content_based"
    constraints: Annotated[ConstraintsRequest | None, NotNull] = None

    def constraints_input(self) -> ConstraintsInput | None:
        return constraints_input_of(self.constraints)


class FridgeFilters(RequestModel):
    diet: Diet | None = None
    max_duration_minutes: Annotated[float, number_rule(json_number, minimum=5, maximum=1440)] | None = None


class FridgeRequest(RequestModel):
    ingredients: Annotated[list[IngredientTerm], Field(min_length=1, max_length=40)]
    pantry_staples: Annotated[list[IngredientTerm], Field(max_length=40)] = Field(
        default_factory=lambda: list(DEFAULT_PANTRY_STAPLES)
    )
    exclude: ExcludedTerms = Field(default_factory=list)
    filters: FridgeFilters = Field(default_factory=FridgeFilters)
    max_missing: Annotated[int, number_rule(json_number, minimum=0, maximum=2, integer=True)] | None = None
    sort: FridgeSort = "best"
    count: ResultCount = 20


class IngredientResolveRequest(RequestModel):
    terms: Annotated[list[IngredientTerm], Field(min_length=1, max_length=40)]


class ConstraintSearchRequest(UtilityRequest):
    k: ResultCount = 10
    algorithm: PlainText = "knowledge_based"


class WeeklyPlanRequest(UtilityRequest):
    meals: Annotated[int, number_rule(json_number, minimum=1, maximum=7, integer=True)] = 5
    overlap_weight: Annotated[float, number_rule(json_number, minimum=0, maximum=2)] = 0.3
    rating_weight: Share | None = None


class GroupMember(RequestModel):
    name: Annotated[str, text_rule(1, 40, trimmed=True)]
    excluded_ingredients: Annotated[list[IngredientTerm], Field(max_length=20)] = Field(default_factory=list)
    liked_recipe_id: Annotated[int, number_rule(json_number, integer=True)] | None = None
    liked_ingredient: Annotated[str, text_rule(0, 60, trimmed=True)] | None = None


class GroupPlanRequest(RequestModel):
    members: Annotated[list[GroupMember], Field(min_length=1, max_length=8)]
    group_size: Annotated[int, number_rule(json_number, minimum=1, maximum=30, integer=True)]
    constraints: Annotated[ConstraintsRequest | None, NotNull] = None
    dishes: Annotated[int, number_rule(json_number, minimum=1, maximum=7, integer=True)] = 3
    aggregation: GroupAggregation = "least_misery"
    rating_weight: Share | None = None


class RecipeListParams(RequestModel):
    search: Annotated[str, text_rule(0, 100)] = ""
    sort: RecipeSort = "relevance"
    page: Annotated[int, number_rule(query_number, minimum=1, integer=True)] = 1
    page_size: Annotated[int, number_rule(query_number, minimum=1, maximum=100, integer=True)] = 20
    portion_grams: QueryPortionGrams | None = None


class SimilarParams(RequestModel):
    algorithm: PlainText = "content_based"
    k: QueryResultCount = 10
    portion_grams: QueryPortionGrams | None = None
    max_duration_minutes: Annotated[float, number_rule(query_number, maximum=1440, above=0)] | None = None
    max_kcal: QueryNonNegative | None = None
    min_protein: QueryNonNegative | None = None
    exclude: ExcludedTerms = Field(default_factory=list)


class PortionParams(RequestModel):
    portion_grams: QueryPortionGrams | None = None


class IngredientParams(RequestModel):
    search: Annotated[str, text_rule(0, 60)] = ""
    limit: Annotated[int, number_rule(query_number, minimum=1, maximum=50, integer=True)] = 10


class AlgorithmParams(RequestModel):
    use_case: PlainText | None = None
