import re
import unicodedata
from collections import Counter, defaultdict
from collections.abc import Callable
from dataclasses import dataclass, field

from spellchecker import SpellChecker

from recipe_cleaning.rules import Rules

NAME = "name"
DESCRIPTION = "description"
DIRECTIONS = "directions"
ALL_FIELDS = (NAME, DESCRIPTION, DIRECTIONS)
PROSE_FIELDS = (DESCRIPTION, DIRECTIONS)

NO_BREAK_SPACE = chr(0xA0)
NAMED_ENTITIES = {
    "amp": "&",
    "lt": "<",
    "gt": ">",
    "quot": '"',
    "apos": "'",
    "nbsp": NO_BREAK_SPACE,
}
ENTITY = re.compile(r"&(#[0-9]+|#[xX][0-9a-fA-F]+|[a-zA-Z]+);")
ESCAPE_LEFTOVER = re.compile(r"(?<=[A-Za-z])u(00[a-f][0-9a-f]|2122)")
TRADEMARK_SYMBOLS = re.compile("[®™©]")
WRAPPING_QUOTES = {"'", '"'}
SPACE_RUN = re.compile(r"[ \t]{2,}")
EMOTICON_END = r"[-()DPp]"
SPACE_BEFORE_PUNCTUATION = re.compile(rf"(?<=[^\s.]) +(?=[,!]|[:;](?!{EMOTICON_END})|\.(?! ?\.))")
MISSING_SPACE_AFTER_PUNCTUATION = re.compile(
    r"(?<=[a-z])[,;!?](?=[A-Za-z])|(?<=[a-z]{2})\.(?=[A-Z][a-z])"
)
SPACED_ELLIPSIS = re.compile(r"\.(?: \.){2,}")
SMALL_WORDS = "the|a|an|and|or|to|of|in|on|at|into|over|with|until|for|from|is|it|be|then"
SMALL_WORD = re.compile(rf"(?:{SMALL_WORDS})", re.IGNORECASE)
DOUBLED_SMALL_WORD = re.compile(rf"\b({SMALL_WORDS})(?:\s+\1\b)+", re.IGNORECASE)
DOUBLED_WORD = re.compile(r"\b([A-Za-z]+)\s+\1\b", re.IGNORECASE)
LOST_DASH = re.compile(r"(?<=\w) \? (?=\w)")
CAPS_PHRASE = re.compile(r"\b[A-Z][A-Z'&-]*[A-Z](?:\s+[A-Z][A-Z'&-]*[A-Z])*\b")
WORD = re.compile(r"[A-Za-z]+(?:'[A-Za-z]+)?")
LETTER = re.compile(r"[A-Za-z]")
NUMBER = re.compile(r"\d+(?:[.,/:-]\d+)*")
UNIT_WORD = re.compile(
    r"\b(?:degrees?|[FC]|cups?|minutes?|hours?|tablespoons?|teaspoons?|ounces?|pounds?|inch(?:es)?)\b|°",
    re.IGNORECASE,
)
NOT_ALPHANUMERIC = re.compile(r"[^0-9A-Za-z]")
DIRECTION_SEPARATOR = "<br>"
ROMAN_NUMERALS = frozenset({"II", "III", "IV", "VI", "VII", "VIII", "IX", "XI", "XII"})
SPACING_AND_SYMBOL_RULES = frozenset({"T5", "T6", "T7", "T8", "T9"})


@dataclass(frozen=True)
class TextChange:
    rule: str
    field: str
    before: str
    after: str


@dataclass(frozen=True)
class TextFlag:
    rule: str
    flag: str
    field: str
    detail: str


@dataclass
class TextLog:
    changes: list[TextChange] = field(default_factory=list)
    flags: list[TextFlag] = field(default_factory=list)
    caps_phrases: list[str] = field(default_factory=list)

    def change(self, rule: str, field_name: str, before: str, after: str) -> None:
        self.changes.append(TextChange(rule, field_name, before, after))

    def flag(self, rule: str, flag: str, field_name: str, detail: str) -> None:
        self.flags.append(TextFlag(rule, flag, field_name, detail))


def decode_entity(match: re.Match[str]) -> str:
    body = match.group(1)
    if body.startswith(("#x", "#X")):
        return chr(int(body[2:], 16))
    if body.startswith("#"):
        return chr(int(body[1:]))
    return NAMED_ENTITIES.get(body, match.group(0))


def decode_html_entities(text: str) -> str:
    return ENTITY.sub(decode_entity, text)


def normalise_unicode(text: str) -> str:
    return unicodedata.normalize("NFC", text).replace(NO_BREAK_SPACE, " ")


def replace_escape_leftovers(text: str) -> str:
    return ESCAPE_LEFTOVER.sub(lambda match: chr(int(match.group(1), 16)), text)


def remove_trademark_symbols(text: str) -> str:
    return TRADEMARK_SYMBOLS.sub("", text)


def strip_wrapping_quotes(text: str) -> str:
    stripped = text.strip()
    while len(stripped) >= 2 and stripped[0] == stripped[-1] and stripped[0] in WRAPPING_QUOTES:
        stripped = stripped[1:-1].strip()
    return stripped


def tidy_spaces(text: str) -> str:
    return SPACE_RUN.sub(" ", text).strip()


def remove_space_before_punctuation(text: str) -> str:
    return SPACE_BEFORE_PUNCTUATION.sub("", text)


def add_space_after_punctuation(text: str) -> str:
    return MISSING_SPACE_AFTER_PUNCTUATION.sub(lambda match: match.group(0) + " ", text)


def close_spaced_ellipsis(text: str) -> str:
    return SPACED_ELLIPSIS.sub("...", text)


def remove_doubled_small_word(text: str) -> str:
    return DOUBLED_SMALL_WORD.sub(lambda match: match.group(1), text)


def remove_text_without_letters(text: str) -> str:
    if LETTER.search(text):
        return text
    return ""


def split_directions(text: str) -> list[str]:
    steps = [step.strip() for step in text.split(DIRECTION_SEPARATOR)]
    return [step for step in steps if step]


def visible_text(text: str) -> str:
    return replace_escape_leftovers(decode_html_entities(text))


def numbers_in(text: str) -> list[str]:
    return NUMBER.findall(visible_text(text))


def unit_words_in(text: str) -> list[str]:
    return sorted(match.group(0).lower() for match in UNIT_WORD.finditer(visible_text(text)))


def letters_and_digits(text: str) -> str:
    return NOT_ALPHANUMERIC.sub("", text)


def invariant_problem(rule: str, before: str, after: str) -> str | None:
    if numbers_in(before) != numbers_in(after):
        return "N1 numbers would change"
    if unit_words_in(before) != unit_words_in(after):
        return "N2 units would change"
    if rule in SPACING_AND_SYMBOL_RULES and letters_and_digits(before) != letters_and_digits(after):
        return "N4 letters would change"
    return None


def keep_case(original: str, replacement: str) -> str:
    if original[:1].isupper():
        return replacement[:1].upper() + replacement[1:]
    return replacement


@dataclass(frozen=True)
class FixRule:
    rule: str
    fields: tuple[str, ...]
    fix: Callable[[str], str]


class TextCleaner:
    def __init__(self, rules: Rules) -> None:
        self.rules = rules
        self.fix_rules = [
            FixRule("T1", ALL_FIELDS, decode_html_entities),
            FixRule("T2", ALL_FIELDS, normalise_unicode),
            FixRule("T3", ALL_FIELDS, replace_escape_leftovers),
            FixRule("T4", ALL_FIELDS, remove_trademark_symbols),
            FixRule("T5", (NAME, DESCRIPTION), strip_wrapping_quotes),
            FixRule("T6", ALL_FIELDS, tidy_spaces),
            FixRule("T7", PROSE_FIELDS, remove_space_before_punctuation),
            FixRule("T8", PROSE_FIELDS, add_space_after_punctuation),
            FixRule("T9", PROSE_FIELDS, close_spaced_ellipsis),
            FixRule("T10", ALL_FIELDS, remove_doubled_small_word),
            FixRule("T13", ALL_FIELDS, self.use_brand_spelling),
            FixRule("T14", ALL_FIELDS, self.fix_known_misspellings),
            FixRule("T17", (DESCRIPTION,), remove_text_without_letters),
        ]

    def use_brand_spelling(self, text: str) -> str:
        def replace(match: re.Match[str]) -> str:
            return self.rules.brands.get(match.group(0), match.group(0))

        return CAPS_PHRASE.sub(replace, text)

    def fix_known_misspellings(self, text: str) -> str:
        def replace(match: re.Match[str]) -> str:
            word = match.group(0)
            correction = self.rules.text_misspellings.get(word.lower())
            if correction is None:
                return word
            return keep_case(word, correction)

        return WORD.sub(replace, text)

    def apply_rules(self, field_name: str, value: str, log: TextLog, skip: frozenset[str]) -> str:
        for rule in self.fix_rules:
            if field_name not in rule.fields or rule.rule in skip:
                continue
            after = rule.fix(value)
            if after == value:
                continue
            problem = invariant_problem(rule.rule, value, after)
            if problem:
                log.flag(
                    rule.rule, "invariant_kept", field_name, f"{rule.rule} not applied: {problem}"
                )
                continue
            log.change(rule.rule, field_name, value, after)
            value = after
        self.inspect(field_name, value, log)
        return value

    def inspect(self, field_name: str, value: str, log: TextLog) -> None:
        for match in DOUBLED_WORD.finditer(value):
            is_small_word = SMALL_WORD.fullmatch(match.group(1)) is not None
            if not is_small_word and match.group(0).lower() not in self.rules.doubled_words:
                log.flag("T11", "doubled_word", field_name, match.group(0))
        if LOST_DASH.search(value):
            log.flag("T12", "lost_dash", field_name, "' ? ' between two words; suggested: '—'")
        for match in CAPS_PHRASE.finditer(value):
            if self.is_brand_candidate(match.group(0)):
                log.caps_phrases.append(match.group(0))

    def is_brand_candidate(self, phrase: str) -> bool:
        if phrase in self.rules.brands or phrase in self.rules.emphasis_words:
            return False
        if phrase in ROMAN_NUMERALS:
            return False
        return len(LETTER.findall(phrase)) >= 3

    def clean_name(self, raw_name: str, log: TextLog) -> str:
        return self.apply_rules(NAME, raw_name, log, frozenset())

    def clean_description(self, raw_description: str, log: TextLog) -> str:
        return self.apply_rules(DESCRIPTION, raw_description, log, frozenset())

    def clean_directions(self, raw_directions: str, log: TextLog) -> list[str]:
        decoded = decode_html_entities(raw_directions)
        if decoded != raw_directions:
            log.change("T1", DIRECTIONS, raw_directions, decoded)
        steps = []
        for raw_step in split_directions(decoded):
            step = self.apply_rules(DIRECTIONS, raw_step, log, frozenset({"T1"}))
            if not step:
                log.flag("N3", "invariant_kept", DIRECTIONS, "a step would become empty")
                step = raw_step
            steps.append(step)
        for step in steps:
            if len(WORD.findall(step)) == 1:
                log.flag("T16", "one_word_step", DIRECTIONS, step)
        return steps


RARE_WORD_LIMIT = 2
EXAMPLES_PER_WORD = 3


@dataclass
class WordUse:
    count: int = 0
    fields: set[str] = field(default_factory=set)
    recipe_ids: list[int] = field(default_factory=list)


@dataclass(frozen=True)
class UnknownWord:
    word: str
    count: int
    fields: list[str]
    recipe_ids: list[int]
    suggestion: str


def is_checked_word(word: str) -> bool:
    return not (len(word) > 1 and word.isupper())


def without_accents(word: str) -> str:
    decomposed = unicodedata.normalize("NFKD", word)
    return "".join(letter for letter in decomposed if not unicodedata.combining(letter))


def best_correction(suggester: SpellChecker, word: str) -> str:
    # SpellChecker.correction breaks ties in set order, which changes on every run.
    candidates = suggester.candidates(word)
    if not candidates:
        return ""
    same_letters = [
        candidate for candidate in candidates if without_accents(candidate) == without_accents(word)
    ]
    choices = same_letters or candidates
    return min(choices, key=lambda candidate: (-suggester[candidate], candidate))


class SpellingCheck:
    def __init__(self, rules: Rules, canonical_names: set[str]) -> None:
        self.speller = SpellChecker()
        self.suggester = SpellChecker(distance=1)
        allowed = set(rules.food_words)
        allowed |= {token for name in canonical_names for token in WORD.findall(name)}
        allowed |= {
            token.lower() for spelling in rules.brands.values() for token in WORD.findall(spelling)
        }
        self.speller.word_frequency.load_words(sorted(allowed))
        self.uses: dict[str, WordUse] = defaultdict(WordUse)
        self.words_by_recipe: dict[int, Counter[str]] = defaultdict(Counter)

    def add(self, recipe_id: int, field_name: str, text: str) -> None:
        for word in WORD.findall(text):
            if not is_checked_word(word):
                continue
            lower = word.lower()
            use = self.uses[lower]
            use.count += 1
            use.fields.add(field_name)
            if len(use.recipe_ids) < EXAMPLES_PER_WORD and recipe_id not in use.recipe_ids:
                use.recipe_ids.append(recipe_id)
            self.words_by_recipe[recipe_id][lower] += 1

    def unknown_words(self) -> list[UnknownWord]:
        unknown = self.speller.unknown(self.uses)
        words = []
        for word in sorted(unknown, key=lambda item: (-self.uses[item].count, item)):
            use = self.uses[word]
            suggestion = ""
            if use.count <= RARE_WORD_LIMIT:
                suggestion = best_correction(self.suggester, word)
            words.append(
                UnknownWord(word, use.count, sorted(use.fields), use.recipe_ids, suggestion)
            )
        return words

    def rare_unknown_by_recipe(self, unknown: list[UnknownWord]) -> dict[int, list[str]]:
        rare = {word.word for word in unknown if word.count <= RARE_WORD_LIMIT}
        result: dict[int, list[str]] = {}
        for recipe_id, words in self.words_by_recipe.items():
            found = sorted(word for word in words if word in rare)
            if found:
                result[recipe_id] = found
        return result
