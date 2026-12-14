import unicodedata
from collections import Counter, defaultdict
from dataclasses import dataclass, field

from spellchecker import SpellChecker

from recipe_cleaning.rules_files import Rules
from recipe_cleaning.text_rules import WORD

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
