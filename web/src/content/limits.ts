import type { ConstraintValues } from "@/lib/api/schemas";
import { formatInteger } from "@/lib/format";

type Range = ConstraintValues["kcal"];
type NutrientKey = "kcal" | "protein" | "carbohydrates" | "fat";

interface NutrientCopy {
  name: string;
  limitName: string;
  unit: string;
}

const NUTRIENTS: Record<NutrientKey, NutrientCopy> = {
  kcal: { name: "Calories", limitName: "calorie", unit: "kcal" },
  protein: { name: "Protein", limitName: "protein", unit: "g" },
  carbohydrates: { name: "Carbs", limitName: "carb", unit: "g" },
  fat: { name: "Fat", limitName: "fat", unit: "g" },
};

const NUTRIENT_KEYS = Object.keys(NUTRIENTS) as NutrientKey[];

function amount(value: number, unit: string): string {
  return `${formatInteger(value)} ${unit}`;
}

function nutrientLabels(key: NutrientKey, range: Range): string[] {
  const { name, unit } = NUTRIENTS[key];
  const labels: string[] = [];
  if (range.minimum != null) {
    labels.push(`${name}: at least ${amount(range.minimum, unit)}`);
  }
  if (range.maximum != null) {
    labels.push(`${name}: no more than ${amount(range.maximum, unit)}`);
  }
  return labels;
}

const LISTED_EXCLUSIONS = 3;

function exclusionLabels(excluded: string[]): string[] {
  if (excluded.length === 0) {
    return [];
  }
  if (excluded.length <= LISTED_EXCLUSIONS) {
    return [`No ${excluded.join(", ")}`];
  }
  return [`Avoids ${formatInteger(excluded.length)} ingredients`];
}

export function appliedLimitLabels(values: ConstraintValues): string[] {
  const labels: string[] = [];
  if (values.maxDurationMinutes != null) {
    labels.push(`Ready in ${formatInteger(values.maxDurationMinutes)} min or less`);
  }
  for (const key of NUTRIENT_KEYS) {
    labels.push(...nutrientLabels(key, values[key]));
  }
  labels.push(...exclusionLabels(values.excludedIngredients ?? []));
  if (values.categories && values.categories.length > 0) {
    labels.push(`Dish type: ${values.categories.join(", ")}`);
  }
  if (values.minServings != null) {
    labels.push(`Serves at least ${formatInteger(values.minServings)}`);
  }
  return labels;
}

function nutrientChanges(key: NutrientKey, before: Range, after: Range): string[] {
  const { limitName, unit } = NUTRIENTS[key];
  const changes: string[] = [];
  if (before.maximum != null && after.maximum !== before.maximum) {
    changes.push(
      after.maximum == null
        ? `Remove the ${limitName} limit`
        : `Raise the ${limitName} limit to ${amount(after.maximum, unit)} (was ${amount(before.maximum, unit)})`,
    );
  }
  if (before.minimum != null && after.minimum !== before.minimum) {
    changes.push(
      after.minimum == null
        ? `Remove the ${limitName} minimum`
        : `Lower the ${limitName} minimum to ${amount(after.minimum, unit)} (was ${amount(before.minimum, unit)})`,
    );
  }
  return changes;
}

function durationChange(before: ConstraintValues, after: ConstraintValues): string[] {
  const was = before.maxDurationMinutes;
  const now = after.maxDurationMinutes;
  if (was == null || now === was) {
    return [];
  }
  if (now == null) {
    return ["Remove the time limit"];
  }
  return [`Raise the time limit to ${formatInteger(now)} min (was ${formatInteger(was)} min)`];
}

function exclusionChanges(before: ConstraintValues, after: ConstraintValues): string[] {
  const kept = new Set(after.excludedIngredients ?? []);
  return (before.excludedIngredients ?? [])
    .filter((ingredient) => !kept.has(ingredient))
    .map((ingredient) => `Allow ${ingredient}`);
}

function categoryChange(before: ConstraintValues, after: ConstraintValues): string[] {
  const hadCategories = (before.categories ?? []).length > 0;
  const hasCategories = (after.categories ?? []).length > 0;
  if (hadCategories && !hasCategories) {
    return ["Allow any dish type"];
  }
  return [];
}

function servingsChange(before: ConstraintValues, after: ConstraintValues): string[] {
  const was = before.minServings;
  const now = after.minServings;
  if (was == null || now === was) {
    return [];
  }
  if (now == null) {
    return ["Remove the servings requirement"];
  }
  return [`Accept recipes that serve ${formatInteger(now)} (was ${formatInteger(was)})`];
}

export function relaxationChanges(before: ConstraintValues, after: ConstraintValues): string[] {
  return [
    ...durationChange(before, after),
    ...NUTRIENT_KEYS.flatMap((key) => nutrientChanges(key, before[key], after[key])),
    ...exclusionChanges(before, after),
    ...categoryChange(before, after),
    ...servingsChange(before, after),
  ];
}

const SINGLE_LIMIT_REASON = "Meets your limit";

const REASON_REWRITES: [RegExp, string][] = [
  [/\(target ([^)]+)\)/, "(your goal: $1)"],
  [/^Free of everyone's exclusions \((\d+)\)$/, "Avoids all $1 ingredients people can't eat"],
  [/^Fits every member: lowest match (\d+%)$/, "Even the least keen person: $1 match"],
  [/apart from staples$/, "apart from basics"],
  [/^Also in (.+)$/, "Same dish type ($1)"],
];

function onlyDishTypeApplies(values: ConstraintValues): boolean {
  const labels = appliedLimitLabels(values);
  return labels.length === 1 && (values.categories ?? []).length > 0;
}

export function friendlyReason(reason: string, values: ConstraintValues, dishType: string): string {
  if (reason === SINGLE_LIMIT_REASON && onlyDishTypeApplies(values)) {
    return `One of your dish types (${dishType})`;
  }
  return REASON_REWRITES.reduce((text, [pattern, replacement]) => text.replace(pattern, replacement), reason);
}
