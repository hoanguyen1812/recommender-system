import type {
  Diet,
  FridgeBucket,
  FridgeItem,
  FridgePatch,
  FridgeResponse,
  FridgeSort,
  FridgeSuggestion,
  FridgeWeights,
  IngredientResolution,
  RecipeDetail,
} from "@/lib/api/schemas";

import { DEFAULT_PORTION_GRAMS, PREVIEW_RECIPES, ratingQuality, recipeSummary } from "./catalog";
import { appliedConstraints, resolveConstraints } from "./constraints";
import { unprocessable } from "./errors";
import {
  ALMOST_THERE_MAX_MISSING,
  FRIDGE_WEIGHTS,
  MAX_REASONS,
  MAX_SUGGESTIONS,
  MISSING_CAP,
  NOT_VEGAN_WORDS,
  NOT_VEGETARIAN_WORDS,
  PLANT_BASED_EXCEPTIONS,
  QUICK_RECIPE_MINUTES,
} from "./fridge-config";
import { canonicalIngredients, coveringItem, recipeMentions, resolveTerms } from "./ingredient-matching";
import type { FridgeRequest } from "./requests";
import { countOf, isStaple, wholeWordPattern } from "./text";

const MAX_LISTED_NAMES = 3;

export interface FridgeSettings {
  fridge: string[];
  staples: string[];
  exclude: string[];
  diet: Diet | null;
  maxDurationMinutes: number | null;
  categories: string[];
  maxMissing: number | null;
}

interface RecipeMatch {
  recipe: RecipeDetail;
  matched: FridgeItem["matched"];
  missing: string[];
  staplesUsed: string[];
  need: number;
}

const DIET_WORDS: Record<Diet, readonly string[]> = {
  vegetarian: NOT_VEGETARIAN_WORDS,
  vegan: NOT_VEGAN_WORDS,
};

const DIET_PATTERNS: Record<Diet, RegExp[]> = {
  vegetarian: DIET_WORDS.vegetarian.map(wholeWordPattern),
  vegan: DIET_WORDS.vegan.map(wholeWordPattern),
};

function isPlantBasedException(ingredient: string): boolean {
  return PLANT_BASED_EXCEPTIONS.some((exception) => ingredient.includes(exception));
}

export function fitsDiet(recipe: RecipeDetail, diet: Diet | null): boolean {
  if (diet === null) {
    return true;
  }
  const patterns = DIET_PATTERNS[diet];
  return recipe.ingredients.every(
    (ingredient) => isPlantBasedException(ingredient) || !patterns.some((pattern) => pattern.test(ingredient)),
  );
}

function fitsTime(recipe: RecipeDetail, maxDurationMinutes: number | null): boolean {
  if (maxDurationMinutes === null) {
    return true;
  }
  return recipe.durationMinutes !== null && recipe.durationMinutes <= maxDurationMinutes;
}

function fitsCategory(recipe: RecipeDetail, categories: readonly string[]): boolean {
  return categories.length === 0 || categories.includes(recipe.category);
}

function avoidsExclusions(recipe: RecipeDetail, exclude: readonly string[]): boolean {
  return exclude.every((term) => !recipeMentions(recipe, term));
}

function passesHardFilters(recipe: RecipeDetail, settings: FridgeSettings): boolean {
  return (
    fitsTime(recipe, settings.maxDurationMinutes) &&
    fitsCategory(recipe, settings.categories) &&
    fitsDiet(recipe, settings.diet) &&
    avoidsExclusions(recipe, settings.exclude)
  );
}

function matchRecipe(recipe: RecipeDetail, settings: FridgeSettings): RecipeMatch | null {
  const matched: FridgeItem["matched"] = [];
  const missing: string[] = [];
  const staplesUsed: string[] = [];
  for (const name of canonicalIngredients(recipe)) {
    if (isStaple(name) || coveringItem(settings.staples, name) !== undefined) {
      staplesUsed.push(name);
      continue;
    }
    const fridgeItem = coveringItem(settings.fridge, name);
    if (fridgeItem === undefined) {
      missing.push(name);
    } else {
      matched.push({ name, via: fridgeItem === name ? null : fridgeItem });
    }
  }
  const need = matched.length + missing.length;
  if (matched.length === 0 || need === 0) {
    return null;
  }
  return { recipe, matched, missing, staplesUsed, need };
}

export function bucketFor(missingCount: number): FridgeBucket {
  if (missingCount === 0) {
    return "cook_now";
  }
  return missingCount <= ALMOST_THERE_MAX_MISSING ? "almost_there" : "shopping_needed";
}

function withinMissingLimit(missingCount: number, maxMissing: number | null): boolean {
  return maxMissing === null || missingCount <= maxMissing;
}

function scoreBreakdown(match: RecipeMatch, fridgeSize: number): FridgeWeights {
  const have = match.matched.length;
  return {
    coverage: have / match.need,
    fridgeShare: fridgeSize > 0 ? Math.min(1, have / fridgeSize) : 0,
    fewMissing: 1 - Math.min(match.missing.length, MISSING_CAP) / MISSING_CAP,
    quality: ratingQuality(match.recipe),
  };
}

function weightedScore(breakdown: FridgeWeights): number {
  return (
    FRIDGE_WEIGHTS.coverage * breakdown.coverage +
    FRIDGE_WEIGHTS.fridgeShare * breakdown.fridgeShare +
    FRIDGE_WEIGHTS.fewMissing * breakdown.fewMissing +
    FRIDGE_WEIGHTS.quality * breakdown.quality
  );
}

function fridgeItemsUsed(match: RecipeMatch, fridge: readonly string[]): string[] {
  const used = new Set(match.matched.map((entry) => entry.via ?? entry.name));
  return fridge.filter((item) => used.has(item));
}

export function naturalList(names: readonly string[]): string {
  const shown = names.slice(0, MAX_LISTED_NAMES);
  const hidden = names.length - shown.length;
  if (hidden > 0) {
    return `${shown.join(", ")} and ${hidden} more`;
  }
  if (shown.length <= 1) {
    return shown.join("");
  }
  return `${shown.slice(0, -1).join(", ")} and ${shown.at(-1)}`;
}

function missingReason(missing: readonly string[]): string {
  if (missing.length === 0) {
    return "You have everything you need.";
  }
  if (missing.length <= ALMOST_THERE_MAX_MISSING) {
    return `You only need to buy ${missing.join(" and ")}.`;
  }
  return `You need ${countOf(missing.length, "more ingredient")}: ${naturalList(missing)}.`;
}

function reasonsFor(match: RecipeMatch, fridge: readonly string[]): string[] {
  const reasons = [`Uses your ${naturalList(fridgeItemsUsed(match, fridge))}.`, missingReason(match.missing)];
  const swap = match.matched.find((entry) => entry.via !== null);
  if (swap?.via) {
    reasons.push(`Your ${swap.via} works for ${swap.name}.`);
  }
  const minutes = match.recipe.durationMinutes;
  if (minutes !== null && minutes <= QUICK_RECIPE_MINUTES) {
    reasons.push(`Ready in ${minutes} minutes.`);
  }
  return reasons.slice(0, MAX_REASONS);
}

function toFridgeItem(match: RecipeMatch, fridge: readonly string[]): FridgeItem {
  const breakdown = scoreBreakdown(match, fridge.length);
  return {
    recipe: recipeSummary(match.recipe, DEFAULT_PORTION_GRAMS),
    bucket: bucketFor(match.missing.length),
    matched: match.matched,
    missing: match.missing,
    staplesUsed: match.staplesUsed,
    have: match.matched.length,
    need: match.need,
    matchRatio: match.matched.length / match.need,
    score: weightedScore(breakdown),
    breakdown,
    reasons: reasonsFor(match, fridge),
  };
}

function ascendingWithUnknownLast(first: number | null, second: number | null): number {
  if (first === second) {
    return 0;
  }
  if (first === null) {
    return 1;
  }
  if (second === null) {
    return -1;
  }
  return first - second;
}

function negated(value: number | null): number | null {
  return value === null ? null : -value;
}

function tieBreak(first: FridgeItem, second: FridgeItem): number {
  return (
    first.missing.length - second.missing.length ||
    ascendingWithUnknownLast(negated(first.recipe.rating), negated(second.recipe.rating)) ||
    ascendingWithUnknownLast(first.recipe.durationMinutes, second.recipe.durationMinutes) ||
    first.recipe.id - second.recipe.id
  );
}

function byBestMatch(first: FridgeItem, second: FridgeItem): number {
  return second.score - first.score || tieBreak(first, second);
}

const COMPARATORS: Record<FridgeSort, (first: FridgeItem, second: FridgeItem) => number> = {
  best: byBestMatch,
  fewest_missing: (first, second) => first.missing.length - second.missing.length || byBestMatch(first, second),
  quickest: (first, second) =>
    ascendingWithUnknownLast(first.recipe.durationMinutes, second.recipe.durationMinutes) || byBestMatch(first, second),
  top_rated: (first, second) =>
    ascendingWithUnknownLast(negated(first.recipe.rating), negated(second.recipe.rating)) || byBestMatch(first, second),
};

export function rankFridge(settings: FridgeSettings, sort: FridgeSort = "best"): FridgeItem[] {
  const items: FridgeItem[] = [];
  for (const recipe of PREVIEW_RECIPES) {
    if (!passesHardFilters(recipe, settings)) {
      continue;
    }
    const match = matchRecipe(recipe, settings);
    if (match && withinMissingLimit(match.missing.length, settings.maxMissing)) {
      items.push(toFridgeItem(match, settings.fridge));
    }
  }
  return items.sort(COMPARATORS[sort]);
}

function applyPatch(settings: FridgeSettings, patch: FridgePatch): FridgeSettings {
  return {
    ...settings,
    maxMissing: patch.maxMissing === undefined ? settings.maxMissing : patch.maxMissing,
    maxDurationMinutes: patch.maxDurationMinutes === undefined ? settings.maxDurationMinutes : patch.maxDurationMinutes,
    diet: patch.diet === undefined ? settings.diet : patch.diet,
    categories: patch.categories ?? settings.categories,
    exclude: patch.exclude ?? settings.exclude,
  };
}

function nextMissingLimit(maxMissing: number): number | null {
  return maxMissing >= ALMOST_THERE_MAX_MISSING ? null : maxMissing + 1;
}

function missingLimitLabel(next: number | null): string {
  if (next === null) {
    return "Allow any number of missing ingredients";
  }
  return `Allow up to ${countOf(next, "missing ingredient")}`;
}

function candidateSuggestions(settings: FridgeSettings): Omit<FridgeSuggestion, "resultCount">[] {
  const candidates: Omit<FridgeSuggestion, "resultCount">[] = [];
  if (settings.maxMissing !== null) {
    const next = nextMissingLimit(settings.maxMissing);
    candidates.push({ kind: "allow_more_missing", label: missingLimitLabel(next), patch: { maxMissing: next } });
  }
  if (settings.maxDurationMinutes !== null) {
    const label = `Remove the ${settings.maxDurationMinutes}-minute limit`;
    candidates.push({ kind: "remove_filter", label, patch: { maxDurationMinutes: null } });
  }
  if (settings.diet !== null) {
    candidates.push({ kind: "remove_filter", label: `Remove the ${settings.diet} filter`, patch: { diet: null } });
  }
  if (settings.categories.length > 0) {
    candidates.push({ kind: "remove_filter", label: "Show every dish type", patch: { categories: [] } });
  }
  for (const term of settings.exclude) {
    candidates.push({
      kind: "remove_exclusion",
      label: `Allow ${term} (check it is safe for you)`,
      patch: { exclude: settings.exclude.filter((other) => other !== term) },
    });
  }
  return candidates;
}

export function relaxationSuggestions(settings: FridgeSettings): FridgeSuggestion[] {
  return candidateSuggestions(settings)
    .map((candidate) => ({ ...candidate, resultCount: rankFridge(applyPatch(settings, candidate.patch)).length }))
    .filter((suggestion) => suggestion.resultCount > 0)
    .slice(0, MAX_SUGGESTIONS);
}

function uniqueCleanTerms(terms: readonly string[]): string[] {
  return [...new Set(terms.map((term) => term.trim().toLowerCase()).filter((term) => term.length > 0))];
}

function unknownIngredientsMessage(unknown: readonly string[]): string {
  if (unknown.length > 0) {
    return `We couldn't find these ingredients: ${unknown.join(", ")}. Try another name.`;
  }
  return "Add at least one ingredient other than salt, pepper or water.";
}

function appliedFor(settings: FridgeSettings) {
  const constraints = resolveConstraints({
    maxDurationMinutes: settings.maxDurationMinutes,
    excludedIngredients: settings.exclude,
    categories: settings.categories,
  });
  const applied = appliedConstraints(constraints);
  const labels = [...applied.labels];
  if (settings.diet !== null) {
    labels.push(`${settings.diet} (approximate)`);
  }
  if (settings.maxMissing !== null) {
    labels.push(missingLimitAppliedLabel(settings.maxMissing));
  }
  return { values: applied.values, labels };
}

function missingLimitAppliedLabel(maxMissing: number): string {
  if (maxMissing === 0) {
    return "nothing missing";
  }
  return `at most ${countOf(maxMissing, "missing ingredient")}`;
}

function groupByBucket(items: readonly FridgeItem[]): Record<FridgeBucket, FridgeItem[]> {
  const groups: Record<FridgeBucket, FridgeItem[]> = { cook_now: [], almost_there: [], shopping_needed: [] };
  for (const item of items) {
    groups[item.bucket].push(item);
  }
  return groups;
}

export function fridgeSettingsFrom(request: FridgeRequest): {
  settings: FridgeSettings;
  resolution: IngredientResolution;
} {
  const resolution = resolveTerms(request.ingredients);
  const fridge = resolution.resolved.map((term) => term.canonical).filter((name) => !isStaple(name));
  if (fridge.length === 0) {
    throw unprocessable("unknown_ingredients", unknownIngredientsMessage(resolution.unknown));
  }
  const staples = resolveTerms(request.pantryStaples).resolved.map((term) => term.canonical);
  return {
    resolution,
    settings: {
      fridge,
      staples,
      exclude: uniqueCleanTerms(request.exclude),
      diet: request.filters.diet ?? null,
      maxDurationMinutes: request.filters.maxDurationMinutes ?? null,
      categories: [...request.filters.categories],
      maxMissing: request.maxMissing,
    },
  };
}

export function fridgeRecommendations(request: FridgeRequest): FridgeResponse {
  const { settings, resolution } = fridgeSettingsFrom(request);
  const groups = groupByBucket(rankFridge(settings, request.sort));
  const total = groups.cook_now.length + groups.almost_there.length + groups.shopping_needed.length;
  return {
    fridge: { resolved: resolution.resolved, unknown: resolution.unknown, staples: settings.staples },
    counts: {
      cookNow: groups.cook_now.length,
      almostThere: groups.almost_there.length,
      shoppingNeeded: groups.shopping_needed.length,
    },
    buckets: {
      cookNow: groups.cook_now.slice(0, request.count),
      almostThere: groups.almost_there.slice(0, request.count),
      shoppingNeeded: groups.shopping_needed.slice(0, request.count),
    },
    applied: appliedFor(settings),
    suggestions: total === 0 ? relaxationSuggestions(settings) : [],
    scoring: { weights: FRIDGE_WEIGHTS },
  };
}

export function resolveIngredientTerms(request: { terms: string[] }): IngredientResolution {
  return resolveTerms(request.terms);
}
