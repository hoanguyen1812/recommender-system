from dataclasses import replace

import pytest

from recipe_cleaning.text_rules import (
    ALL_FIELDS,
    FixRule,
    TextCleaner,
    TextLog,
    invariant_problem,
    split_directions,
)

NO_BREAK_SPACE = chr(0xA0)


@pytest.mark.parametrize(
    ("rule", "raw", "clean"),
    [
        ("T1", "Mac &amp; Cheese &#38; more &#x27;yum&#x27;", "Mac & Cheese & more 'yum'"),
        ("T2", f"this{NO_BREAK_SPACE}quick chowder", "this quick chowder"),
        ("T3", "Use Jell-Ou00ae Gelatin.", "Use Jell-O Gelatin."),
        ("T4", "Mix in SPLENDA® Granulated Sweetener.", "Mix in Splenda Granulated Sweetener."),
        ("T5", "'Serve this hot.'", "Serve this hot."),
        (
            "T6",
            "instead of ordinary rolls.  They're easy",
            "instead of ordinary rolls. They're easy",
        ),
        ("T7", "Add sugar , flour, 1 egg , vanilla.", "Add sugar, flour, 1 egg, vanilla."),
        ("T8", "to make it paleo.There are plenty", "to make it paleo. There are plenty"),
        ("T8", "In medium bowl,stir remaining", "In medium bowl, stir remaining"),
        ("T9", "Nice for holidays . . . Keep it", "Nice for holidays ... Keep it"),
        ("T10", "Serve with with almost any main.", "Serve with almost any main."),
    ],
)
def test_fix_rule_on_a_real_description(cleaner: TextCleaner, rule: str, raw: str, clean: str):
    log = TextLog()
    assert cleaner.clean_description(raw, log) == clean
    assert rule in {change.rule for change in log.changes}


@pytest.mark.parametrize(
    "text",
    [
        "a smile from a youngster :-)",
        "it costs 1.5 dollars",
        "see allrecipes.com for more",
        "wait ;)",
        "Mismatched 'quote\"",
    ],
)
def test_leaves_correct_text_alone(cleaner: TextCleaner, text: str):
    log = TextLog()
    assert cleaner.clean_description(text, log) == text
    assert log.changes == []


def test_mismatched_wrapping_quotes_are_kept(cleaner: TextCleaner):
    assert cleaner.clean_description("'Mismatched\"", TextLog()) == "'Mismatched\""


def test_description_without_letters_becomes_empty(cleaner: TextCleaner):
    log = TextLog()
    assert cleaner.clean_description(".", log) == ""
    assert [change.rule for change in log.changes] == ["T17"]


def test_directions_split_on_br_and_drop_empty_steps(cleaner: TextCleaner):
    steps = cleaner.clean_directions("Preheat oven.<br> Mix.<br><br>", TextLog())
    assert steps == ["Preheat oven.", "Mix."]


def test_html_entities_in_directions_are_decoded_before_splitting(cleaner: TextCleaner):
    steps = cleaner.clean_directions("Mix &amp; stir.&lt;br&gt;Bake.", TextLog())
    assert steps == ["Mix & stir.", "Bake."]


def test_split_directions_keeps_text_without_separator():
    assert split_directions("Just mix.") == ["Just mix."]


def test_known_brand_spelling_is_used(rules):
    cleaner = TextCleaner(replace(rules, brands={"SPLENDA": "Splenda"}))
    log = TextLog()
    assert (
        cleaner.clean_description("Mix in SPLENDA Granulated.", log) == "Mix in Splenda Granulated."
    )
    assert [change.rule for change in log.changes] == ["T13"]


def test_reviewed_misspelling_is_fixed_and_keeps_capital(rules):
    cleaner = TextCleaner(replace(rules, text_misspellings={"zinfindel": "zinfandel"}))
    assert cleaner.clean_description("Zinfindel wine", TextLog()) == "Zinfandel wine"


@pytest.mark.parametrize(
    ("text", "flag"),
    [
        ("A very very good cake.", "doubled_word"),
        ("A sweet ? sour sauce.", "lost_dash"),
    ],
)
def test_text_problems_are_flagged_not_changed(cleaner: TextCleaner, text: str, flag: str):
    log = TextLog()
    assert cleaner.clean_description(text, log) == text
    assert flag in {found.flag for found in log.flags}


def test_doubled_words_on_the_allow_list_are_not_flagged(cleaner: TextCleaner):
    log = TextLog()
    cleaner.clean_name("Mahi Mahi Tacos", log)
    assert log.flags == []


def test_one_word_step_is_flagged(cleaner: TextCleaner):
    log = TextLog()
    cleaner.clean_directions("Bake for 20 minutes.<br>Enjoy!", log)
    assert [flag.flag for flag in log.flags] == ["one_word_step"]


def test_caps_phrases_are_collected_for_the_brand_review(unreviewed_rules):
    log = TextLog()
    TextCleaner(unreviewed_rules).clean_description("Top with COOL WHIP. Do NOT stir.", log)
    assert log.caps_phrases == ["COOL WHIP"]


def test_a_rule_that_would_change_a_number_is_not_applied(rules):
    cleaner = TextCleaner(rules)
    cleaner.fix_rules.append(FixRule("T99", ALL_FIELDS, lambda text: text.replace("350", "300")))
    log = TextLog()
    assert cleaner.clean_description("Bake at 350 degrees F.", log) == "Bake at 350 degrees F."
    assert [flag.flag for flag in log.flags] == ["invariant_kept"]


@pytest.mark.parametrize(
    ("rule", "before", "after", "problem"),
    [
        ("T7", "reads 160 . Cover", "reads 160. Cover", None),
        ("T10", "add 1 1 cup", "add 1 cup", "N1 numbers would change"),
        ("T14", "bake 2 hours", "bake 2 minutes", "N2 units would change"),
        ("T7", "sugar , flour", "sugar, floor", "N4 letters would change"),
    ],
)
def test_invariants(rule: str, before: str, after: str, problem: str | None):
    assert invariant_problem(rule, before, after) == problem
