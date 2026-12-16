import csv
import hashlib
import json
from collections import Counter, defaultdict
from dataclasses import dataclass, field
from pathlib import Path

from pydantic import BaseModel

from recipe_cleaning.clean_text import ALL_FIELDS
from recipe_cleaning.ingredients import MATCH_STRENGTH, Candidate, Resolution
from recipe_cleaning.read_csv import (
    CleanManifest,
    CleanRecipe,
    IngredientAlias,
    IngredientsFile,
    SourceFingerprint,
)
from recipe_cleaning.recipes import BLANK_ENTRY, REPEATED_ENTRY, PipelineResult
from recipe_cleaning.rules import read_rows, read_words

CLEANING_VERSION = "1.0.0"


def file_sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as file:
        for chunk in iter(lambda: file.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def rules_sha256(rules_folder: Path) -> str:
    lines = []
    for path in sorted(rules_folder.iterdir(), key=lambda path: path.name):
        if path.is_file():
            lines.append(f"{path.name}\n{file_sha256(path)}\n")
    return hashlib.sha256("".join(lines).encode("utf-8")).hexdigest()


def to_json_line(model: BaseModel) -> str:
    data = model.model_dump(mode="json", by_alias=True)
    return json.dumps(data, ensure_ascii=False, separators=(",", ":"))


def write_text(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8", newline="\n") as file:
        file.write(text)


def write_json(path: Path, data: object) -> None:
    write_text(path, json.dumps(data, ensure_ascii=False, indent=2) + "\n")


def write_recipes(path: Path, recipes: list[CleanRecipe]) -> None:
    write_text(path, "".join(to_json_line(recipe) + "\n" for recipe in recipes))


def build_ingredients_file(resolution: Resolution, alias_uses: dict[str, int]) -> IngredientsFile:
    aliases = [
        IngredientAlias(
            alias_name=alias.alias_name,
            canonical_name=alias.canonical_name,
            match_type=alias.match_type,
            confidence=alias.confidence,
            rule=alias.rule,
            source=alias.source,
            recipe_uses=alias_uses[alias.alias_name],
        )
        for alias in resolution.aliases.values()
        if alias.alias_name in alias_uses
    ]
    return IngredientsFile(aliases=sorted(aliases, key=lambda alias: alias.alias_name))


def write_ingredients(path: Path, ingredients: IngredientsFile) -> None:
    data = ingredients.model_dump(mode="json", by_alias=True)
    write_json(path, data)


@dataclass(frozen=True)
class ManifestInput:
    source_file: Path
    source_sha256: str
    rules_sha256: str
    recipes_file: Path
    ingredients_file: Path
    recipes: int
    rows_read: int
    rows_rejected: int
    review_pending: int


def manifest(facts: ManifestInput) -> CleanManifest:
    return CleanManifest(
        cleaning_version=CLEANING_VERSION,
        source=SourceFingerprint(file=facts.source_file.name, sha256=facts.source_sha256),
        rules_sha256=facts.rules_sha256,
        recipes_file=facts.recipes_file.name,
        recipes_sha256=file_sha256(facts.recipes_file),
        ingredients_file=facts.ingredients_file.name,
        ingredients_sha256=file_sha256(facts.ingredients_file),
        recipes=facts.recipes,
        rows_read=facts.rows_read,
        rows_rejected=facts.rows_rejected,
        review_pending=facts.review_pending,
    )


def write_manifest(path: Path, written: CleanManifest) -> None:
    write_json(path, written.model_dump(mode="json", by_alias=True))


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


EXAMPLES_PER_RULE = 10
EXCERPT_CONTEXT = 30


@dataclass(frozen=True)
class ReportInput:
    source_file: str
    source_sha256: str
    rules_sha256: str
    recipes_sha256: str
    ingredients_sha256: str
    review: ReviewCounts


def excerpt(before: str, after: str) -> tuple[str, str]:
    start = 0
    while start < min(len(before), len(after)) and before[start] == after[start]:
        start += 1
    end = 0
    shortest = min(len(before), len(after))
    while end < shortest - start and before[-1 - end] == after[-1 - end]:
        end += 1
    left = max(0, start - EXCERPT_CONTEXT)
    before_end = min(len(before), len(before) - end + EXCERPT_CONTEXT)
    after_end = min(len(after), len(after) - end + EXCERPT_CONTEXT)
    return before[left:before_end], after[left:after_end]


def text_rules_section(result: PipelineResult) -> dict[str, object]:
    changed: Counter[str] = Counter()
    recipes: dict[str, set[int]] = defaultdict(set)
    fields: dict[str, set[str]] = defaultdict(set)
    examples: dict[str, list[dict[str, object]]] = defaultdict(list)
    for recipe in result.prepared:
        recipe_id = recipe.source.raw.id
        for change in recipe.log.changes:
            changed[change.rule] += 1
            recipes[change.rule].add(recipe_id)
            fields[change.rule].add(change.field)
            if len(examples[change.rule]) < EXAMPLES_PER_RULE:
                before, after = excerpt(change.before, change.after)
                examples[change.rule].append(
                    {"recipeId": recipe_id, "field": change.field, "before": before, "after": after}
                )
    return {
        rule: {
            "fields": "all" if fields[rule] == set(ALL_FIELDS) else sorted(fields[rule]),
            "valuesChanged": changed[rule],
            "recipes": len(recipes[rule]),
            "examples": examples[rule],
        }
        for rule in sorted(changed, key=lambda rule: int(rule[1:]))
    }


def ingredient_rules_section(result: PipelineResult) -> dict[str, object]:
    names: Counter[str] = Counter()
    uses: Counter[str] = Counter()
    examples: dict[str, list[dict[str, str]]] = defaultdict(list)
    for alias in result.resolution.aliases.values():
        if alias.alias_name not in result.alias_uses or alias.rule == "I1":
            continue
        for rule in alias.rule.split("+"):
            names[rule] += 1
            uses[rule] += result.alias_uses[alias.alias_name]
            if len(examples[rule]) < EXAMPLES_PER_RULE:
                examples[rule].append({"raw": alias.alias_name, "clean": alias.canonical_name})
    section: dict[str, object] = {
        rule: {"namesChanged": names[rule], "recipeUses": uses[rule], "examples": examples[rule]}
        for rule in sorted(names)
    }
    section["heldBack"] = [
        {
            "raw": blocked.alias_name,
            "clean": blocked.canonical_name,
            "rule": blocked.rule,
            "reason": blocked.reason,
        }
        for blocked in result.resolution.blocked
    ]
    return section


def vocabulary_section(result: PipelineResult) -> dict[str, object]:
    used = [result.resolution.aliases[name] for name in result.alias_uses]
    by_match_type = Counter(alias.match_type for alias in used)
    return {
        "before": len(used),
        "after": len({alias.canonical_name for alias in used}),
        "byMatchType": {match_type: by_match_type[match_type] for match_type in MATCH_STRENGTH},
    }


def in_recipe_merges_section(result: PipelineResult) -> dict[str, object]:
    by_rule = {
        rule: count
        for rule, count in sorted(result.merges_by_rule.items())
        if rule not in (BLANK_ENTRY, REPEATED_ENTRY)
    }
    return {
        "exactRepeats": result.merges_by_rule[REPEATED_ENTRY],
        "blankEntries": result.merges_by_rule[BLANK_ENTRY],
        "byRule": by_rule,
        "recipes": result.recipes_with_new_merges,
    }


def duplicates_section(result: PipelineResult) -> dict[str, object]:
    flag_by_level = {"D1": "duplicate_exact", "D2": "duplicate_renamed", "D3": "near_duplicate"}
    groups = {
        "D1": result.duplicates.exact_groups,
        "D2": result.duplicates.renamed_groups,
        "D3": result.duplicates.near_groups,
    }
    flagged = flag_counts(result)
    return {
        level: {"groups": groups[level], "recipesFlagged": flagged.get(flag, 0)}
        for level, flag in flag_by_level.items()
    }


def flag_counts(result: PipelineResult) -> dict[str, int]:
    counts = Counter(flag.flag for recipe in result.recipes for flag in recipe.quality_flags)
    return dict(sorted(counts.items()))


def build_report(result: PipelineResult, facts: ReportInput) -> dict[str, object]:
    return {
        "cleaningVersion": CLEANING_VERSION,
        "source": {
            "file": facts.source_file,
            "sha256": facts.source_sha256,
            "rowsRead": result.rows_read,
        },
        "dictionarySha256": facts.rules_sha256,
        "artifactSha256": facts.recipes_sha256,
        "ingredientsSha256": facts.ingredients_sha256,
        "rows": {
            "cleaned": len(result.recipes),
            "rejected": len(result.rejections),
            "rejections": [
                {
                    "line": rejection.line,
                    "recipeId": rejection.recipe_id,
                    "reasons": rejection.reasons,
                }
                for rejection in result.rejections
            ],
        },
        "textRules": text_rules_section(result),
        "ingredientRules": ingredient_rules_section(result),
        "vocabulary": vocabulary_section(result),
        "inRecipeMerges": in_recipe_merges_section(result),
        "duplicates": duplicates_section(result),
        "flags": flag_counts(result),
        "review": {
            "ingredientAliasesPending": facts.review.ingredient_aliases_pending,
            "textPending": facts.review.text_pending,
            "spellingWords": facts.review.spelling_words,
            "brandPhrases": facts.review.brand_phrases,
        },
    }
