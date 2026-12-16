import csv
from pathlib import Path

from recipe_cleaning.read_csv import EXPECTED_HEADER

DEFAULT_ROW = {
    "recipe_id": "",
    "recipe_description": "'A simple dish.'",
    "cook_id": "",
    "kcal": "100",
    "protein": "1",
    "carbohydrates": "1",
    "fat": "1",
    "duration": "10.0",
    "preperation_steps": "1",
    "servings": "2",
    "ingredients": "1",
    "avg_rating": "4.0",
    "recipe_name": "Simple Dish",
    "recipe_directions": "Mix everything together.",
    "recipe_category_name": "Recipes",
    "ingredients_list": "['egg']",
}


def recipe_row(index: int, **columns: str) -> dict[str, str]:
    row = {**DEFAULT_ROW, "": str(index), "recipe_id": f"http://example.test/{index}"}
    row.update(columns)
    return row


def write_source_csv(path: Path, rows: list[dict[str, str]]) -> Path:
    with path.open("w", encoding="utf-8", newline="") as file:
        writer = csv.DictWriter(file, fieldnames=EXPECTED_HEADER, lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)
    return path
