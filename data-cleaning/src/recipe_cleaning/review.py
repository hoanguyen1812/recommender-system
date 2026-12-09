import csv
from collections import Counter
from dataclasses import dataclass, field
from pathlib import Path

from recipe_cleaning.candidates import Candidate
from recipe_cleaning.pipeline import PipelineResult
from recipe_cleaning.rules_files import read_rows, read_words

TEXT_REVIEW_FLAGS = frozenset(
    {
        "doubled_word",
        "lost_dash",
        "one_word_step",
        "test_record",
        "empty_description",
        "invariant_kept",
    }
)
YES = "yes"
NO = "no"
ALLOW = "allow"
FIX = "fix"


@dataclass(frozen=True)
class ReviewFile:
    file_name: str
    columns: tuple[str, ...]
    key_columns: tuple[str, ...]
    answer_columns: tuple[str, ...]

    def key(self, row: dict[str, str]) -> tuple[str, ...]:
        return tuple(row.get(column, "") for column in self.key_columns)

    def is_answered(self, row: dict[str, str]) -> bool:
        return any(row.get(column, "").strip() for column in self.answer_columns)


INGREDIENT_ALIASES = ReviewFile(
    file_name="ingredient-aliases.review.csv",
    columns=(
        "raw_name",
        "suggested_canonical",
        "canonical_name",
        "match_type",
        "confidence",
        "rule",
        "uses",
        "evidence",
        "suggestion",
        "approved",
        "note",
    ),
    key_columns=("raw_name", "suggested_canonical"),
    answer_columns=("approved", "note"),
)
TEXT = ReviewFile(
    file_name="text.review.csv",
    columns=("recipe_id", "field", "flag", "detail", "note"),
    key_columns=("recipe_id", "field", "flag"),
    answer_columns=("note",),
)
SPELLING = ReviewFile(
    file_name="spelling.review.csv",
    columns=("word", "count", "fields", "example_recipe_ids", "suggestion", "action", "correction"),
    key_columns=("word",),
    answer_columns=("action", "correction"),
)
BRANDS = ReviewFile(
    file_name="brands.review.csv",
    columns=("phrase", "count", "example_recipe_ids", "brand_spelling", "not_a_brand"),
    key_columns=("phrase",),
    answer_columns=("brand_spelling", "not_a_brand"),
)


def read_review(path: Path) -> list[dict[str, str]]:
    if not path.exists():
        return []
    return read_rows(path)


def write_csv(path: Path, columns: tuple[str, ...], rows: list[dict[str, str]]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8", newline="") as file:
        writer = csv.DictWriter(file, fieldnames=columns, lineterminator="\n")
        writer.writeheader()
        writer.writerows({column: row.get(column, "") for column in columns} for row in rows)


def keep_answers(spec: ReviewFile, rows: list[dict[str, str]], old_rows: list[dict[str, str]]):
    answers = {spec.key(row): row for row in old_rows if spec.is_answered(row)}
    merged = []
    for row in rows:
        old = answers.get(spec.key(row))
        if old:
            row = {**row, **{column: old.get(column, "") for column in spec.answer_columns}}
            if spec is INGREDIENT_ALIASES and old.get("canonical_name"):
                row["canonical_name"] = old["canonical_name"]
        merged.append(row)
    return merged


def write_review(folder: Path, spec: ReviewFile, rows: list[dict[str, str]]) -> int:
    path = folder / spec.file_name
    merged = keep_answers(spec, rows, read_review(path))
    write_csv(path, spec.columns, merged)
    return sum(1 for row in merged if not spec.is_answered(row))


def joined_ids(recipe_ids: list[int]) -> str:
    return " ".join(str(recipe_id) for recipe_id in recipe_ids)


def ingredient_rows(
    candidates: list[Candidate], alias_uses: dict[str, int]
) -> list[dict[str, str]]:
    return [
        {
            "raw_name": candidate.raw_name,
            "suggested_canonical": candidate.suggested_canonical,
            "canonical_name": candidate.suggested_canonical,
            "match_type": candidate.match_type,
            "confidence": f"{candidate.confidence:g}",
            "rule": candidate.rule,
            "uses": str(alias_uses.get(candidate.raw_name, 0)),
            "evidence": candidate.evidence,
            "suggestion": candidate.suggestion,
        }
        for candidate in candidates
    ]


def text_rows(result: PipelineResult) -> list[dict[str, str]]:
    rows = []
    for recipe in result.recipes:
        for flag in recipe.quality_flags:
            if flag.flag in TEXT_REVIEW_FLAGS:
                rows.append(
                    {
                        "recipe_id": str(recipe.id),
                        "field": flag.field,
                        "flag": flag.flag,
                        "detail": flag.detail,
                    }
                )
    return rows


def spelling_rows(result: PipelineResult) -> list[dict[str, str]]:
    return [
        {
            "word": word.word,
            "count": str(word.count),
            "fields": " ".join(word.fields),
            "example_recipe_ids": joined_ids(word.recipe_ids),
            "suggestion": word.suggestion,
        }
        for word in result.unknown_words
    ]


def brand_rows(result: PipelineResult) -> list[dict[str, str]]:
    counts: Counter[str] = Counter()
    examples: dict[str, list[int]] = {}
    for recipe in result.prepared:
        for phrase in set(recipe.log.caps_phrases):
            counts[phrase] += 1
            found = examples.setdefault(phrase, [])
            if len(found) < 3:
                found.append(recipe.source.raw.id)
    return [
        {"phrase": phrase, "count": str(count), "example_recipe_ids": joined_ids(examples[phrase])}
        for phrase, count in sorted(counts.items(), key=lambda item: (-item[1], item[0]))
    ]


@dataclass(frozen=True)
class ReviewCounts:
    ingredient_aliases_pending: int
    text_pending: int
    spelling_words: int
    brand_phrases: int


def write_review_files(folder: Path, result: PipelineResult) -> ReviewCounts:
    return ReviewCounts(
        ingredient_aliases_pending=write_review(
            folder, INGREDIENT_ALIASES, ingredient_rows(result.candidates, result.alias_uses)
        ),
        text_pending=write_review(folder, TEXT, text_rows(result)),
        spelling_words=write_review(folder, SPELLING, spelling_rows(result)),
        brand_phrases=write_review(folder, BRANDS, brand_rows(result)),
    )


@dataclass
class ApplySummary:
    aliases_added: int = 0
    allowed_words: int = 0
    misspellings_added: int = 0
    brands_added: int = 0
    emphasis_added: int = 0
    skipped: list[str] = field(default_factory=list)


def append_csv_rows(path: Path, rows: list[dict[str, str]]) -> None:
    if not rows:
        return
    with path.open(encoding="utf-8", newline="") as file:
        columns = next(csv.reader(file))
    with path.open("a", encoding="utf-8", newline="") as file:
        writer = csv.DictWriter(file, fieldnames=columns, lineterminator="\n")
        writer.writerows({column: row.get(column, "") for column in columns} for row in rows)


def add_words(path: Path, words: set[str]) -> int:
    existing = set(read_words(path))
    new_words = words - existing
    if new_words:
        text = "\n".join(sorted(existing | new_words)) + "\n"
        path.write_text(text, encoding="utf-8", newline="\n")
    return len(new_words)


def apply_ingredient_answers(
    review_folder: Path, rules_folder: Path, summary: ApplySummary
) -> None:
    rules_path = rules_folder / "ingredient-aliases.csv"
    decided = {(row["raw_name"], row["canonical_name"]) for row in read_rows(rules_path)}
    new_rows = []
    for row in read_review(review_folder / INGREDIENT_ALIASES.file_name):
        approved = row.get("approved", "").strip().lower()
        if approved not in (YES, NO):
            continue
        canonical = row.get("canonical_name", "").strip()
        if approved == YES and not canonical:
            summary.skipped.append(f"{row['raw_name']!r}: approved without a canonical_name")
            continue
        if (row["raw_name"], canonical) in decided:
            continue
        decided.add((row["raw_name"], canonical))
        new_rows.append({**row, "canonical_name": canonical, "approved": approved})
    append_csv_rows(rules_path, new_rows)
    summary.aliases_added = len(new_rows)


def apply_spelling_answers(review_folder: Path, rules_folder: Path, summary: ApplySummary) -> None:
    allowed, fixes = set(), []
    known = {row["word"] for row in read_rows(rules_folder / "misspellings.csv")}
    for row in read_review(review_folder / SPELLING.file_name):
        action = row.get("action", "").strip().lower()
        correction = row.get("correction", "").strip()
        if action == ALLOW:
            allowed.add(row["word"])
        elif action == FIX and correction and row["word"] not in known:
            fixes.append({"word": row["word"], "correction": correction, "note": "from review"})
            known.add(row["word"])
        elif action == FIX:
            summary.skipped.append(f"{row['word']!r}: fix without a correction")
    summary.allowed_words = add_words(rules_folder / "food-words.txt", allowed)
    append_csv_rows(rules_folder / "misspellings.csv", fixes)
    summary.misspellings_added = len(fixes)


def apply_brand_answers(review_folder: Path, rules_folder: Path, summary: ApplySummary) -> None:
    known = {row["phrase"] for row in read_rows(rules_folder / "brands.csv")}
    brands, emphasis = [], set()
    for row in read_review(review_folder / BRANDS.file_name):
        spelling = row.get("brand_spelling", "").strip()
        if row.get("not_a_brand", "").strip().lower() == YES:
            emphasis.add(row["phrase"])
        elif spelling and row["phrase"] not in known:
            brands.append({"phrase": row["phrase"], "brand_spelling": spelling})
            known.add(row["phrase"])
    append_csv_rows(rules_folder / "brands.csv", brands)
    summary.brands_added = len(brands)
    summary.emphasis_added = add_words(rules_folder / "emphasis-words.txt", emphasis)


def apply_answers(review_folder: Path, rules_folder: Path) -> ApplySummary:
    summary = ApplySummary()
    apply_ingredient_answers(review_folder, rules_folder, summary)
    apply_spelling_answers(review_folder, rules_folder, summary)
    apply_brand_answers(review_folder, rules_folder, summary)
    return summary
