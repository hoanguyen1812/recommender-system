import type { RecipeDetail, Relaxation } from "@/lib/api/schemas";

import { PREVIEW_RECIPES } from "./catalog";
import {
  buildChecks,
  feasibleFilter,
  NUTRIENT_UNITS,
  passesAll,
  type ConstraintCheck,
  type Constraints,
  type NutrientName,
  type RecipeFilter,
} from "./constraints";
import { formatQuantity } from "./text";

const MAX_SUGGESTIONS = 3;
const MAX_COMBINATIONS_PER_SIZE = 2000;
const BOUND_STEPS: Partial<Record<ConstraintCheck["group"], number>> = { duration: 5, kcal: 10, servings: 1 };
const DEFAULT_BOUND_STEP = 1;

interface RankedRelaxation {
  droppedExclusions: number;
  totalViolation: number;
  relaxation: Relaxation;
}

interface Loosening {
  constraints: Constraints;
  change: string;
}

function binomial(total: number, chosen: number): number {
  let result = 1;
  for (let index = 1; index <= chosen; index += 1) {
    result = (result * (total - chosen + index)) / index;
  }
  return result;
}

function combinations<T>(items: readonly T[], size: number): T[][] {
  if (size === 0) {
    return [[]];
  }
  const result: T[][] = [];
  items.forEach((item, index) => {
    for (const rest of combinations(items.slice(index + 1), size - 1)) {
      result.push([item, ...rest]);
    }
  });
  return result;
}

function violationOf(recipe: RecipeDetail, loosened: readonly ConstraintCheck[]): number {
  let total = 0;
  for (const check of loosened) {
    if (check.limit === null) {
      continue;
    }
    const value = check.limit.valueOf(recipe);
    if (value === null) {
      return Number.POSITIVE_INFINITY;
    }
    const scale = Math.abs(check.limit.bound) || 1;
    const gap = check.limit.kind === "max" ? value - check.limit.bound : check.limit.bound - value;
    total += Math.max(gap, 0) / scale;
  }
  return total;
}

function roundOutward(value: number, check: ConstraintCheck): number {
  const step = BOUND_STEPS[check.group] ?? DEFAULT_BOUND_STEP;
  return check.limit?.kind === "max" ? Math.ceil(value / step) * step : Math.floor(value / step) * step;
}

function dropCheck(constraints: Constraints, check: ConstraintCheck): Loosening {
  if (check.group === "excluded_ingredients") {
    const term = check.key.replace(/^exclude:/, "");
    const remaining = constraints.excludedIngredients.filter((item) => item !== term);
    return { constraints: { ...constraints, excludedIngredients: remaining }, change: `Allow ${term}` };
  }
  if (check.group === "category") {
    return { constraints: { ...constraints, categories: [] }, change: "Allow any category" };
  }
  if (check.group === "duration") {
    return { constraints: { ...constraints, maxDurationMinutes: null }, change: "Remove the time limit" };
  }
  if (check.group === "servings") {
    return { constraints: { ...constraints, minServings: null }, change: "Remove the servings requirement" };
  }
  const nutrient: NutrientName = check.group;
  const current = constraints[nutrient];
  if (check.limit?.kind === "min") {
    return {
      constraints: { ...constraints, [nutrient]: { minimum: null, maximum: current.maximum } },
      change: `Remove the ${nutrient} minimum`,
    };
  }
  return {
    constraints: { ...constraints, [nutrient]: { minimum: current.minimum, maximum: null } },
    change: `Remove the ${nutrient} maximum`,
  };
}

function withBound(constraints: Constraints, check: ConstraintCheck, newBound: number): Loosening {
  const old = formatQuantity(check.limit?.bound ?? 0);
  const next = formatQuantity(newBound);
  if (check.group === "duration") {
    return {
      constraints: { ...constraints, maxDurationMinutes: newBound },
      change: `Allow up to ${next} min (was ${old})`,
    };
  }
  if (check.group === "servings") {
    return {
      constraints: { ...constraints, minServings: Math.trunc(newBound) },
      change: `Accept recipes that serve ${next} (was ${old})`,
    };
  }
  const nutrient = check.group as NutrientName;
  const unit = NUTRIENT_UNITS[nutrient];
  const current = constraints[nutrient];
  if (check.limit?.kind === "max") {
    return {
      constraints: { ...constraints, [nutrient]: { minimum: current.minimum, maximum: newBound } },
      change: `Allow up to ${next} ${unit} per portion (was ${old})`,
    };
  }
  return {
    constraints: { ...constraints, [nutrient]: { minimum: newBound, maximum: current.maximum } },
    change: `Lower the minimum to ${next} ${unit} per portion (was ${old})`,
  };
}

function loosen(constraints: Constraints, check: ConstraintCheck, closest: readonly RecipeDetail[]): Loosening {
  const limit = check.limit;
  if (limit === null) {
    return dropCheck(constraints, check);
  }
  const values = closest.map((recipe) => limit.valueOf(recipe));
  if (values.some((value) => value === null)) {
    return dropCheck(constraints, check);
  }
  const known = values.filter((value): value is number => value !== null);
  const needed = limit.kind === "max" ? Math.max(...known) : Math.min(...known);
  return withBound(constraints, check, roundOutward(needed, check));
}

function countMatching(constraints: Constraints, allowed: RecipeFilter): number {
  const feasible = feasibleFilter(constraints);
  return PREVIEW_RECIPES.filter((recipe) => allowed(recipe) && feasible(recipe)).length;
}

function tryRelaxation(
  constraints: Constraints,
  checks: readonly ConstraintCheck[],
  loosened: readonly ConstraintCheck[],
  allowed: RecipeFilter,
  minResults: number,
): RankedRelaxation | null {
  const keptFilter = passesAll(checks.filter((check) => !loosened.includes(check)));
  const pool = PREVIEW_RECIPES.filter((recipe) => allowed(recipe) && keptFilter(recipe));
  if (pool.length < minResults) {
    return null;
  }
  const scored = pool.map((recipe) => ({ recipe, violation: violationOf(recipe, loosened) }));
  scored.sort((first, second) => first.violation - second.violation);
  const closest = scored.slice(0, minResults);
  let relaxed = constraints;
  const changes: string[] = [];
  for (const check of loosened) {
    const step = loosen(
      relaxed,
      check,
      closest.map((entry) => entry.recipe),
    );
    relaxed = step.constraints;
    changes.push(step.change);
  }
  const resultCount = countMatching(relaxed, allowed);
  if (resultCount < minResults) {
    return null;
  }
  return {
    droppedExclusions: loosened.filter((check) => check.group === "excluded_ingredients").length,
    totalViolation: closest.reduce((total, entry) => total + entry.violation, 0),
    relaxation: { changes, resultCount, constraints: relaxed },
  };
}

function compareRanked(first: RankedRelaxation, second: RankedRelaxation): number {
  return (
    first.droppedExclusions - second.droppedExclusions ||
    first.totalViolation - second.totalViolation ||
    second.relaxation.resultCount - first.relaxation.resultCount
  );
}

export function findRelaxations(constraints: Constraints, allowed: RecipeFilter, minResults: number): Relaxation[] {
  const checks = buildChecks(constraints);
  if (countMatching(constraints, allowed) >= minResults) {
    return [];
  }
  for (let size = 1; size <= checks.length; size += 1) {
    if (binomial(checks.length, size) > MAX_COMBINATIONS_PER_SIZE) {
      break;
    }
    const ranked = combinations(checks, size)
      .map((loosened) => tryRelaxation(constraints, checks, loosened, allowed, minResults))
      .filter((candidate): candidate is RankedRelaxation => candidate !== null);
    if (ranked.length > 0) {
      ranked.sort(compareRanked);
      return ranked.slice(0, MAX_SUGGESTIONS).map((candidate) => candidate.relaxation);
    }
  }
  return [];
}
