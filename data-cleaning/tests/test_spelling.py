import os
import subprocess
import sys

from spellchecker import SpellChecker

from recipe_cleaning.clean_text import best_correction

WORDS_WITH_TIED_SUGGESTIONS = ["aahs", "avon's", "brenden's"]
SUGGEST_IN_NEW_PROCESS = (
    "import sys\n"
    "from spellchecker import SpellChecker\n"
    "from recipe_cleaning.clean_text import best_correction\n"
    "suggester = SpellChecker(distance=1)\n"
    "print(' '.join(best_correction(suggester, word) for word in sys.argv[1:]))\n"
)


def small_suggester(word_counts: dict[str, int]) -> SpellChecker:
    suggester = SpellChecker(language=None, distance=1)
    for word, count in word_counts.items():
        suggester.word_frequency.load_words([word] * count)
    return suggester


def suggestions_with_hash_seed(seed: str) -> str:
    environment = {**os.environ, "PYTHONHASHSEED": seed}
    finished = subprocess.run(
        [sys.executable, "-c", SUGGEST_IN_NEW_PROCESS, *WORDS_WITH_TIED_SUGGESTIONS],
        capture_output=True,
        text=True,
        env=environment,
        check=True,
    )
    return finished.stdout.strip()


def test_a_tie_goes_to_the_first_word_in_alphabetical_order() -> None:
    suggester = small_suggester({"cat": 1, "bat": 1})
    assert best_correction(suggester, "aat") == "bat"


def test_the_more_frequent_word_wins() -> None:
    suggester = small_suggester({"bat": 1, "cat": 3})
    assert best_correction(suggester, "aat") == "cat"


def test_no_candidate_gives_an_empty_suggestion() -> None:
    suggester = small_suggester({"bat": 1})
    assert best_correction(suggester, "zzzzzz") == ""


def test_suggestions_are_the_same_in_every_run() -> None:
    runs = {suggestions_with_hash_seed(seed) for seed in ("1", "2", "3")}
    assert len(runs) == 1
