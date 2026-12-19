import json
import math
import re
from datetime import UTC, datetime
from typing import Any

MAX_SAFE_INTEGER = 2**53 - 1

JS_WHITESPACE = (
    "\t\n\v\f\r \u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a"
    "\u2028\u2029\u202f\u205f\u3000\ufeff"
)

DECIMAL_NUMBER = re.compile(r"[+-]?(?:[0-9]+\.?[0-9]*|\.[0-9]+)(?:[eE][+-]?[0-9]+)?")
PREFIXED_INTEGER = re.compile(r"0(?:[xX][0-9a-fA-F]+|[oO][0-7]+|[bB][01]+)")
INFINITY = re.compile(r"[+-]?Infinity")


def js_trim(text: str) -> str:
    return text.strip(JS_WHITESPACE)


def utf16_units(text: str) -> bytes:
    return text.encode("utf-16-be", errors="surrogatepass")


def utf16_length(text: str) -> int:
    return len(utf16_units(text)) // 2


def utf16_prefix(text: str, max_units: int) -> str:
    prefix = []
    used_units = 0
    for character in text:
        character_units = utf16_length(character)
        if used_units + character_units > max_units:
            break
        prefix.append(character)
        used_units += character_units
    return "".join(prefix)


def js_sorted(values: set[str] | list[str]) -> list[str]:
    return sorted(values, key=utf16_units)


def with_js_numbers(value: Any) -> Any:
    if isinstance(value, float) and value.is_integer() and abs(value) <= MAX_SAFE_INTEGER:
        return int(value)
    if isinstance(value, dict):
        return {key: with_js_numbers(item) for key, item in value.items()}
    if isinstance(value, list | tuple):
        return [with_js_numbers(item) for item in value]
    return value


def refuse_non_finite_number(name: str) -> Any:
    raise ValueError(f"{name} is not valid JSON")


def parse_json_text(text: str) -> Any:
    return with_js_numbers(json.loads(text, parse_constant=refuse_non_finite_number))


def json_text(value: Any) -> str:
    return json.dumps(with_js_numbers(value), ensure_ascii=False, separators=(",", ":"), allow_nan=False)


def js_number(text: str) -> int | float:
    trimmed = js_trim(text)
    if trimmed == "":
        return 0
    if PREFIXED_INTEGER.fullmatch(trimmed):
        return int(trimmed, 0)
    if INFINITY.fullmatch(trimmed):
        return -math.inf if trimmed.startswith("-") else math.inf
    if DECIMAL_NUMBER.fullmatch(trimmed):
        return with_js_numbers(float(trimmed))
    return math.nan


def iso_timestamp(moment: datetime) -> str:
    in_utc = moment.astimezone(UTC) if moment.tzinfo else moment.replace(tzinfo=UTC)
    return in_utc.isoformat(timespec="milliseconds").replace("+00:00", "Z")
