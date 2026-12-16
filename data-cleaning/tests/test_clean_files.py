import json
from pathlib import Path

import pytest
from clean_files_fixture import FIXTURE_RECIPES, FIXTURES, write_fixture_clean_files

from recipe_cleaning.import_database import CleanFilesError, CleanFilesLocation, read_clean_files
from recipe_cleaning.read_csv import CleanRecipe


@pytest.fixture
def location(tmp_path: Path) -> CleanFilesLocation:
    return write_fixture_clean_files(tmp_path)


def append(path: Path, text: str) -> None:
    with path.open("a", encoding="utf-8", newline="\n") as file:
        file.write(text)


def test_reads_the_cleaned_files(location: CleanFilesLocation) -> None:
    clean_files = read_clean_files(location)
    assert len(clean_files.recipes) == FIXTURE_RECIPES
    cake = next(recipe for recipe in clean_files.recipes if recipe.id == 3)
    assert [ingredient.name for ingredient in cake.ingredients] == ["cake", "molasses", "parsley"]
    molass = next(alias for alias in clean_files.aliases if alias.alias_name == "molass")
    assert (molass.canonical_name, molass.match_type, molass.rule) == ("molasses", "plural", "I5")


def test_stops_when_the_manifest_is_missing(location: CleanFilesLocation) -> None:
    (location.clean_folder / "manifest.json").unlink()
    with pytest.raises(CleanFilesError, match="does not exist; run npm run data:rebuild"):
        read_clean_files(location)


def test_stops_when_the_csv_is_not_the_one_that_was_cleaned(location: CleanFilesLocation) -> None:
    append(location.source_csv, "\n")
    with pytest.raises(CleanFilesError, match="different CSV"):
        read_clean_files(location)


def test_stops_when_the_cleaning_rules_changed(location: CleanFilesLocation) -> None:
    append(location.rules_folder / "b.txt", "third\n")
    with pytest.raises(CleanFilesError, match="rules changed"):
        read_clean_files(location)


def test_stops_when_a_cleaned_file_was_edited_by_hand(location: CleanFilesLocation) -> None:
    append(location.clean_folder / "ingredients.clean.json", " ")
    with pytest.raises(CleanFilesError, match="changed after it was written"):
        read_clean_files(location)


def test_refuses_fields_it_does_not_know() -> None:
    first_line = (FIXTURES / "recipes.clean.jsonl").read_text(encoding="utf-8").splitlines()[0]
    recipe = json.loads(first_line)
    CleanRecipe.model_validate(recipe)
    with pytest.raises(ValueError, match="extra"):
        CleanRecipe.model_validate({**recipe, "extra": 1})
