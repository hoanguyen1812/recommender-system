import json
import re
import sqlite3
from dataclasses import asdict, dataclass, field
from datetime import UTC, datetime
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, urlsplit

from recipe_cleaning.dataset_changes import DatasetChanges, read_dataset_changes
from recipe_cleaning.text_rules import TextCleaner, TextLog

TEXT = "text cleaning"
INGREDIENT = "ingredient name"
DERIVED = "follows from other changes"
UNEXPLAINED = "unexplained"
MERGE_EFFECT = "follows from the merges"
RECIPE_ID_KEYS = ("id", "recipeId")
NAMES_SHOWN = 3
PATH_STEP = re.compile(r"\.(\w+)|\[(\d+)\]")
SEARCH_PARAMETERS = ("search", "q")
PORTION_FIELDS = ("portionGrams", "perPortion")
CONTEXT_CHARACTERS = 40
MISSING = "<missing>"

RULE_NAMES = {
    "T1": "HTML entities decoded",
    "T2": "Unicode and non-breaking spaces normalised",
    "T3": "uXXXX escape leftovers replaced",
    "T4": "®, ™ and © removed",
    "T5": "Wrapping quotes removed",
    "T6": "Spaces trimmed and collapsed",
    "T7": "Space before punctuation removed",
    "T8": "Missing space after punctuation added",
    "T9": "Spaced ellipsis joined",
    "T10": "Doubled small word removed",
    "T13": "Brand spelling from the approved list",
    "T14": "Reviewed misspelling fixed",
    "T17": "Description with no letters emptied",
    "I1": "Repeated entry in one recipe merged",
    "I2": "Encoding leftovers removed from an ingredient name",
    "I3": "Punctuation variants merged",
    "I4": "Spacing variants merged",
    "I5": "Broken singular form repaired",
    "I6": "Plural merged with singular",
    "I7": "Reviewed misspelling merged",
    "I8": "Preparation word removed (reviewed)",
    "I9": "Synonym merged (reviewed)",
    "review": "Unclear name resolved by review",
}


@dataclass(frozen=True)
class Explanation:
    kind: str
    rules: tuple[str, ...] = ()
    detail: str = ""


@dataclass
class Change:
    path: str
    before: Any
    after: Any
    explanation: Explanation = Explanation(UNEXPLAINED)


@dataclass
class ItemDiff:
    name: str
    changes: list[Change] = field(default_factory=list)


@dataclass(frozen=True)
class Alias:
    canonical: str
    rule: str


@dataclass(frozen=True)
class DiffSources:
    before_folder: Path
    after_folder: Path
    database: Path
    before_database: Path | None = None


def is_string_list(value: Any) -> bool:
    return isinstance(value, list) and all(isinstance(item, str) for item in value)


def is_text_change(change: "Change") -> bool:
    both_strings = isinstance(change.before, str) and isinstance(change.after, str)
    return both_strings or (is_string_list(change.before) and is_string_list(change.after))


def collect_changes(before: Any, after: Any, path: str, changes: list[Change]) -> None:
    if is_string_list(before) and is_string_list(after):
        if before != after:
            changes.append(Change(path, before, after))
        return
    if isinstance(before, dict) and isinstance(after, dict):
        for key in sorted(set(before) | set(after)):
            collect_changes(
                before.get(key, MISSING), after.get(key, MISSING), f"{path}.{key}", changes
            )
        return
    if isinstance(before, list) and isinstance(after, list):
        if len(before) != len(after):
            changes.append(Change(f"{path}.length", len(before), len(after)))
        for index, (old, new) in enumerate(zip(before, after, strict=False)):
            collect_changes(old, new, f"{path}[{index}]", changes)
        return
    if before != after:
        changes.append(Change(path, before, after))


def read_aliases(database: sqlite3.Connection) -> dict[str, Alias]:
    rows = database.execute(
        "select alias.alias_name, ingredient.name, alias.rule "
        "from dataset_ingredient_aliases alias "
        "join dataset_ingredients ingredient on ingredient.id = alias.ingredient_id "
        "where alias.alias_name <> ingredient.name"
    )
    return {alias_name: Alias(canonical, rule) for alias_name, canonical, rule in rows}


def alias_pattern(alias_name: str) -> re.Pattern[str]:
    return re.compile(rf"(?<![\w-]){re.escape(alias_name)}(?![\w-])")


class ChangeExplainer:
    def __init__(self, cleaner: TextCleaner, aliases: dict[str, Alias]) -> None:
        self.cleaner = cleaner
        self.aliases = aliases
        longest_first = sorted(aliases, key=len, reverse=True)
        self.alias_patterns = [(name, alias_pattern(name)) for name in longest_first]

    def text_rules_for(self, before: str, after: str) -> tuple[str, ...] | None:
        for clean in (self.cleaner.clean_name, self.cleaner.clean_description):
            log = TextLog()
            if clean(before, log) == after:
                return tuple(sorted({change.rule for change in log.changes}))
        log = TextLog()
        if self.cleaner.clean_directions(before, log) == [after]:
            return tuple(sorted({change.rule for change in log.changes}))
        return None

    def replace_aliases(self, text: str) -> tuple[str, tuple[str, ...]]:
        rules = set()
        for name, pattern in self.alias_patterns:
            if pattern.search(text):
                text = pattern.sub(self.aliases[name].canonical, text)
                rules.add(self.aliases[name].rule)
        return text, tuple(sorted(rules))

    def explain_string(self, before: str, after: str) -> Explanation | None:
        alias = self.aliases.get(before)
        if alias is not None and alias.canonical == after:
            return Explanation(INGREDIENT, (alias.rule,))
        text_rules = self.text_rules_for(before, after)
        if text_rules is not None:
            return Explanation(TEXT, text_rules)
        replaced, alias_rules = self.replace_aliases(before)
        if alias_rules and replaced == after:
            return Explanation(INGREDIENT, alias_rules)
        if alias_rules:
            combined_rules = self.text_rules_for(replaced, after)
            if combined_rules is not None:
                return Explanation(INGREDIENT, tuple(sorted({*alias_rules, *combined_rules})))
        return None

    def explain_string_list(self, before: list[str], after: list[str]) -> Explanation | None:
        mapped: list[str] = []
        rules: set[str] = set()
        kinds: set[str] = set()
        for item in before:
            target = self.best_match(item, after)
            if target == item:
                mapped.append(item)
                continue
            explanation = self.explain_string(item, target)
            if explanation is None:
                return None
            mapped.append(target)
            rules.update(explanation.rules)
            kinds.add(explanation.kind)
        merged = list(dict.fromkeys(mapped))
        if merged != after:
            return None
        if len(merged) < len(mapped):
            rules.add("I1")
            kinds.add(INGREDIENT)
        kind = INGREDIENT if INGREDIENT in kinds else TEXT
        return Explanation(kind, tuple(sorted(rules)))

    def best_match(self, item: str, after: list[str]) -> str:
        if item in after:
            return item
        alias = self.aliases.get(item)
        if alias is not None:
            return alias.canonical
        for candidate in after:
            if self.explain_string(item, candidate) is not None:
                return candidate
        return item

    def explain(self, change: Change) -> Explanation | None:
        if isinstance(change.before, str) and isinstance(change.after, str):
            return self.explain_string(change.before, change.after)
        if is_string_list(change.before) and is_string_list(change.after):
            return self.explain_string_list(change.before, change.after)
        return None


def search_texts(case: dict[str, Any]) -> list[str]:
    query = parse_qs(urlsplit(case["path"]).query)
    return [text for name in SEARCH_PARAMETERS for text in query.get(name, [])]


def cleaned_search(explainer: ChangeExplainer, case: dict[str, Any]) -> Explanation | None:
    for text in search_texts(case):
        log = TextLog()
        cleaned = explainer.cleaner.clean_name(text, log)
        if cleaned != text:
            rules = tuple(sorted({change.rule for change in log.changes}))
            detail = f"the search text {text!r} no longer appears in any cleaned name"
            return Explanation(DERIVED, rules, detail)
    return None


def explain_item(explainer: ChangeExplainer, item: ItemDiff, fallback: Explanation | None) -> None:
    explained_rules: set[str] = set()
    for change in item.changes:
        explanation = explainer.explain(change)
        if explanation is not None:
            change.explanation = explanation
            explained_rules.update(explanation.rules)
    for change in item.changes:
        if change.explanation.kind != UNEXPLAINED or is_text_change(change):
            continue
        if explained_rules:
            detail = "follows from the other changes in this item"
            change.explanation = Explanation(DERIVED, tuple(sorted(explained_rules)), detail)
        elif fallback is not None:
            change.explanation = fallback


@dataclass(frozen=True)
class PreviewNames:
    raw_names: int
    canonical_names: int
    rules: tuple[str, ...]


def preview_names(database: sqlite3.Connection) -> PreviewNames:
    sample = "select recipe_id from dataset_preview_sample"
    raw_names = database.execute(
        "select count(distinct alias_name) from dataset_recipe_ingredient_sources "
        f"where recipe_id in ({sample}) and alias_name is not null"
    ).fetchone()[0]
    canonical_names = database.execute(
        "select count(distinct ingredient_id) from dataset_recipe_ingredients "
        f"where recipe_id in ({sample})"
    ).fetchone()[0]
    rules = database.execute(
        "select distinct alias.rule from dataset_recipe_ingredient_sources source "
        "join dataset_ingredient_aliases alias on alias.alias_name = source.alias_name "
        "join dataset_ingredients ingredient on ingredient.id = alias.ingredient_id "
        f"where source.recipe_id in ({sample}) and alias.alias_name <> ingredient.name "
        "order by alias.rule"
    )
    return PreviewNames(raw_names, canonical_names, tuple(rule for (rule,) in rules))


def ingredient_count_fallback(names: PreviewNames, change: Change) -> Explanation | None:
    if not change.path.endswith(".ingredients"):
        return None
    if not isinstance(change.before, int) or not isinstance(change.after, int):
        return None
    merged_names = names.raw_names - names.canonical_names
    if change.before - change.after != merged_names:
        return None
    detail = (
        f"{merged_names} names in the preview recipes merge into others "
        f"({names.raw_names} raw names, {names.canonical_names} ingredients)"
    )
    return Explanation(DERIVED, names.rules, detail)


def slot_of(path: str) -> str:
    return path[: path.rfind("]") + 1]


def collect_recipe_ids(value: Any, found: set[int]) -> None:
    if isinstance(value, dict):
        for key, inner in value.items():
            if key in RECIPE_ID_KEYS and isinstance(inner, int):
                found.add(inner)
            elif key == "recipeIds" and isinstance(inner, list):
                found.update(number for number in inner if isinstance(number, int))
            else:
                collect_recipe_ids(inner, found)
    elif isinstance(value, list):
        for inner in value:
            collect_recipe_ids(inner, found)


def recipe_ids_in(*values: Any) -> set[int]:
    found: set[int] = set()
    for value in values:
        collect_recipe_ids(value, found)
    return found


def collect_strings(value: Any, found: set[str]) -> None:
    if isinstance(value, str):
        found.add(value)
    elif isinstance(value, dict):
        for inner in value.values():
            collect_strings(inner, found)
    elif isinstance(value, list):
        for inner in value:
            collect_strings(inner, found)


def strings_in(*values: Any) -> set[str]:
    found: set[str] = set()
    for value in values:
        collect_strings(value, found)
    return found


def short_list(values: set[Any]) -> str:
    ordered = sorted(str(value) for value in values)
    shown = ", ".join(ordered[:NAMES_SHOWN])
    hidden = len(ordered) - NAMES_SHOWN
    return f"{shown} and {hidden} more" if hidden > 0 else shown


@dataclass(frozen=True)
class MergeContext:
    dataset: DatasetChanges
    before: Any
    after: Any
    merged_recipes: set[int]
    mentioned_names: set[str]
    moved_slots: set[str]


def merge_context(dataset: DatasetChanges, item: ItemDiff, before: Any, after: Any) -> MergeContext:
    recipes = recipe_ids_in(before, after)
    mentioned = strings_in(before, after) & dataset.recounted_names
    moved = {slot_of(change.path) for change in item.changes if change.path.endswith(".id")}
    merged = recipes & dataset.changed_recipes
    return MergeContext(dataset, before, after, merged, mentioned, moved)


def recipes_explanation(context: MergeContext, recipes: set[int]) -> Explanation:
    rules = context.dataset.rules_for_recipes(recipes)
    detail = f"recipes {short_list(recipes)} have merged ingredients"
    return Explanation(MERGE_EFFECT, rules, detail)


def names_explanation(context: MergeContext, names: set[str], what: str) -> Explanation:
    rules = context.dataset.rules_for_names(names)
    return Explanation(MERGE_EFFECT, rules, f"{what} {short_list(names)}")


def is_preview_ingredient_count(dataset: DatasetChanges, change: Change) -> bool:
    if not change.path.endswith(".ingredients"):
        return False
    if not isinstance(change.before, int) or not isinstance(change.after, int):
        return False
    return change.before - change.after == dataset.preview_ingredients_removed


def path_steps(path: str) -> list[str | int]:
    return [int(index) if index else key for key, index in PATH_STEP.findall(path)]


def value_at(root: Any, steps: list[str | int]) -> Any:
    value = root
    for step in steps:
        if (isinstance(step, int) and isinstance(value, list) and step < len(value)) or (
            isinstance(step, str) and isinstance(value, dict) and step in value
        ):
            value = value[step]
        else:
            return MISSING
    return value


def last_index_position(steps: list[str | int]) -> int | None:
    positions = [position for position, step in enumerate(steps) if isinstance(step, int)]
    return positions[-1] if positions else None


def list_values(root: Any, path: str) -> list[Any]:
    steps = path_steps(path)
    last_index = last_index_position(steps)
    if last_index is None:
        return []
    entries = value_at(root, steps[:last_index])
    if not isinstance(entries, list):
        return []
    return [value_at(entry, steps[last_index + 1 :]) for entry in entries]


def entry_at(root: Any, path: str) -> Any:
    steps = path_steps(path)
    last_index = last_index_position(steps)
    if last_index is None:
        return MISSING
    return value_at(root, steps[: last_index + 1])


def collect_outer_recipe_ids(value: Any, found: set[int]) -> None:
    if not isinstance(value, dict):
        return
    for key, inner in value.items():
        if key in RECIPE_ID_KEYS and isinstance(inner, int):
            found.add(inner)
        else:
            collect_outer_recipe_ids(inner, found)


def merged_recipes_behind(context: MergeContext, change: Change) -> set[int]:
    recipes = recipe_ids_in(
        entry_at(context.before, change.path), entry_at(context.after, change.path)
    )
    collect_outer_recipe_ids(context.before, recipes)
    collect_outer_recipe_ids(context.after, recipes)
    return recipes & context.dataset.changed_recipes


def names_entering_or_leaving(context: MergeContext, change: Change) -> set[str]:
    before_values = strings_in(list_values(context.before, change.path))
    after_values = strings_in(list_values(context.after, change.path))
    return (before_values ^ after_values) & context.dataset.recounted_names


def moved_within_list(context: MergeContext, change: Change) -> bool:
    before_values = list_values(context.before, change.path)
    after_values = list_values(context.after, change.path)
    return change.before in after_values and change.after in before_values


def is_in_moved_slot(context: MergeContext, change: Change) -> bool:
    return any(change.path.startswith(slot) for slot in context.moved_slots)


def text_merge_effect(context: MergeContext, change: Change) -> Explanation | None:
    if context.merged_recipes and is_in_moved_slot(context, change):
        return recipes_explanation(context, context.merged_recipes)
    recounted = strings_in(change.before, change.after) & context.dataset.recounted_names
    if recounted:
        return names_explanation(context, recounted, "recipe counts changed for")
    behind = merged_recipes_behind(context, change)
    if behind:
        return recipes_explanation(context, behind)
    if (context.merged_recipes or context.mentioned_names) and moved_within_list(context, change):
        return Explanation(MERGE_EFFECT, (), "moved within the list because merged entries moved")
    entering_or_leaving = names_entering_or_leaving(context, change)
    if entering_or_leaving:
        what = "the list changed because these names gained or lost recipes:"
        return names_explanation(context, entering_or_leaving, what)
    return None


def value_merge_effect(context: MergeContext, change: Change) -> Explanation | None:
    if context.merged_recipes:
        return recipes_explanation(context, context.merged_recipes)
    if is_preview_ingredient_count(context.dataset, change):
        removed = context.dataset.preview_ingredients_removed
        return Explanation(MERGE_EFFECT, (), f"{removed} preview ingredients merged into others")
    if context.mentioned_names:
        return names_explanation(context, context.mentioned_names, "recipe counts changed for")
    return None


def explain_merge_effects(context: MergeContext, item: ItemDiff) -> None:
    for change in item.changes:
        if change.explanation.kind != UNEXPLAINED:
            continue
        if is_text_change(change):
            explanation = text_merge_effect(context, change)
        else:
            explanation = value_merge_effect(context, change)
        if explanation is not None:
            change.explanation = explanation


def read_json(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


def diff_responses(
    explainer: ChangeExplainer,
    sources: DiffSources,
    names: PreviewNames,
    dataset: DatasetChanges | None,
) -> tuple[int, list[ItemDiff]]:
    before = read_json(sources.before_folder / "responses.json")
    after = read_json(sources.after_folder / "responses.json")
    cases = {case["name"]: case for case in read_json(sources.after_folder / "cases.json")}
    diffs = []
    for name in sorted(before):
        item = ItemDiff(name)
        collect_changes(before[name], after.get(name, MISSING), "", item.changes)
        if not item.changes:
            continue
        fallback = cleaned_search(explainer, cases[name]) if name in cases else None
        explain_item(explainer, item, fallback)
        for change in item.changes:
            if change.explanation.kind == UNEXPLAINED:
                change.explanation = ingredient_count_fallback(names, change) or change.explanation
        if dataset is not None:
            context = merge_context(dataset, item, before[name], after.get(name, MISSING))
            explain_merge_effects(context, item)
        diffs.append(item)
    return len(before), diffs


def without_portion_fields(recipe: dict[str, Any]) -> dict[str, Any]:
    return {key: value for key, value in recipe.items() if key not in PORTION_FIELDS}


def diff_preview(explainer: ChangeExplainer, sources: DiffSources) -> tuple[int, list[ItemDiff]]:
    before = [
        without_portion_fields(recipe)
        for recipe in read_json(sources.before_folder / "preview-catalog.json")
    ]
    after = {
        recipe["id"]: recipe for recipe in read_json(sources.after_folder / "preview-catalog.json")
    }
    diffs = []
    for recipe in before:
        item = ItemDiff(f"{recipe['id']} {recipe['name']}")
        collect_changes(recipe, after.get(recipe["id"], MISSING), "", item.changes)
        if item.changes:
            explain_item(explainer, item, None)
            diffs.append(item)
    return len(before), diffs


def changes_in(diffs: list[ItemDiff]) -> list[Change]:
    return [change for item in diffs for change in item.changes]


def rule_sort_key(rule: str) -> tuple[int, str, int]:
    numbered = re.fullmatch(r"([A-Z])(\d+)", rule)
    if numbered:
        return (0, numbered.group(1), int(numbered.group(2)))
    return (1, rule, 0)


def rule_counts(diffs: list[ItemDiff]) -> dict[str, int]:
    counts: dict[str, int] = {}
    for change in changes_in(diffs):
        if change.explanation.kind == MERGE_EFFECT:
            continue
        for rule in change.explanation.rules:
            counts[rule] = counts.get(rule, 0) + 1
    return dict(sorted(counts.items(), key=lambda pair: rule_sort_key(pair[0])))


def section_summary(compared: int, diffs: list[ItemDiff]) -> dict[str, int]:
    changes = changes_in(diffs)
    return {
        "compared": compared,
        "changed": len(diffs),
        "changes": len(changes),
        "mergeEffects": sum(1 for change in changes if change.explanation.kind == MERGE_EFFECT),
        "unexplained": sum(1 for change in changes if change.explanation.kind == UNEXPLAINED),
    }


@dataclass(frozen=True)
class GoldenDiff:
    generated_at: str
    sources: DiffSources
    responses: tuple[int, list[ItemDiff]]
    preview: tuple[int, list[ItemDiff]]

    def as_json(self) -> dict[str, Any]:
        return {
            "generatedAt": self.generated_at,
            "before": str(self.sources.before_folder),
            "after": str(self.sources.after_folder),
            "responses": section_summary(*self.responses),
            "previewRecipes": section_summary(*self.preview),
            "rules": rule_counts(self.responses[1] + self.preview[1]),
            "responseChanges": [asdict(item) for item in self.responses[1]],
            "previewChanges": [asdict(item) for item in self.preview[1]],
        }


def build_golden_diff(sources: DiffSources, cleaner: TextCleaner) -> GoldenDiff:
    database = sqlite3.connect(f"file:{sources.database.as_posix()}?mode=ro", uri=True)
    try:
        explainer = ChangeExplainer(cleaner, read_aliases(database))
        names = preview_names(database)
    finally:
        database.close()
    dataset = None
    if sources.before_database is not None:
        dataset = read_dataset_changes(sources.before_database, sources.database)
    generated_at = datetime.now(UTC).isoformat(timespec="seconds").replace("+00:00", "Z")
    responses = diff_responses(explainer, sources, names, dataset)
    preview = diff_preview(explainer, sources)
    return GoldenDiff(generated_at, sources, responses, preview)


def show_value(value: Any) -> str:
    if isinstance(value, list):
        return "[" + ", ".join(show_value(item) for item in value) + "]"
    if isinstance(value, str):
        return value
    return json.dumps(value, ensure_ascii=False)


def short_difference(before: str, after: str) -> tuple[str, str]:
    start = 0
    while start < min(len(before), len(after)) and before[start] == after[start]:
        start += 1
    end = 0
    while end < min(len(before), len(after)) - start and before[-1 - end] == after[-1 - end]:
        end += 1
    left = max(start - CONTEXT_CHARACTERS, 0)

    def window(text: str) -> str:
        right = min(len(text) - end + CONTEXT_CHARACTERS, len(text))
        prefix = "…" if left > 0 else ""
        suffix = "…" if right < len(text) else ""
        return prefix + text[left:right] + suffix

    return window(before), window(after)


def list_difference(before: list[str], after: list[str]) -> tuple[str, str]:
    removed = [item for item in before if item not in after]
    added = [item for item in after if item not in before]
    return show_value(removed), show_value(added)


def change_cells(change: Change) -> tuple[str, str]:
    if isinstance(change.before, str) and isinstance(change.after, str):
        return short_difference(change.before, change.after)
    if is_string_list(change.before) and is_string_list(change.after):
        return list_difference(change.before, change.after)
    return show_value(change.before), show_value(change.after)


def markdown_cell(text: str) -> str:
    return text.replace("|", "\\|").replace("\n", " ")


def explanation_cell(explanation: Explanation) -> str:
    rules = ", ".join(explanation.rules)
    text = f"{explanation.kind}: {rules}" if rules else explanation.kind
    if explanation.detail:
        text += f" ({explanation.detail})"
    return text


def change_rows(diffs: list[ItemDiff], only_unexplained: bool) -> list[str]:
    rows = ["| Item | Path | Before | After | Why |", "|---|---|---|---|---|"]
    for item in diffs:
        for change in item.changes:
            if only_unexplained and change.explanation.kind != UNEXPLAINED:
                continue
            before, after = change_cells(change)
            cells = [
                item.name,
                f"`{change.path}`",
                before,
                after,
                explanation_cell(change.explanation),
            ]
            rows.append("| " + " | ".join(markdown_cell(cell) for cell in cells) + " |")
    return rows


def render_markdown(diff: GoldenDiff) -> str:
    data = diff.as_json()
    responses, preview = data["responses"], data["previewRecipes"]
    unexplained = responses["unexplained"] + preview["unexplained"]
    all_diffs = diff.responses[1] + diff.preview[1]
    lines = [
        "# Golden diff",
        "",
        f"Generated {data['generatedAt']}. Before: `{diff.sources.before_folder}`. "
        f"After: `{diff.sources.after_folder}`.",
        "",
        "| | API answers | Preview recipes |",
        "|---|---|---|",
        f"| Compared | {responses['compared']} | {preview['compared']} |",
        f"| Changed | {responses['changed']} | {preview['changed']} |",
        f"| Changed values | {responses['changes']} | {preview['changes']} |",
        f"| Follow from the merges | {responses['mergeEffects']} | {preview['mergeEffects']} |",
        f"| Unexplained | {responses['unexplained']} | {preview['unexplained']} |",
        "",
        "## Changes by rule",
        "",
        "Values that only follow from the merges (rankings, weights, counts) are not counted here.",
        "",
        "| Rule | What it does | Changed values |",
        "|---|---|---|",
    ]
    for rule, count in data["rules"].items():
        lines.append(f"| {rule} | {RULE_NAMES.get(rule, '')} | {count} |")
    lines += ["", "## Unexplained changes (possible bugs)", ""]
    if unexplained:
        lines += change_rows(all_diffs, only_unexplained=True)
    else:
        lines.append("None. Every changed value is explained by a cleaning rule.")
    lines += ["", "## API answers", "", *change_rows(diff.responses[1], only_unexplained=False)]
    lines += ["", "## Preview recipes", "", *change_rows(diff.preview[1], only_unexplained=False)]
    return "\n".join(lines) + "\n"


def write_golden_diff(diff: GoldenDiff, output_stem: Path) -> tuple[Path, Path]:
    output_stem.parent.mkdir(parents=True, exist_ok=True)
    json_path = output_stem.with_suffix(".json")
    markdown_path = output_stem.with_suffix(".md")
    json_path.write_text(json.dumps(diff.as_json(), indent=2, ensure_ascii=False) + "\n", "utf-8")
    markdown_path.write_text(render_markdown(diff), "utf-8")
    return markdown_path, json_path
