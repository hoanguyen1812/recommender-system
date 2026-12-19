import math

import pytest

from recipe_app.engine.js_compat import (
    fnv1a_hash,
    js_round,
    js_string,
    json_stringify,
    string_to_number,
    to_fixed,
    to_locale_string,
    utf16_length,
)
from recipe_app.engine.js_math import js_log
from recipe_app.engine.text import format_percent


@pytest.mark.parametrize(
    ("value", "expected"),
    [
        (1e21, "1e+21"),
        (1e-7, "1e-7"),
        (123e-20, "1.23e-18"),
        (0.000001, "0.000001"),
        (1.5e300, "1.5e+300"),
        (2**53 + 2, "9007199254740994"),
        (-0.0, "0"),
        (100.0, "100"),
        (0.1 + 0.2, "0.30000000000000004"),
        (5e-324, "5e-324"),
    ],
)
def test_numbers_print_like_javascript(value: float, expected: str) -> None:
    assert js_string(value) == expected


@pytest.mark.parametrize(
    ("value", "digits", "expected"),
    [
        (-0.0, 0, "-0"),
        (-0.04, 1, "-0.0"),
        (1.05, 1, "1.1"),
        (1.005 * 100, 0, "100"),
        (0.15, 1, "0.2"),
        (1234567.25, 1, "1,234,567.3"),
        (2.5, 0, "3"),
        (1e21, 0, "1,000,000,000,000,000,000,000"),
        (123456789012345680000, 0, "123,456,789,012,345,680,000"),
        (2.675 * 10, 0, "27"),
    ],
)
def test_locale_strings_round_the_shortest_decimal_half_up(value: float, digits: int, expected: str) -> None:
    assert to_locale_string(value, digits) == expected


def test_to_fixed_rounds_the_exact_binary_value() -> None:
    assert [to_fixed(2.35, 1), to_fixed(0.05, 1), to_fixed(4.45, 1)] == ["2.4", "0.1", "4.5"]


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("", 0),
        (" 0x1A ", 26),
        ("Infinity", math.inf),
        (".5", 0.5),
        ("5.", 5),
        ("0b11", 3),
        ("00012", 12),
        ("\u00a012\ufeff", 12),
    ],
)
def test_query_text_converts_to_numbers_like_javascript(text: str, expected: float) -> None:
    assert string_to_number(text) == expected


@pytest.mark.parametrize("text", ["1_0", "+0x1", "-0x1", "0x-1", "1e", "abc", "nan"])
def test_text_javascript_cannot_read_is_not_a_number(text: str) -> None:
    assert math.isnan(string_to_number(text))


def test_math_round_rounds_halves_up() -> None:
    assert [js_round(2.5), js_round(-2.5), js_round(0.49999999999999994)] == [3, -2, 0]
    assert format_percent(0.125) == "13%"


def test_json_stringify_escapes_like_javascript() -> None:
    assert json_stringify({"a": -0.0, "b": 1e21, "c": "\u0001\u007f\ud800x", "d": [None, True]}) == (
        '{"a":0,"b":1e+21,"c":"\\u0001\u007f\\ud800x","d":[null,true]}'
    )


def test_hash_and_lengths_count_utf16_code_units() -> None:
    assert utf16_length("a😀") == 3
    assert fnv1a_hash("") == 0x811C9DC5
    assert fnv1a_hash("a") == 0xE40C292C


@pytest.mark.parametrize(
    ("value", "expected"),
    [
        (729 / 16, 3.8190850097688767),
        (729 / 124, 1.7713921664036212),
        (58425 / 2, 10.282351978847114),
        (1.0, 0.0),
        (0.5, -0.6931471805599453),
        (5e-324, -744.4400719213812),
    ],
)
def test_log_matches_the_fdlibm_port_in_v8(value: float, expected: float) -> None:
    assert js_log(value) == expected


def test_log_handles_the_edges_like_javascript() -> None:
    assert js_log(0.0) == -math.inf
    assert math.isnan(js_log(-1.0))
    assert js_log(math.inf) == math.inf
