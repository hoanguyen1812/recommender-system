const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;
const MONDAY = 1;

export const DAYS_IN_WEEK = 7;

function parseIsoDate(value: string): Date | null {
  if (!ISO_DATE_PATTERN.test(value)) {
    return null;
  }
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    return null;
  }
  return date;
}

function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function isIsoDate(value: string): boolean {
  return parseIsoDate(value) !== null;
}

export function isMonday(value: string): boolean {
  return parseIsoDate(value)?.getUTCDay() === MONDAY;
}

export function addDays(value: string, days: number): string {
  const date = parseIsoDate(value);
  if (!date) {
    throw new Error(`Not a date: ${value}`);
  }
  return toIsoDate(new Date(date.getTime() + days * DAY_MS));
}

export function mondayOf(value: string): string {
  const date = parseIsoDate(value);
  if (!date) {
    throw new Error(`Not a date: ${value}`);
  }
  const daysSinceMonday = (date.getUTCDay() + DAYS_IN_WEEK - MONDAY) % DAYS_IN_WEEK;
  return addDays(value, -daysSinceMonday);
}

export function localToday(now: Date = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

export function thisMonday(now: Date = new Date()): string {
  return mondayOf(localToday(now));
}

export function nextMonday(now: Date = new Date()): string {
  return addDays(thisMonday(now), DAYS_IN_WEEK);
}

export function formatDayMonth(value: string): string {
  const date = parseIsoDate(value);
  if (!date) {
    return value;
  }
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
}
