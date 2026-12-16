from collections.abc import Callable
from pathlib import Path

import pytest
from review_state import without_review_answers
from source_rows import write_source_csv

from recipe_cleaning.clean_and_import import clean_recipes
from recipe_cleaning.clean_text import TextCleaner
from recipe_cleaning.read_csv import read_source
from recipe_cleaning.recipes import PipelineResult
from recipe_cleaning.rules import Rules, load_rules

FIXTURES = Path(__file__).parent / "fixtures"


@pytest.fixture(scope="session")
def rules() -> Rules:
    return load_rules()


@pytest.fixture(scope="session")
def unreviewed_rules(rules: Rules) -> Rules:
    return without_review_answers(rules)


@pytest.fixture(scope="session")
def cleaner(rules: Rules) -> TextCleaner:
    return TextCleaner(rules)


@pytest.fixture
def clean_unreviewed(
    source_csv: Callable[[list[dict[str, str]]], Path], unreviewed_rules: Rules
) -> Callable[[list[dict[str, str]]], PipelineResult]:
    def run(rows: list[dict[str, str]]) -> PipelineResult:
        return clean_recipes(read_source(source_csv(rows)), unreviewed_rules)

    return run


@pytest.fixture
def source_csv(tmp_path: Path) -> Callable[[list[dict[str, str]]], Path]:
    def write(rows: list[dict[str, str]]) -> Path:
        return write_source_csv(tmp_path / "recipes.csv", rows)

    return write


@pytest.fixture
def clean(
    source_csv: Callable[[list[dict[str, str]]], Path], rules: Rules
) -> Callable[[list[dict[str, str]]], PipelineResult]:
    def run(rows: list[dict[str, str]]) -> PipelineResult:
        return clean_recipes(read_source(source_csv(rows)), rules)

    return run
