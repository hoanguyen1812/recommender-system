import ast
import csv
from dataclasses import dataclass, field
from pathlib import Path

from pydantic import ValidationError

from recipe_cleaning.models import RawRecipe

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
