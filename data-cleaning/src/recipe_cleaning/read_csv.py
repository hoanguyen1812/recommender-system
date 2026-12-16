import ast
import csv
import re
from dataclasses import dataclass, field
from pathlib import Path
from typing import Annotated

from pydantic import AfterValidator, BaseModel, BeforeValidator, ConfigDict, Field, ValidationError
from pydantic.alias_generators import to_camel

SCHEMA_VERSION = 1

NUMBER_TEXT = re.compile(r"-?\d+(\.\d+)?([eE][-+]?\d+)?")
WHOLE_NUMBER_TEXT = re.compile(r"\d+(\.0+)?")


def number_from_text(text: str) -> float:
    if not NUMBER_TEXT.fullmatch(text):
        raise ValueError("is not a number")
    return float(text)


def optional_number_from_text(text: str) -> float | None:
    if text == "":
        return None
    return number_from_text(text)


def whole_number_from_text(text: str) -> int:
    if not WHOLE_NUMBER_TEXT.fullmatch(text):
        raise ValueError("is not a whole number")
    return int(float(text))


def empty_text_to_none(text: str) -> str | None:
    if text == "":
        return None
    return text


def not_negative(value: float) -> float:
    if value < 0:
        raise ValueError("is negative")
    return value


def at_least_one(value: int) -> int:
    if value < 1:
        raise ValueError("is below 1")
    return value


def positive_or_missing(value: float | None) -> float | None:
    if value is not None and value <= 0:
        raise ValueError("is not positive")
    return value


def rating_or_missing(value: float | None) -> float | None:
    if value is None:
        return None
    if value < 1:
        raise ValueError("is below 1")
    if value > 5:
        raise ValueError("is above 5")
    return value


def not_empty(text: str) -> str:
    if text == "":
        raise ValueError("is empty")
    return text


def not_blank(text: str) -> str:
    if text.strip() == "":
        raise ValueError("is empty")
    return text


Nutrient = Annotated[float, BeforeValidator(number_from_text), AfterValidator(not_negative)]
WholeNumber = Annotated[int, BeforeValidator(whole_number_from_text), AfterValidator(at_least_one)]
OptionalDuration = Annotated[
    float | None, BeforeValidator(optional_number_from_text), AfterValidator(positive_or_missing)
]
OptionalRating = Annotated[
    float | None, BeforeValidator(optional_number_from_text), AfterValidator(rating_or_missing)
]
OptionalText = Annotated[str | None, BeforeValidator(empty_text_to_none)]
NonEmptyText = Annotated[str, AfterValidator(not_empty)]
NonBlankText = Annotated[str, AfterValidator(not_blank)]


class RawRecipe(BaseModel):
    model_config = ConfigDict(frozen=True)

    id: WholeNumber = Field(alias="")
    url: NonEmptyText = Field(alias="recipe_id")
    description: str = Field(alias="recipe_description")
    author_url: OptionalText = Field(alias="cook_id")
    kcal: Nutrient
    protein: Nutrient
    carbohydrates: Nutrient
    fat: Nutrient
    duration: OptionalDuration
    preparation_steps: WholeNumber = Field(alias="preperation_steps")
    servings: WholeNumber
    ingredient_count: WholeNumber = Field(alias="ingredients")
    avg_rating: OptionalRating
    name: NonBlankText = Field(alias="recipe_name")
    directions: str = Field(alias="recipe_directions")
    category_name: str = Field(alias="recipe_category_name")
    ingredients_list: NonEmptyText


class ArtefactModel(BaseModel):
    model_config = ConfigDict(
        alias_generator=to_camel, populate_by_name=True, frozen=True, extra="forbid"
    )


class RecipeIngredient(ArtefactModel):
    name: str
    raw_name: str


class IngredientSource(ArtefactModel):
    source_position: int
    raw_name: str
    alias_name: str | None
    position: int | None
    merge_rule: str | None


class QualityFlag(ArtefactModel):
    flag: str
    field: str
    detail: str


class CleanRecipe(ArtefactModel):
    schema_version: int = SCHEMA_VERSION
    id: int
    line: int
    url: str
    name: str
    name_raw: str
    description: str
    description_raw: str
    directions: list[str]
    directions_raw: str
    ingredients: list[RecipeIngredient]
    ingredient_sources: list[IngredientSource]
    ingredients_list_raw: str
    merged_ingredient_entries: int
    source_category: str
    author_url: str | None
    kcal: float
    protein: float
    carbohydrates: float
    fat: float
    duration_minutes: float | None
    duration_minutes_raw: float | None
    preparation_steps: int
    servings: int
    ingredient_count_raw: int
    avg_rating: float | None
    duplicate_group_id: int | None = None
    duplicate_of: int | None = None
    quality_flags: list[QualityFlag] = []


class IngredientAlias(ArtefactModel):
    alias_name: str
    canonical_name: str
    match_type: str
    confidence: float
    rule: str
    source: str
    recipe_uses: int


class IngredientsFile(ArtefactModel):
    schema_version: int = SCHEMA_VERSION
    aliases: list[IngredientAlias]


class SourceFingerprint(ArtefactModel):
    file: str
    sha256: str


class CleanManifest(ArtefactModel):
    schema_version: int = SCHEMA_VERSION
    cleaning_version: str
    source: SourceFingerprint
    rules_sha256: str
    recipes_file: str
    recipes_sha256: str
    ingredients_file: str
    ingredients_sha256: str
    recipes: int
    rows_read: int
    rows_rejected: int
    review_pending: int


EXPECTED_HEADER = [
    "",
    "recipe_id",
    "recipe_description",
    "cook_id",
    "kcal",
    "protein",
    "carbohydrates",
    "fat",
    "duration",
    "preperation_steps",
    "servings",
    "ingredients",
    "avg_rating",
    "recipe_name",
    "recipe_directions",
    "recipe_category_name",
    "ingredients_list",
]
LARGEST_FIELD = 2**31 - 1


@dataclass(frozen=True)
class SourceRecipe:
    line: int
    raw: RawRecipe
    ingredient_entries: list[str]


@dataclass(frozen=True)
class Rejection:
    line: int
    recipe_id: str | None
    reasons: list[str]


@dataclass
class SourceFile:
    rows_read: int = 0
    recipes: list[SourceRecipe] = field(default_factory=list)
    rejections: list[Rejection] = field(default_factory=list)


def column_label(location: tuple) -> str:
    if not location:
        return "row"
    if location[0] == "":
        return "index column"
    return str(location[0])


def describe_problems(error: ValidationError) -> list[str]:
    reasons = []
    for problem in error.errors():
        message = problem["msg"].removeprefix("Value error, ")
        reasons.append(f"{column_label(problem['loc'])}: {message}")
    return reasons


def read_ingredient_entries(ingredients_list: str) -> list[str]:
    # The source column is a Python list literal, such as ['butter', 'white sugar'].
    entries = ast.literal_eval(ingredients_list)
    if not isinstance(entries, list) or not all(isinstance(entry, str) for entry in entries):
        raise ValueError("is not a list of text values")
    return entries


class SourceCollector:
    def __init__(self) -> None:
        self.result = SourceFile()
        self.seen_ids: set[int] = set()
        self.seen_urls: set[str] = set()

    def reject(self, line: int, recipe_id: str | None, reasons: list[str]) -> None:
        self.result.rejections.append(Rejection(line, recipe_id, reasons))

    def add(self, line: int, fields: list[str]) -> None:
        raw_id = fields[0] if fields else None
        if len(fields) != len(EXPECTED_HEADER):
            reason = f"row: has {len(fields)} fields, expected {len(EXPECTED_HEADER)}"
            self.reject(line, raw_id, [reason])
            return
        try:
            raw = RawRecipe.model_validate(dict(zip(EXPECTED_HEADER, fields, strict=True)))
        except ValidationError as error:
            self.reject(line, raw_id, describe_problems(error))
            return
        try:
            entries = read_ingredient_entries(raw.ingredients_list)
        except (ValueError, SyntaxError) as error:
            self.reject(line, raw_id, [f"ingredients_list: {error}"])
            return
        problems = self.repeated_key_problems(raw)
        if problems:
            self.reject(line, raw_id, problems)
            return
        self.seen_ids.add(raw.id)
        self.seen_urls.add(raw.url)
        self.result.recipes.append(SourceRecipe(line, raw, entries))

    def repeated_key_problems(self, raw: RawRecipe) -> list[str]:
        problems = []
        if raw.id in self.seen_ids:
            problems.append(f"index column: id {raw.id} appears on an earlier line")
        if raw.url in self.seen_urls:
            problems.append(f"recipe_id: {raw.url} appears on an earlier line")
        return problems


def read_source(csv_path: Path) -> SourceFile:
    csv.field_size_limit(LARGEST_FIELD)
    collector = SourceCollector()
    with csv_path.open(encoding="utf-8-sig", newline="") as file:
        reader = csv.reader(file)
        header = next(reader)
        if header != EXPECTED_HEADER:
            raise ValueError(f"Unexpected CSV header: {', '.join(header)}")
        for fields in reader:
            if not fields:
                continue
            collector.result.rows_read += 1
            collector.add(reader.line_num, fields)
    return collector.result
