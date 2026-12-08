const STAPLE_INGREDIENTS = new Set([
  "salt",
  "sea salt",
  "kosher salt",
  "water",
  "ice",
  "ice cube",
  "pepper",
  "black pepper",
  "ground pepper",
  "salt and pepper",
]);

const MAX_LISTED_NAMES = 3;

export function isStaple(ingredient: string): boolean {
  return STAPLE_INGREDIENTS.has(ingredient);
}

export function withoutStaples(ingredients: readonly string[]): string[] {
  return ingredients.filter((ingredient) => !isStaple(ingredient));
}

function escapeForPattern(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function wholeWordPattern(term: string): RegExp {
  const cleaned = escapeForPattern(term.trim().toLowerCase());
  return new RegExp(`(?<![a-z])${cleaned}(?:s|es)?(?![a-z])`);
}

export function countOf(count: number, noun: string): string {
  return count === 1 ? `${count} ${noun}` : `${count} ${noun}s`;
}

export function listed(names: readonly string[]): string {
  const shown = names.slice(0, MAX_LISTED_NAMES).join(", ");
  const hidden = names.length - MAX_LISTED_NAMES;
  return hidden > 0 ? `${shown} and ${hidden} more` : shown;
}

export function formatQuantity(value: number): string {
  const wholeNumber = Number.isInteger(value) || Math.abs(value) >= 100;
  return value.toLocaleString("en-US", {
    minimumFractionDigits: wholeNumber ? 0 : 1,
    maximumFractionDigits: wholeNumber ? 0 : 1,
  });
}

export function formatPercent(share: number): string {
  return `${Math.round(share * 100)}%`;
}

export function uniqueInOrder(values: Iterable<string>): string[] {
  return [...new Set(values)];
}
