from pathlib import Path

from recipe_cleaning.artefact import build_ingredients_file, write_ingredients, write_recipes
from recipe_cleaning.parse import read_source
from recipe_cleaning.pipeline import PipelineResult, run_pipeline
from recipe_cleaning.rules_files import load_rules

FIXTURES = Path(__file__).parent / "fixtures"
SOURCE_CSV = FIXTURES / "recipes.csv"
RECIPES_FILE = FIXTURES / "recipes.clean.jsonl"
INGREDIENTS_FILE = FIXTURES / "ingredients.clean.json"


def clean_fixture() -> PipelineResult:
    return run_pipeline(read_source(SOURCE_CSV), load_rules())


def write_fixture_outputs(result: PipelineResult, folder: Path) -> tuple[Path, Path]:
    recipes_file = folder / RECIPES_FILE.name
    ingredients_file = folder / INGREDIENTS_FILE.name
    write_recipes(recipes_file, result.recipes)
    write_ingredients(
        ingredients_file, build_ingredients_file(result.resolution, result.alias_uses)
    )
    return recipes_file, ingredients_file


if __name__ == "__main__":
    written = write_fixture_outputs(clean_fixture(), FIXTURES)
    print("Wrote " + ", ".join(str(path) for path in written))
