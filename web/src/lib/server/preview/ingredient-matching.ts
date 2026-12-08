import type { RecipeDetail } from "@/lib/api/schemas";
import { cleanIngredientText, ingredientCandidates } from "@/lib/ingredients/normalise";
import { INGREDIENT_FAMILIES, SYNONYM_GROUPS } from "@/lib/ingredients/rules";

import { PREVIEW_RECIPES } from "./catalog";
import { isStaple, wholeWordPattern } from "./text";

const FRESH_PREFIX = "fresh ";

export interface ResolvedTerm {
  input: string;
  canonical: string;
}

export interface TermResolution {
  resolved: ResolvedTerm[];
  unknown: string[];
}

export interface CanonicalSuggestion {
  name: string;
  recipeCount: number;
  alias?: string;
}

function buildAliasMap(): Map<string, string> {
  const aliases = new Map<string, string>();
  for (const [canonical, ...others] of SYNONYM_GROUPS) {
    for (const alias of others) {
      aliases.set(alias, canonical);
    }
  }
  return aliases;
}

const ALIAS_TO_CANONICAL = buildAliasMap();

function countRawNames(): Set<string> {
  return new Set(PREVIEW_RECIPES.flatMap((recipe) => recipe.ingredients.map(cleanIngredientText)));
}

const RAW_NAMES = countRawNames();

function withAlias(name: string): string {
  return ALIAS_TO_CANONICAL.get(name) ?? name;
}

export function canonicalCatalogName(raw: string): string {
  const cleaned = withAlias(cleanIngredientText(raw));
  if (cleaned.startsWith(FRESH_PREFIX)) {
    const plain = cleaned.slice(FRESH_PREFIX.length);
    if (RAW_NAMES.has(plain) || ALIAS_TO_CANONICAL.has(plain)) {
      return withAlias(plain);
    }
  }
  return cleaned;
}

function buildFamilyIndex(): Map<string, string> {
  const familyOf = new Map<string, string>();
  for (const members of INGREDIENT_FAMILIES) {
    const familyName = members[0];
    for (const member of members) {
      familyOf.set(withAlias(member), familyName);
    }
  }
  return familyOf;
}

const FAMILY_OF = buildFamilyIndex();

const CANONICAL_BY_RECIPE = new Map(
  PREVIEW_RECIPES.map((recipe) => [recipe.id, [...new Set(recipe.ingredients.map(canonicalCatalogName))]]),
);

export function canonicalIngredients(recipe: RecipeDetail): string[] {
  return CANONICAL_BY_RECIPE.get(recipe.id) ?? [...new Set(recipe.ingredients.map(canonicalCatalogName))];
}

function countCanonicalUsage(): Map<string, number> {
  const counts = new Map<string, number>();
  for (const names of CANONICAL_BY_RECIPE.values()) {
    for (const name of names) {
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }
  }
  return counts;
}

const CANONICAL_USAGE = countCanonicalUsage();

function familyRecipeCount(familyName: string): number {
  let count = 0;
  for (const names of CANONICAL_BY_RECIPE.values()) {
    if (names.some((name) => FAMILY_OF.get(name) === familyName)) {
      count += 1;
    }
  }
  return count;
}

function buildSuggestionPool(): CanonicalSuggestion[] {
  const pool: CanonicalSuggestion[] = [...CANONICAL_USAGE.entries()]
    .filter(([name]) => !isStaple(name))
    .map(([name, recipeCount]) => ({ name, recipeCount }));
  const familyNames = new Set(FAMILY_OF.values());
  for (const familyName of familyNames) {
    if (!CANONICAL_USAGE.has(familyName)) {
      pool.push({ name: familyName, recipeCount: familyRecipeCount(familyName) });
    }
  }
  return pool
    .filter((suggestion) => suggestion.recipeCount > 0)
    .sort((first, second) => second.recipeCount - first.recipeCount || first.name.localeCompare(second.name));
}

const SUGGESTION_POOL = buildSuggestionPool();
const RECIPE_COUNT_BY_NAME = new Map(SUGGESTION_POOL.map((suggestion) => [suggestion.name, suggestion.recipeCount]));

export function isKnownIngredient(name: string): boolean {
  return CANONICAL_USAGE.has(name) || FAMILY_OF.has(name);
}

export function resolveTerm(term: string): string | null {
  for (const candidate of ingredientCandidates(term)) {
    const canonical = canonicalCatalogName(candidate);
    if (isKnownIngredient(canonical)) {
      return canonical;
    }
    const fresh = `${FRESH_PREFIX}${canonical}`;
    if (CANONICAL_USAGE.has(fresh)) {
      return fresh;
    }
  }
  return null;
}

export function resolveTerms(terms: readonly string[]): TermResolution {
  const resolution: TermResolution = { resolved: [], unknown: [] };
  const seen = new Set<string>();
  for (const term of terms) {
    const input = cleanIngredientText(term);
    const canonical = resolveTerm(term);
    if (canonical === null) {
      if (input && !resolution.unknown.includes(input)) {
        resolution.unknown.push(input);
      }
      continue;
    }
    if (!seen.has(canonical)) {
      seen.add(canonical);
      resolution.resolved.push({ input, canonical });
    }
  }
  return resolution;
}

export function familyOf(name: string): string | undefined {
  return FAMILY_OF.get(name);
}

export function covers(available: string, needed: string): boolean {
  if (available === needed) {
    return true;
  }
  const family = FAMILY_OF.get(available);
  return family !== undefined && family === FAMILY_OF.get(needed);
}

export function coveringItem(available: readonly string[], needed: string): string | undefined {
  return available.find((item) => item === needed) ?? available.find((item) => covers(item, needed));
}

export function recipeMentions(recipe: RecipeDetail, term: string): boolean {
  const canonical = resolveTerm(term);
  if (canonical !== null && canonicalIngredients(recipe).some((name) => covers(canonical, name))) {
    return true;
  }
  const pattern = wholeWordPattern(cleanIngredientText(term));
  return recipe.ingredients.some((ingredient) => pattern.test(ingredient));
}

function aliasMatches(term: string): CanonicalSuggestion[] {
  const matches: CanonicalSuggestion[] = [];
  for (const [alias, canonical] of ALIAS_TO_CANONICAL) {
    const recipeCount = RECIPE_COUNT_BY_NAME.get(canonical);
    if (alias.startsWith(term) && recipeCount !== undefined) {
      matches.push({ name: canonical, recipeCount, alias });
    }
  }
  return matches;
}

export function suggestCanonicalIngredients(search: string, limit: number): CanonicalSuggestion[] {
  const term = cleanIngredientText(search);
  if (!term) {
    return SUGGESTION_POOL.slice(0, limit);
  }
  const starts = SUGGESTION_POOL.filter((suggestion) => suggestion.name.startsWith(term));
  const contains = SUGGESTION_POOL.filter(
    (suggestion) => suggestion.name.includes(term) && !suggestion.name.startsWith(term),
  );
  const byAlias = aliasMatches(term);
  const merged: CanonicalSuggestion[] = [];
  for (const suggestion of [...starts, ...byAlias, ...contains]) {
    if (!merged.some((existing) => existing.name === suggestion.name)) {
      merged.push(suggestion);
    }
  }
  return merged.slice(0, limit);
}
