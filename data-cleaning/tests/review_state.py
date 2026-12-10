import csv
import shutil
from dataclasses import replace
from pathlib import Path

from recipe_cleaning.rules_files import Rules, read_rows

PLAN_APPROVAL_NOTE = "approved with the plan"
ALIASES_FILE = "ingredient-aliases.csv"


def without_review_answers(rules: Rules) -> Rules:
    plan_rows = [row for row in rules.aliases if row.note == PLAN_APPROVAL_NOTE]
    return replace(rules, aliases=plan_rows, brands={})


def copy_rules_without_review_answers(source: Path, target: Path) -> None:
    shutil.copytree(source, target)
    aliases_path = target / ALIASES_FILE
    with aliases_path.open(encoding="utf-8", newline="") as file:
        columns = next(csv.reader(file))
    plan_rows = [row for row in read_rows(aliases_path) if row["note"] == PLAN_APPROVAL_NOTE]
    with aliases_path.open("w", encoding="utf-8", newline="") as file:
        writer = csv.DictWriter(file, fieldnames=columns, lineterminator="\n")
        writer.writeheader()
        writer.writerows(plan_rows)
