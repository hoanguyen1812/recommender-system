import sys
from collections import Counter, defaultdict
from dataclasses import dataclass
from pathlib import Path

from pydantic import ValidationError

from recipe_cleaning.artefact import (
    ManifestInput,
    build_ingredients_file,
    file_sha256,
    manifest,
    rules_sha256,
    write_ingredients,
    write_json,
    write_manifest,
    write_recipes,
)
from recipe_cleaning.candidates import Candidate, CandidateFinder
from recipe_cleaning.dictionary import Resolution, VocabularyResolver
from recipe_cleaning.duplicates import DuplicateMarks, find_duplicates
from recipe_cleaning.importer import import_settings, run_import
from recipe_cleaning.models import QualityFlag
from recipe_cleaning.parse import Rejection, SourceFile, read_source
from recipe_cleaning.paths import REPOSITORY_ROOT, RULES_FOLDER, output_paths, source_csv_path
from recipe_cleaning.pipeline import (
    BLANK_ENTRY,
    REPEATED_ENTRY,
    MergedIngredients,
    PipelineResult,
    PreparedRecipe,
    build_clean_recipe,
    check_spelling,
    cleaning_problems,
    merge_ingredients,
    number_flags,
    prepare_recipe,
    recipe_shape,
    recipes_by_alias,
    spelling_flags,
    text_flags,
    uses_in_kept_recipes,
)
from recipe_cleaning.report import ReportInput, build_report
from recipe_cleaning.review import write_review_files
from recipe_cleaning.rules_files import Rules, load_rules
from recipe_cleaning.text_rules import TextCleaner

ALLOW_REJECTS = "--allow-rejects"
MAX_REJECTIONS_PRINTED = 20


@dataclass
class KeptRecipes:
    recipes: list[PreparedRecipe]
    ingredients_by_id: dict[int, MergedIngredients]
    rejections: list[Rejection]


def clean_and_import(allow_rejects: bool = False) -> int:
    source_path = source_csv_path()
    source = step_1_read_and_check_csv(source_path)
    result = clean_recipes(source, load_rules())
    print_result(result)
    if result.rejections and not allow_rejects:
        print(f"Stopped: fix the rejected rows or run again with {ALLOW_REJECTS}.", file=sys.stderr)
        return 1
    step_7_write_clean_files(result, source_path)
    step_8_back_up_and_import(source_path)
    return 0


def clean_recipes(source: SourceFile, rules: Rules) -> PipelineResult:
    recipes = step_2_clean_text(source, rules)
    names = step_3_one_name_per_ingredient(recipes, rules)
    kept = step_4_merge_repeated_ingredients(recipes, names, source.rejections)
    duplicates = step_5_mark_duplicate_recipes(kept)
    return step_6_flag_and_build_clean_recipes(source, rules, names, kept, duplicates)


def step_1_read_and_check_csv(source_path: Path) -> SourceFile:
    print(f"Step 1: reading and checking {source_path}")
    return read_source(source_path)


def step_2_clean_text(source: SourceFile, rules: Rules) -> list[PreparedRecipe]:
    print("Step 2: cleaning names, descriptions and directions")
    cleaner = TextCleaner(rules)
    return [prepare_recipe(recipe, cleaner) for recipe in source.recipes]


def step_3_one_name_per_ingredient(recipes: list[PreparedRecipe], rules: Rules) -> Resolution:
    print("Step 3: giving every ingredient one name")
    return VocabularyResolver(rules, recipes_by_alias(recipes)).resolve()


def step_4_merge_repeated_ingredients(
    recipes: list[PreparedRecipe], names: Resolution, earlier_rejections: list[Rejection]
) -> KeptRecipes:
    print("Step 4: merging repeated ingredients inside each recipe")
    kept = KeptRecipes(recipes=[], ingredients_by_id={}, rejections=list(earlier_rejections))
    for recipe in recipes:
        merged = merge_ingredients(recipe, names)
        problems = cleaning_problems(recipe, merged)
        if problems:
            kept.rejections.append(
                Rejection(recipe.source.line, str(recipe.source.raw.id), problems)
            )
            continue
        kept.ingredients_by_id[recipe.source.raw.id] = merged
        kept.recipes.append(recipe)
    return kept


def step_5_mark_duplicate_recipes(kept: KeptRecipes) -> DuplicateMarks:
    print("Step 5: marking duplicate recipes")
    shapes = [
        recipe_shape(recipe, kept.ingredients_by_id[recipe.source.raw.id])
        for recipe in kept.recipes
    ]
    return find_duplicates(shapes)


def step_6_flag_and_build_clean_recipes(
    source: SourceFile,
    rules: Rules,
    names: Resolution,
    kept: KeptRecipes,
    duplicates: DuplicateMarks,
) -> PipelineResult:
    print("Step 6: flagging doubtful values and building the clean recipes")
    spelling = check_spelling(rules, kept.recipes, names)
    unknown_words = spelling.unknown_words()
    rare_words_by_recipe = spelling.rare_unknown_by_recipe(unknown_words)
    rejections = list(kept.rejections)
    clean = []
    merges_by_rule: Counter[str] = Counter()
    recipes_with_new_merges = 0
    for recipe in kept.recipes:
        recipe_id = recipe.source.raw.id
        merged = kept.ingredients_by_id[recipe_id]
        merges_by_rule.update(merged.merges_by_rule)
        recipes_with_new_merges += has_new_merges(merged)
        flags = quality_flags(recipe, rare_words_by_recipe.get(recipe_id))
        try:
            clean.append(build_clean_recipe(recipe, merged, flags, duplicates))
        except ValidationError as error:
            rejections.append(Rejection(recipe.source.line, str(recipe_id), [str(error)]))
    clean.sort(key=lambda recipe: recipe.id)
    rejections.sort(key=lambda rejection: rejection.line)
    return PipelineResult(
        rows_read=source.rows_read,
        recipes=clean,
        rejections=rejections,
        prepared=kept.recipes,
        resolution=names,
        alias_uses=uses_in_kept_recipes(recipes_by_alias(kept.recipes), kept.recipes),
        candidates=ingredient_name_candidates(rules, names, kept),
        unknown_words=unknown_words,
        duplicates=duplicates,
        merges_by_rule=merges_by_rule,
        recipes_with_new_merges=recipes_with_new_merges,
    )


def step_7_write_clean_files(result: PipelineResult, source_path: Path) -> None:
    print("Step 7: writing the clean files, the report and the review lists")
    paths = output_paths()
    write_recipes(paths.recipes_file, result.recipes)
    write_ingredients(
        paths.ingredients_file, build_ingredients_file(result.resolution, result.alias_uses)
    )
    review = write_review_files(paths.review_folder, result)
    source_sha256 = file_sha256(source_path)
    current_rules_sha256 = rules_sha256(RULES_FOLDER)
    written = manifest(
        ManifestInput(
            source_file=source_path,
            source_sha256=source_sha256,
            rules_sha256=current_rules_sha256,
            recipes_file=paths.recipes_file,
            ingredients_file=paths.ingredients_file,
            recipes=len(result.recipes),
            rows_read=result.rows_read,
            rows_rejected=len(result.rejections),
            review_pending=review.ingredient_aliases_pending,
        )
    )
    write_manifest(paths.manifest_file, written)
    report_facts = ReportInput(
        source_file=display_path(source_path),
        source_sha256=source_sha256,
        rules_sha256=current_rules_sha256,
        recipes_sha256=written.recipes_sha256,
        ingredients_sha256=written.ingredients_sha256,
        review=review,
    )
    write_json(paths.report_file, build_report(result, report_facts))
    print(f"  wrote {paths.clean_folder}, {paths.report_file} and {paths.review_folder}")
    print(
        f"  review queue: {review.ingredient_aliases_pending} ingredient names, "
        f"{review.text_pending} text flags, {review.spelling_words} spelling words, "
        f"{review.brand_phrases} brand phrases"
    )


def step_8_back_up_and_import(source_path: Path) -> None:
    print("Step 8: backing up data/app.db and importing the clean files")
    run_import(import_settings(source_path, output_paths()))


def has_new_merges(merged: MergedIngredients) -> bool:
    return bool(set(merged.merges_by_rule) - {BLANK_ENTRY, REPEATED_ENTRY})


def quality_flags(recipe: PreparedRecipe, rare_words: list[str] | None) -> list[QualityFlag]:
    flags = [*number_flags(recipe.source.raw), *text_flags(recipe)]
    if rare_words:
        flags.append(spelling_flags(rare_words))
    return flags


def ingredient_name_candidates(
    rules: Rules, names: Resolution, kept: KeptRecipes
) -> list[Candidate]:
    recipes_by_name: dict[str, set[int]] = defaultdict(set)
    for recipe_id, merged in kept.ingredients_by_id.items():
        for ingredient in merged.ingredients:
            recipes_by_name[ingredient.name].add(recipe_id)
    return CandidateFinder(rules, names, recipes_by_name).find()


def print_result(result: PipelineResult) -> None:
    cleaned, rejected = len(result.recipes), len(result.rejections)
    print(f"  read {result.rows_read} rows; cleaned {cleaned}, rejected {rejected}")
    for rejection in result.rejections[:MAX_REJECTIONS_PRINTED]:
        reasons = "; ".join(rejection.reasons)
        print(f"  line {rejection.line} (id {rejection.recipe_id}): {reasons}")


def display_path(path: Path) -> str:
    if path.is_relative_to(REPOSITORY_ROOT):
        return path.relative_to(REPOSITORY_ROOT).as_posix()
    return path.name
