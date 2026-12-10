import csv
from pathlib import Path

from review_state import copy_rules_without_review_answers
from source_rows import recipe_row

from recipe_cleaning.paths import RULES_FOLDER
from recipe_cleaning.review import (
    INGREDIENT_ALIASES,
    apply_answers,
    write_review_files,
)
from recipe_cleaning.rules_files import load_rules, read_rows


def review_rows(folder: Path) -> list[dict[str, str]]:
    return read_rows(folder / INGREDIENT_ALIASES.file_name)


def write_rows(path: Path, rows: list[dict[str, str]]) -> None:
    with path.open("w", encoding="utf-8", newline="") as file:
        writer = csv.DictWriter(file, fieldnames=list(rows[0]), lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)


def scallion_recipes():
    return [
        recipe_row(1, ingredients_list="['scallion', 'egg']", ingredients="2"),
        recipe_row(2, ingredients_list="['green onion', 'rice']", ingredients="2"),
    ]


def test_seed_synonyms_are_offered_for_review(clean_unreviewed, tmp_path: Path):
    write_review_files(tmp_path, clean_unreviewed(scallion_recipes()))
    rows = {row["raw_name"]: row for row in review_rows(tmp_path)}
    assert rows["scallion"]["suggested_canonical"] == "green onion"
    assert rows["scallion"]["suggestion"] == "merge"
    assert rows["scallion"]["approved"] == ""


def test_answers_survive_a_rebuild(clean_unreviewed, tmp_path: Path):
    result = clean_unreviewed(scallion_recipes())
    write_review_files(tmp_path, result)
    rows = review_rows(tmp_path)
    for row in rows:
        if row["raw_name"] == "scallion":
            row["approved"] = "yes"
            row["note"] = "same thing"
    write_rows(tmp_path / INGREDIENT_ALIASES.file_name, rows)

    counts = write_review_files(tmp_path, result)

    rebuilt = {row["raw_name"]: row for row in review_rows(tmp_path)}
    assert (rebuilt["scallion"]["approved"], rebuilt["scallion"]["note"]) == ("yes", "same thing")
    assert counts.ingredient_aliases_pending == len(rebuilt) - 1


def test_applied_answers_become_merges_on_the_next_run(clean_unreviewed, tmp_path: Path):
    review_folder = tmp_path / "review"
    rules_folder = tmp_path / "rules"
    copy_rules_without_review_answers(RULES_FOLDER, rules_folder)
    write_review_files(review_folder, clean_unreviewed(scallion_recipes()))
    rows = review_rows(review_folder)
    for row in rows:
        row["approved"] = "yes" if row["raw_name"] == "scallion" else ""
    write_rows(review_folder / INGREDIENT_ALIASES.file_name, rows)

    summary = apply_answers(review_folder, rules_folder)
    again = apply_answers(review_folder, rules_folder)

    assert (summary.aliases_added, again.aliases_added) == (1, 0)
    updated_rules = load_rules(rules_folder)
    added = [row for row in updated_rules.approved_aliases if row.raw_name == "scallion"]
    assert [(row.canonical_name, row.rule) for row in added] == [("green onion", "I9")]
