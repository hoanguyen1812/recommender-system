import re
from datetime import date, timedelta

DAYS_IN_WEEK = 7
ISO_DATE_PATTERN = re.compile(r"[0-9]{4}-[0-9]{2}-[0-9]{2}")
SHORT_MONTH_NAMES = ("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sept", "Oct", "Nov", "Dec")


def parse_iso_date(value: str) -> date | None:
    if not ISO_DATE_PATTERN.fullmatch(value):
        return None
    try:
        return date.fromisoformat(value)
    except ValueError:
        return None


def is_monday(value: str) -> bool:
    parsed = parse_iso_date(value)
    return parsed is not None and parsed.weekday() == 0


def add_days(value: str, days: int) -> str:
    parsed = parse_iso_date(value)
    if parsed is None:
        raise ValueError(f"Not a date: {value}")
    return (parsed + timedelta(days=days)).isoformat()


def format_day_month(value: str) -> str:
    parsed = parse_iso_date(value)
    if parsed is None:
        return value
    return f"{parsed.day} {SHORT_MONTH_NAMES[parsed.month - 1]}"
