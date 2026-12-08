import { parsePythonStringList } from "./python-literals.ts";

export const MAX_PLAUSIBLE_DURATION_MINUTES = 1440;

const DIRECTION_SEPARATOR = "<br>";
const WRAPPING_QUOTES = new Set(["'", '"']);
const NAMED_ENTITIES = new Map([
  ["amp", "&"],
  ["lt", "<"],
  ["gt", ">"],
  ["quot", '"'],
  ["apos", "'"],
  ["nbsp", "\u00a0"],
]);
const ENTITY = /&(#[0-9]+|#[xX][0-9a-fA-F]+|[a-zA-Z]+);/g;
const PYTHON_SPACE_CLASS =
  "\\t\\n\\v\\f\\r\\u001c-\\u001f \\u0085\\u00a0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000";
const PYTHON_WHITESPACE = new RegExp(`^[${PYTHON_SPACE_CLASS}]+|[${PYTHON_SPACE_CLASS}]+$`, "g");

export interface CleanIngredients {
  names: string[];
  rawNames: string[];
  mergedEntries: number;
}

function decodeEntity(entity: string, body: string): string {
  if (body.startsWith("#x") || body.startsWith("#X")) {
    return String.fromCodePoint(Number.parseInt(body.slice(2), 16));
  }
  if (body.startsWith("#")) {
    return String.fromCodePoint(Number.parseInt(body.slice(1), 10));
  }
  return NAMED_ENTITIES.get(body) ?? entity;
}

export function unescapeHtml(text: string): string {
  return text.replace(ENTITY, decodeEntity);
}

export function pythonStrip(text: string): string {
  return text.replace(PYTHON_WHITESPACE, "");
}

export function cleanName(rawName: string): string {
  return pythonStrip(unescapeHtml(rawName));
}

export function stripWrappingQuotes(text: string): string {
  const stripped = pythonStrip(unescapeHtml(text));
  const first = stripped[0];
  const hasWrappingQuotes = stripped.length >= 2 && first === stripped.at(-1) && WRAPPING_QUOTES.has(first);
  return hasWrappingQuotes ? pythonStrip(stripped.slice(1, -1)) : stripped;
}

export function splitDirections(directions: string): string[] {
  return unescapeHtml(directions)
    .split(DIRECTION_SEPARATOR)
    .map(pythonStrip)
    .filter((step) => step.length > 0);
}

export function cleanIngredients(serialized: string): CleanIngredients {
  const rawEntries = parsePythonStringList(serialized);
  const names: string[] = [];
  const rawNames: string[] = [];
  for (const rawEntry of rawEntries) {
    const name = pythonStrip(rawEntry).toLowerCase();
    if (name.length > 0 && !names.includes(name)) {
      names.push(name);
      rawNames.push(rawEntry);
    }
  }
  return { names, rawNames, mergedEntries: rawEntries.length - names.length };
}

export function cleanDuration(rawMinutes: number | null): number | null {
  if (rawMinutes === null || rawMinutes > MAX_PLAUSIBLE_DURATION_MINUTES) {
    return null;
  }
  return rawMinutes;
}
