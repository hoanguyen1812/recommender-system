import math
import re
from collections.abc import Iterable
from decimal import ROUND_HALF_UP, Decimal, localcontext

import pyuca

JS_WHITESPACE = "\t\n\v\f\r \u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff"
JS_WHITESPACE_RUN = re.compile(f"[{JS_WHITESPACE}]+")

LARGEST_PLAIN_NUMBER = 1e21
SMALLEST_PLAIN_EXPONENT = -6
LARGEST_SAFE_INTEGER = 2**53
UINT32_MASK = 0xFFFFFFFF

DECIMAL_LITERAL = re.compile(r"[+-]?(?:[0-9]+\.?[0-9]*|\.[0-9]+)(?:[eE][+-]?[0-9]+)?")
RADIX_LITERALS = {"0x": 16, "0X": 16, "0o": 8, "0O": 8, "0b": 2, "0B": 2}
RADIX_DIGITS = {16: re.compile("[0-9a-fA-F]+"), 8: re.compile("[0-7]+"), 2: re.compile("[01]+")}
DECIMAL_PRECISION = 1200
INFINITY_LITERALS = {"Infinity": math.inf, "+Infinity": math.inf, "-Infinity": -math.inf}

_collator = pyuca.Collator()


def js_trim(text: str) -> str:
    return text.strip(JS_WHITESPACE)


def js_split_on_whitespace(text: str) -> list[str]:
    return JS_WHITESPACE_RUN.split(text)


def collapse_whitespace(text: str) -> str:
    return JS_WHITESPACE_RUN.sub(" ", text)


def utf16_length(text: str) -> int:
    return len(text.encode("utf-16-le", "surrogatepass")) // 2


def utf16_code_units(text: str) -> list[int]:
    encoded = text.encode("utf-16-le", "surrogatepass")
    return [int.from_bytes(encoded[index : index + 2], "little") for index in range(0, len(encoded), 2)]


def utf16_sort_key(text: str) -> bytes:
    return text.encode("utf-16-be", "surrogatepass")


def locale_sort_key(text: str) -> tuple[int, ...]:
    return _collator.sort_key(text)


def js_sum(values: Iterable[float]) -> float:
    total = 0
    for value in values:
        total += value
    return total


def js_round(value: float) -> float:
    rounded_down = math.floor(value)
    if value - rounded_down >= 0.5:
        return rounded_down + 1
    return rounded_down


def shortest_digits(value: float) -> tuple[str, int]:
    _sign, digits, exponent = Decimal(repr(value)).as_tuple()
    text = "".join(str(digit) for digit in digits).rstrip("0") or "0"
    point_position = len(digits) + exponent
    return text, point_position


def float_to_js_string(value: float) -> str:
    if math.isnan(value):
        return "NaN"
    if math.isinf(value):
        return "Infinity" if value > 0 else "-Infinity"
    if value == 0:
        return "0"
    sign = "-" if value < 0 else ""
    digits, point = shortest_digits(abs(value))
    return sign + place_decimal_point(digits, point)


def place_decimal_point(digits: str, point: int) -> str:
    count = len(digits)
    if count <= point <= 21:
        return digits + "0" * (point - count)
    if 0 < point <= 21:
        return f"{digits[:point]}.{digits[point:]}"
    if SMALLEST_PLAIN_EXPONENT < point <= 0:
        return "0." + "0" * -point + digits
    exponent = point - 1
    exponent_sign = "+" if exponent >= 0 else "-"
    mantissa = digits[0] if count == 1 else f"{digits[0]}.{digits[1:]}"
    return f"{mantissa}e{exponent_sign}{abs(exponent)}"


def js_string(value: float | int) -> str:
    if isinstance(value, bool):
        return "true" if value else "false"
    if isinstance(value, int) and abs(value) < LARGEST_PLAIN_NUMBER:
        return str(value)
    return float_to_js_string(float(value))


def js_number(value: int | float) -> int | float:
    if isinstance(value, int) and abs(value) > LARGEST_SAFE_INTEGER:
        return float(value)
    return value


def rounded_decimal(exact: Decimal, fraction_digits: int) -> Decimal:
    step = Decimal(1).scaleb(-fraction_digits)
    with localcontext(prec=DECIMAL_PRECISION):
        return exact.quantize(step, rounding=ROUND_HALF_UP)


def to_fixed(value: float, fraction_digits: int) -> str:
    sign = "-" if value < 0 else ""
    rounded = rounded_decimal(Decimal(abs(value)), fraction_digits)
    return f"{sign}{rounded:f}"


def to_locale_string(value: float, fraction_digits: int) -> str:
    sign = "-" if math.copysign(1, value) < 0 else ""
    rounded = rounded_decimal(Decimal(repr(abs(float(value)))), fraction_digits)
    return f"{sign}{rounded:,f}"


def string_to_number(text: str) -> float:
    trimmed = js_trim(text)
    if trimmed == "":
        return 0
    if trimmed in INFINITY_LITERALS:
        return INFINITY_LITERALS[trimmed]
    radix = RADIX_LITERALS.get(trimmed[:2])
    if radix is not None:
        return radix_literal_value(trimmed[2:], radix)
    if DECIMAL_LITERAL.fullmatch(trimmed):
        return float(trimmed)
    return math.nan


def radix_literal_value(digits: str, radix: int) -> float:
    if not RADIX_DIGITS[radix].fullmatch(digits):
        return math.nan
    return js_number(int(digits, radix))


def fnv1a_hash(text: str) -> int:
    hash_value = 0x811C9DC5
    for unit in utf16_code_units(text):
        hash_value ^= unit
        hash_value = (hash_value * 0x01000193) & UINT32_MASK
    return hash_value


JSON_ESCAPES = {'"': '\\"', "\\": "\\\\", "\b": "\\b", "\f": "\\f", "\n": "\\n", "\r": "\\r", "\t": "\\t"}


def json_string(text: str) -> str:
    parts = ['"']
    for character in text:
        parts.append(json_character(character))
    parts.append('"')
    return "".join(parts)


def json_character(character: str) -> str:
    if character in JSON_ESCAPES:
        return JSON_ESCAPES[character]
    code = ord(character)
    if code < 0x20 or 0xD800 <= code <= 0xDFFF:
        return f"\\u{code:04x}"
    return character


def json_stringify(value: object) -> str:
    if value is None:
        return "null"
    if isinstance(value, bool):
        return "true" if value else "false"
    if isinstance(value, int | float):
        return json_number(value)
    if isinstance(value, str):
        return json_string(value)
    if isinstance(value, dict):
        members = (f"{json_string(key)}:{json_stringify(item)}" for key, item in value.items())
        return "{" + ",".join(members) + "}"
    if isinstance(value, list | tuple):
        return "[" + ",".join(json_stringify(item) for item in value) + "]"
    raise TypeError(f"Cannot stringify {type(value).__name__}")


def json_number(value: int | float) -> str:
    if isinstance(value, float) and not math.isfinite(value):
        return "null"
    return js_string(value)
