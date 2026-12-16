import hashlib
import json
from pathlib import Path

from make_fixtures import INGREDIENTS_FILE, RECIPES_FILE, clean_fixture, write_fixture_outputs

from recipe_cleaning.read_csv import SCHEMA_VERSION
from recipe_cleaning.write_files import ManifestInput, file_sha256, manifest, rules_sha256

SHARED_RULES_SHA256 = "17aeabe87103ef78f164b5c9e0fa093de6dd86bf839fa2a65241acf4c361aec4"


def test_pipeline_output_matches_the_shared_fixture(tmp_path: Path):
    recipes_file, ingredients_file = write_fixture_outputs(clean_fixture(), tmp_path)
    assert recipes_file.read_text(encoding="utf-8") == RECIPES_FILE.read_text(encoding="utf-8"), (
        "the cleaned output changed; if that is intended, run: uv run python tests/make_fixtures.py"
    )
    assert ingredients_file.read_text(encoding="utf-8") == INGREDIENTS_FILE.read_text(
        encoding="utf-8"
    )


def test_recipe_lines_use_camel_case_and_the_schema_version():
    first = json.loads(RECIPES_FILE.read_text(encoding="utf-8").splitlines()[0])
    assert first["schemaVersion"] == SCHEMA_VERSION
    assert {"nameRaw", "ingredientSources", "qualityFlags", "duplicateOf"} <= first.keys()
    assert all("_" not in key for key in first)


def test_every_ingredient_name_in_the_recipes_has_an_alias():
    aliases = json.loads(INGREDIENTS_FILE.read_text(encoding="utf-8"))["aliases"]
    canonical_by_alias = {alias["aliasName"]: alias["canonicalName"] for alias in aliases}
    for line in RECIPES_FILE.read_text(encoding="utf-8").splitlines():
        recipe = json.loads(line)
        for source in recipe["ingredientSources"]:
            if source["aliasName"] is not None:
                canonical = canonical_by_alias[source["aliasName"]]
                assert recipe["ingredients"][source["position"]]["name"] == canonical


def write_rules_folder(folder: Path) -> Path:
    folder.mkdir()
    (folder / "b.txt").write_bytes(b"second\n")
    (folder / "a.csv").write_bytes(b"name\nfirst\n")
    return folder


def test_rules_fingerprint_is_the_same_algorithm_as_typescript(tmp_path: Path):
    folder = write_rules_folder(tmp_path / "rules")
    lines = "".join(
        f"{name}\n{hashlib.sha256((folder / name).read_bytes()).hexdigest()}\n"
        for name in ["a.csv", "b.txt"]
    )
    expected = hashlib.sha256(lines.encode("utf-8")).hexdigest()
    assert rules_sha256(folder) == expected
    assert expected == SHARED_RULES_SHA256


def test_manifest_lists_both_files_with_their_fingerprints(tmp_path: Path):
    recipes_file, ingredients_file = write_fixture_outputs(clean_fixture(), tmp_path)
    facts = ManifestInput(
        source_file=Path("all_recipe.csv"),
        source_sha256="0" * 64,
        rules_sha256="1" * 64,
        recipes_file=recipes_file,
        ingredients_file=ingredients_file,
        recipes=6,
        rows_read=6,
        rows_rejected=0,
        review_pending=0,
    )
    written = manifest(facts)
    assert written.recipes_sha256 == file_sha256(recipes_file)
    assert written.ingredients_sha256 == file_sha256(ingredients_file)
    assert written.ingredients_file == "ingredients.clean.json"
