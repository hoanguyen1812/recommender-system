import type { RecipeDetail } from "@/lib/api/schemas";

import { DEFAULT_PORTION_GRAMS, perPortion, PREVIEW_RECIPES } from "./catalog";
import type { ConstraintsInput } from "./requests";
import { formatQuantity, wholeWordPattern } from "./text";

export type NutrientName = "kcal" | "protein" | "carbohydrates" | "fat";

export const NUTRIENT_NAMES: readonly NutrientName[] = ["kcal", "protein", "carbohydrates", "fat"];

export const NUTRIENT_UNITS: Record<NutrientName, string> = {
  kcal: "kcal",
  protein: "g protein",
  carbohydrates: "g carbohydrates",
  fat: "g fat",
};

export interface NumericRange {
  minimum: number | null;
  maximum: number | null;
}

export interface Constraints {
  portionGrams: number;
  maxDurationMinutes: number | null;
  kcal: NumericRange;
  protein: NumericRange;
  carbohydrates: NumericRange;
  fat: NumericRange;
  excludedIngredients: string[];
  categories: string[];
  minServings: number | null;
}

type CheckGroup = NutrientName | "duration" | "excluded_ingredients" | "category" | "servings";
export type BoundKind = "min" | "max";

export interface NumericLimit {
  bound: number;
  kind: BoundKind;
  valueOf: (recipe: RecipeDetail) => number | null;
}

export interface ConstraintCheck {
  key: string;
  group: CheckGroup;
  label: string;
  passes: (recipe: RecipeDetail) => boolean;
  limit: NumericLimit | null;
}

export type RecipeFilter = (recipe: RecipeDetail) => boolean;

function rangeFrom(input: { minimum?: number | null; maximum?: number | null } | undefined): NumericRange {
  return { minimum: input?.minimum ?? null, maximum: input?.maximum ?? null };
}

function cleanedTerms(terms: readonly string[] | undefined): string[] {
  const cleaned = (terms ?? []).map((term) => term.trim().toLowerCase()).filter((term) => term.length > 0);
  return [...new Set(cleaned)];
}

export function resolveConstraints(input: ConstraintsInput | undefined, defaultCategories: string[] = []): Constraints {
  return {
    portionGrams: input?.portionGrams || DEFAULT_PORTION_GRAMS,
    maxDurationMinutes: input?.maxDurationMinutes ?? null,
    kcal: rangeFrom(input?.kcal),
    protein: rangeFrom(input?.protein),
    carbohydrates: rangeFrom(input?.carbohydrates),
    fat: rangeFrom(input?.fat),
    excludedIngredients: cleanedTerms(input?.excludedIngredients),
    categories: input?.categories == null ? [...defaultCategories] : [...input.categories],
    minServings: input?.minServings ?? null,
  };
}

function numericCheck(key: string, group: CheckGroup, label: string, limit: NumericLimit): ConstraintCheck {
  const passes = (recipe: RecipeDetail) => {
    const value = limit.valueOf(recipe);
    if (value === null) {
      return false;
    }
    return limit.kind === "min" ? value >= limit.bound : value <= limit.bound;
  };
  return { key, group, label, passes, limit };
}

function durationChecks(constraints: Constraints): ConstraintCheck[] {
  const limit = constraints.maxDurationMinutes;
  if (limit === null) {
    return [];
  }
  return [
    numericCheck("duration_max", "duration", `ready in ${formatQuantity(limit)} min or less`, {
      bound: limit,
      kind: "max",
      valueOf: (recipe) => recipe.durationMinutes,
    }),
  ];
}

function nutrientChecks(constraints: Constraints, nutrient: NutrientName): ConstraintCheck[] {
  const range = constraints[nutrient];
  const unit = NUTRIENT_UNITS[nutrient];
  const valueOf = (recipe: RecipeDetail) => perPortion(recipe, constraints.portionGrams)[nutrient];
  const checks: ConstraintCheck[] = [];
  if (range.minimum !== null) {
    const label = `at least ${formatQuantity(range.minimum)} ${unit} per portion`;
    checks.push(numericCheck(`${nutrient}_min`, nutrient, label, { bound: range.minimum, kind: "min", valueOf }));
  }
  if (range.maximum !== null) {
    const label = `at most ${formatQuantity(range.maximum)} ${unit} per portion`;
    checks.push(numericCheck(`${nutrient}_max`, nutrient, label, { bound: range.maximum, kind: "max", valueOf }));
  }
  return checks;
}

export function containsIngredient(recipe: RecipeDetail, term: string): boolean {
  const pattern = wholeWordPattern(term);
  return recipe.ingredients.some((ingredient) => pattern.test(ingredient));
}

function exclusionChecks(constraints: Constraints): ConstraintCheck[] {
  return constraints.excludedIngredients.map((term) => ({
    key: `exclude:${term}`,
    group: "excluded_ingredients",
    label: `no ${term}`,
    passes: (recipe: RecipeDetail) => !containsIngredient(recipe, term),
    limit: null,
  }));
}

function categoryChecks(constraints: Constraints): ConstraintCheck[] {
  if (constraints.categories.length === 0) {
    return [];
  }
  const allowed = new Set(constraints.categories);
  return [
    {
      key: "category",
      group: "category",
      label: `category is ${constraints.categories.join(", ")}`,
      passes: (recipe: RecipeDetail) => allowed.has(recipe.category),
      limit: null,
    },
  ];
}

function servingsChecks(constraints: Constraints): ConstraintCheck[] {
  const minimum = constraints.minServings;
  if (minimum === null) {
    return [];
  }
  return [
    numericCheck("servings_min", "servings", `serves at least ${minimum}`, {
      bound: minimum,
      kind: "min",
      valueOf: (recipe) => recipe.servings,
    }),
  ];
}

export function buildChecks(constraints: Constraints): ConstraintCheck[] {
  return [
    ...durationChecks(constraints),
    ...NUTRIENT_NAMES.flatMap((nutrient) => nutrientChecks(constraints, nutrient)),
    ...exclusionChecks(constraints),
    ...categoryChecks(constraints),
    ...servingsChecks(constraints),
  ];
}

export function passesAll(checks: readonly ConstraintCheck[]): RecipeFilter {
  return (recipe) => checks.every((check) => check.passes(recipe));
}

export function feasibleFilter(constraints: Constraints): RecipeFilter {
  return passesAll(buildChecks(constraints));
}

export function candidateRecipes(constraints: Constraints, allowed: RecipeFilter): RecipeDetail[] {
  const feasible = feasibleFilter(constraints);
  return PREVIEW_RECIPES.filter((recipe) => allowed(recipe) && feasible(recipe));
}

export function countLimits(constraints: Constraints): number {
  return buildChecks(constraints).length;
}

export function appliedConstraints(constraints: Constraints) {
  return { values: constraints, labels: buildChecks(constraints).map((check) => check.label) };
}

export const ALLOW_EVERY_RECIPE: RecipeFilter = () => true;

export function allowAllExcept(recipeId: number | null): RecipeFilter {
  return (recipe) => recipe.id !== recipeId;
}
