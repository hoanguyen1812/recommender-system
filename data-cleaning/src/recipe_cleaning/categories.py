import json
import re
from dataclasses import dataclass
from functools import cache
from pathlib import Path

from recipe_cleaning.paths import CATEGORY_KEYWORDS_FILE

MAIN = "Main"
SIDE = "Side"
OTHER = "Other"
DISH_HEAD_SEPARATOR = re.compile(r" (?:with|in|on|over) ")


@dataclass(frozen=True)
class CategoryPattern:
    category: str
    pattern: re.Pattern[str]


@dataclass(frozen=True)
class KeywordMatch:
    category: str
    end_position: int
    length: int


@dataclass(frozen=True)
class CategoryRules:
    category_patterns: list[CategoryPattern]
    protein_patterns: list[re.Pattern[str]]


def keyword_pattern(keyword: str) -> re.Pattern[str]:
    return re.compile(rf"(?<![a-z']){re.escape(keyword)}(?:s|es)?(?![a-z])")


@cache
def load_category_rules(keyword_file: Path = CATEGORY_KEYWORDS_FILE) -> CategoryRules:
    keywords = json.loads(keyword_file.read_text(encoding="utf-8"))
    category_patterns = [
        CategoryPattern(category, keyword_pattern(keyword))
        for category, category_keywords in keywords["categoryKeywords"].items()
        for keyword in category_keywords
    ]
    protein_patterns = [keyword_pattern(keyword) for keyword in keywords["mainProteinKeywords"]]
    return CategoryRules(category_patterns, protein_patterns)


def dish_head(name: str) -> str:
    return DISH_HEAD_SEPARATOR.split(name.lower(), maxsplit=1)[0]


def is_later_or_longer(candidate: KeywordMatch, best: KeywordMatch | None) -> bool:
    if best is None:
        return True
    if candidate.end_position != best.end_position:
        return candidate.end_position > best.end_position
    return candidate.length > best.length


def last_keyword_match(head: str, rules: CategoryRules) -> KeywordMatch | None:
    best: KeywordMatch | None = None
    for category_pattern in rules.category_patterns:
        for match in category_pattern.pattern.finditer(head):
            candidate = KeywordMatch(category_pattern.category, match.end(), len(match.group(0)))
            if is_later_or_longer(candidate, best):
                best = candidate
    return best


def mentions_main_protein(head: str, rules: CategoryRules) -> bool:
    return any(pattern.search(head) for pattern in rules.protein_patterns)


def derive_category(name: str) -> str:
    rules = load_category_rules()
    head = dish_head(name)
    match = last_keyword_match(head, rules)
    if match is None:
        return OTHER
    if match.category == SIDE and mentions_main_protein(head, rules):
        return MAIN
    return match.category
