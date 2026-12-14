import json
from dataclasses import dataclass
from pathlib import Path

from pydantic import ValidationError

from recipe_cleaning.artefact import file_sha256, rules_sha256
from recipe_cleaning.models import CleanManifest, CleanRecipe, IngredientAlias, IngredientsFile

RERUN_HINT = "run npm run data:rebuild"
MANIFEST_FILE = "manifest.json"


class CleanFilesError(Exception):
    pass


@dataclass(frozen=True)
class CleanFilesLocation:
    clean_folder: Path
    source_csv: Path
    rules_folder: Path


@dataclass(frozen=True)
class CleanFiles:
    manifest: CleanManifest
    recipes: list[CleanRecipe]
    aliases: list[IngredientAlias]


def first_problem(error: ValidationError) -> str:
    problem = error.errors()[0]
    field = ".".join(str(part) for part in problem["loc"])
    return f"{field} {problem['msg']}"


def read_manifest(clean_folder: Path) -> CleanManifest:
    manifest_path = clean_folder / MANIFEST_FILE
    if not manifest_path.exists():
        raise CleanFilesError(f"{manifest_path} does not exist; {RERUN_HINT}")
    try:
        return CleanManifest.model_validate_json(manifest_path.read_text(encoding="utf-8"))
    except ValidationError as error:
        raise CleanFilesError(
            f"{manifest_path} has a different format ({first_problem(error)}); {RERUN_HINT}"
        ) from error


def check_fingerprints(manifest: CleanManifest, location: CleanFilesLocation) -> None:
    if file_sha256(location.source_csv) != manifest.source.sha256:
        raise CleanFilesError(f"the cleaned file was made from a different CSV; {RERUN_HINT}")
    if rules_sha256(location.rules_folder) != manifest.rules_sha256:
        raise CleanFilesError(
            f"the cleaning rules changed since the cleaned file was made; {RERUN_HINT}"
        )
    written_files = [
        (manifest.recipes_file, manifest.recipes_sha256),
        (manifest.ingredients_file, manifest.ingredients_sha256),
    ]
    for file_name, expected_sha256 in written_files:
        if file_sha256(location.clean_folder / file_name) != expected_sha256:
            raise CleanFilesError(f"{file_name} was changed after it was written; {RERUN_HINT}")


def read_recipe_lines(recipes_path: Path) -> list[CleanRecipe]:
    recipes = []
    with recipes_path.open(encoding="utf-8") as lines:
        for line_number, line in enumerate(lines, start=1):
            try:
                recipes.append(CleanRecipe.model_validate_json(line))
            except ValidationError as error:
                raise CleanFilesError(
                    f"line {line_number} of the cleaned file: {first_problem(error)}"
                ) from error
    return recipes


def read_ingredient_aliases(ingredients_path: Path) -> list[IngredientAlias]:
    try:
        text = ingredients_path.read_text(encoding="utf-8")
        return IngredientsFile.model_validate(json.loads(text)).aliases
    except ValidationError as error:
        raise CleanFilesError(
            f"{ingredients_path} has a different format ({first_problem(error)}); {RERUN_HINT}"
        ) from error


def check_aliases_cover_recipes(recipes: list[CleanRecipe], aliases: list[IngredientAlias]) -> None:
    canonical_by_alias = {alias.alias_name: alias.canonical_name for alias in aliases}
    for recipe in recipes:
        for source in recipe.ingredient_sources:
            if source.alias_name is None or source.position is None:
                continue
            canonical = canonical_by_alias.get(source.alias_name)
            if canonical != recipe.ingredients[source.position].name:
                raise CleanFilesError(
                    f"recipe {recipe.id}: ingredient name {source.alias_name!r} does not match "
                    f"the ingredients file; {RERUN_HINT}"
                )


def read_clean_files(location: CleanFilesLocation) -> CleanFiles:
    manifest = read_manifest(location.clean_folder)
    check_fingerprints(manifest, location)
    recipes = read_recipe_lines(location.clean_folder / manifest.recipes_file)
    if len(recipes) != manifest.recipes:
        raise CleanFilesError(
            f"the manifest lists {manifest.recipes} recipes but the file has {len(recipes)}"
        )
    aliases = read_ingredient_aliases(location.clean_folder / manifest.ingredients_file)
    check_aliases_cover_recipes(recipes, aliases)
    return CleanFiles(manifest, recipes, aliases)
