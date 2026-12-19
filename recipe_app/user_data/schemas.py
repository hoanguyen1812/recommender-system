from collections.abc import Callable
from typing import Annotated, Any, Literal

from pydantic import AfterValidator, BaseModel, BeforeValidator, ConfigDict, Field, Strict, TypeAdapter, model_validator
from pydantic.alias_generators import to_camel
from pydantic_core import PydanticCustomError

from recipe_app.user_data.js_compat import MAX_SAFE_INTEGER, js_trim, utf16_length
from recipe_app.user_data.weeks import DAYS_IN_WEEK, is_monday

PLAN_NAME_MAX = 60
MAX_PLAN_ITEMS = 21
SEARCH_HISTORY_LIMIT = 50
MIN_STARS = 1
MAX_STARS = 5
MAX_FRIDGE_ITEMS = 40

SAVING_ROLES = ("admin", "user")

Diet = Literal["vegetarian", "vegan"]
FridgeSort = Literal["best", "fewest_missing", "quickest", "top_rated"]
FridgeBucket = Literal["cook_now", "almost_there", "shopping_needed"]
SavingRole = Literal["admin", "user"]


def trimmed_between(min_units: int, max_units: int) -> Callable[[str], str]:
    def trim_and_check(value: str) -> str:
        trimmed = js_trim(value)
        length = utf16_length(trimmed)
        if length < min_units:
            raise PydanticCustomError(
                "too_small", "must contain at least {minimum} character(s)", {"minimum": min_units}
            )
        if length > max_units:
            raise PydanticCustomError("too_big", "must contain at most {maximum} character(s)", {"maximum": max_units})
        return trimmed

    return trim_and_check


def require_monday(value: str) -> str:
    if not is_monday(value):
        raise PydanticCustomError("not_monday", "must be a Monday in YYYY-MM-DD form")
    return value


def refuse_null(value: Any) -> Any:
    if value is None:
        raise PydanticCustomError("not_null", "may be left out but not null")
    return value


def whole_number(minimum: int, maximum: int = MAX_SAFE_INTEGER) -> Any:
    return Annotated[int, Field(ge=minimum, le=maximum)]


def number_between(minimum: float, maximum: float) -> Any:
    return Annotated[float, Field(ge=minimum, le=maximum)]


IngredientName = Annotated[str, AfterValidator(trimmed_between(1, 60))]
RecipeName = Annotated[str, AfterValidator(trimmed_between(1, 200))]
PlanName = Annotated[str, AfterValidator(trimmed_between(1, PLAN_NAME_MAX))]
WeekStart = Annotated[str, AfterValidator(require_monday)]
RecipeId = whole_number(0)
Stars = whole_number(MIN_STARS, MAX_STARS)
ResultCount = whole_number(0, 100_000)
Rank = whole_number(1, 500)
MaxMissing = whole_number(0, 2)
Day = whole_number(0, DAYS_IN_WEEK - 1)
Position = whole_number(0, MAX_PLAN_ITEMS)
MealsPerWeek = whole_number(1, DAYS_IN_WEEK)
SearchMinutes = number_between(5, 1440)
Minutes = number_between(0, 1440)
PortionGrams = number_between(50, 2000)
Kcal = number_between(0, 5000)
Protein = number_between(0, 500)
NutrientGrams = number_between(0, 1000)
OverlapWeight = number_between(0, 2)


class RequestModel(BaseModel):
    model_config = ConfigDict(strict=True, allow_inf_nan=False, alias_generator=to_camel, extra="ignore")

    def as_json_value(self) -> dict[str, Any]:
        return self.model_dump(by_alias=True)


class SearchFilters(RequestModel):
    exclude: Annotated[list[IngredientName], Field(max_length=30)]
    diet: Diet | None
    max_duration_minutes: SearchMinutes | None
    max_missing: MaxMissing | None
    sort: FridgeSort


class SaveSearchRequest(RequestModel):
    ingredients: Annotated[list[IngredientName], Field(min_length=1, max_length=40)]
    use_staples: bool
    staples: Annotated[list[IngredientName], Field(max_length=40)]
    filters: SearchFilters
    result_count: ResultCount


class OpenedRecipeRequest(RequestModel):
    recipe_id: RecipeId
    recipe_name: RecipeName
    bucket: FridgeBucket
    rank: Rank


class LimitsSnapshot(RequestModel):
    portion_grams: PortionGrams
    max_duration_minutes: Minutes | None
    max_kcal: Kcal | None
    min_protein: Protein | None
    max_carbohydrates: NutrientGrams | None
    max_fat: NutrientGrams | None
    excluded_ingredients: Annotated[list[IngredientName], Field(max_length=30)]


class PlannerSettingsSnapshot(RequestModel):
    limits: LimitsSnapshot
    kcal_target: Kcal | None
    protein_target: Protein | None
    meals: MealsPerWeek
    overlap_weight: OverlapWeight


class MealPlanItem(RequestModel):
    day: Day
    position: Position
    recipe_id: RecipeId
    recipe_name: RecipeName


def require_unique_slots(items: list[MealPlanItem]) -> list[MealPlanItem]:
    slots = {(item.day, item.position) for item in items}
    if len(slots) != len(items):
        raise PydanticCustomError("duplicate_slot", "two meals share the same day and position")
    return items


PlanItems = Annotated[list[MealPlanItem], Field(max_length=MAX_PLAN_ITEMS), AfterValidator(require_unique_slots)]
NonEmptyPlanItems = Annotated[PlanItems, Field(min_length=1)]


class SaveMealPlanRequest(RequestModel):
    name: PlanName
    week_start: WeekStart
    settings: PlannerSettingsSnapshot
    items: NonEmptyPlanItems


class UpdateMealPlanRequest(RequestModel):
    name: Annotated[PlanName | None, BeforeValidator(refuse_null)] = None
    week_start: Annotated[WeekStart | None, BeforeValidator(refuse_null)] = None
    items: Annotated[PlanItems | None, BeforeValidator(refuse_null)] = None

    @model_validator(mode="after")
    def require_a_change(self) -> UpdateMealPlanRequest:
        if self.name is None and self.week_start is None and self.items is None:
            raise PydanticCustomError("no_change", "send at least one of name, weekStart or items")
        return self


class RatingBody(RequestModel):
    recipe_name: RecipeName
    stars: Stars


class RateRecipeRequest(RequestModel):
    recipe_id: RecipeId
    recipe_name: RecipeName
    stars: Stars


class FridgeSettings(RequestModel):
    ingredients: Annotated[list[str], Field(max_length=MAX_FRIDGE_ITEMS)]
    use_staples: bool
    staples: Annotated[list[str], Field(max_length=MAX_FRIDGE_ITEMS)]
    exclude: Annotated[list[str], Field(max_length=30)]
    diet: Diet | None
    max_duration_minutes: float | None
    max_missing: MaxMissing | None
    sort: FridgeSort


SAVE_SEARCH = TypeAdapter(SaveSearchRequest)
OPENED_RECIPE = TypeAdapter(OpenedRecipeRequest)
SAVE_MEAL_PLAN = TypeAdapter(SaveMealPlanRequest)
UPDATE_MEAL_PLAN = TypeAdapter(UpdateMealPlanRequest)
RATING_BODY = TypeAdapter(RatingBody)
RATE_RECIPE = TypeAdapter(RateRecipeRequest)
RECIPE_ID = TypeAdapter(Annotated[RecipeId, Strict()])

PREFERENCE_SCHEMAS: dict[str, TypeAdapter[Any]] = {
    "fridge": TypeAdapter(FridgeSettings),
}
