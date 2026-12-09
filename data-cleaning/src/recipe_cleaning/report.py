from collections import Counter, defaultdict
from dataclasses import dataclass

from recipe_cleaning.artefact import CLEANING_VERSION
from recipe_cleaning.dictionary import MATCH_STRENGTH
from recipe_cleaning.pipeline import BLANK_ENTRY, REPEATED_ENTRY, PipelineResult
from recipe_cleaning.review import ReviewCounts
from recipe_cleaning.text_rules import ALL_FIELDS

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
