import sqlite3
from pathlib import Path

from recipe_cleaning.dataset_changes import read_dataset_changes

SCHEMA = """
create table dataset_ingredients (id integer primary key, name text);
create table dataset_ingredient_aliases (alias_name text, ingredient_id integer, rule text);
create table dataset_recipe_ingredients (recipe_id integer, ingredient_id integer);
create table dataset_recipe_ingredient_sources (recipe_id integer, alias_name text);
create table dataset_preview_sample (recipe_id integer);
"""


def write_database(
    path: Path, aliases: dict[str, tuple[str, str]], recipes: dict[int, list[str]]
) -> None:
    names = sorted({canonical for canonical, _ in aliases.values()})
    ids = {name: number for number, name in enumerate(names, start=1)}
    database = sqlite3.connect(path)
    database.executescript(SCHEMA)
    database.executemany(
        "insert into dataset_ingredients values (?, ?)",
        [(number, name) for name, number in ids.items()],
    )
    database.executemany(
        "insert into dataset_ingredient_aliases values (?, ?, ?)",
        [(alias, ids[canonical], rule) for alias, (canonical, rule) in aliases.items()],
    )
    for recipe_id, raw_names in recipes.items():
        canonicals = {aliases[raw][0] for raw in raw_names}
        database.executemany(
            "insert into dataset_recipe_ingredients values (?, ?)",
            [(recipe_id, ids[name]) for name in canonicals],
        )
        database.executemany(
            "insert into dataset_recipe_ingredient_sources values (?, ?)",
            [(recipe_id, raw) for raw in raw_names],
        )
        database.execute("insert into dataset_preview_sample values (?)", (recipe_id,))
    database.commit()
    database.close()


RECIPES = {1: ["scallion", "egg"], 2: ["green onion", "rice"], 3: ["egg", "rice"]}


def test_finds_the_recipes_and_names_a_new_merge_touches(tmp_path: Path):
    before_aliases = {
        "scallion": ("scallion", "I1"),
        "green onion": ("green onion", "I1"),
        "egg": ("egg", "I1"),
        "rice": ("rice", "I1"),
    }
    after_aliases = {**before_aliases, "scallion": ("green onion", "I9")}
    write_database(tmp_path / "before.db", before_aliases, RECIPES)
    write_database(tmp_path / "after.db", after_aliases, RECIPES)

    changes = read_dataset_changes(tmp_path / "before.db", tmp_path / "after.db")

    assert changes.changed_recipes == {1}
    assert changes.recounted_names == {"scallion", "green onion"}
    assert changes.rules_for_recipes({1, 3}) == ("I9",)
    assert changes.rules_for_names({"scallion"}) == ("I9",)
    assert changes.preview_ingredients_removed == 1
