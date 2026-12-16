import type { Constraints } from "@/lib/api/requests";
import type { ConstraintValues } from "@/lib/api/schemas";

const DEFAULT_PORTION_GRAMS = 300;

export interface Limits {
  portionGrams: number;
  maxDurationMinutes: number | null;
  maxKcal: number | null;
  minProtein: number | null;
  maxCarbohydrates: number | null;
  maxFat: number | null;
  excludedIngredients: string[];
}

export const NO_LIMITS: Limits = {
  portionGrams: DEFAULT_PORTION_GRAMS,
  maxDurationMinutes: null,
  maxKcal: null,
  minProtein: null,
  maxCarbohydrates: null,
  maxFat: null,
  excludedIngredients: [],
};

export function constraintsFrom(limits: Limits): Constraints {
  return {
    portionGrams: limits.portionGrams,
    maxDurationMinutes: limits.maxDurationMinutes,
    kcal: { maximum: limits.maxKcal },
    protein: { minimum: limits.minProtein },
    carbohydrates: { maximum: limits.maxCarbohydrates },
    fat: { maximum: limits.maxFat },
    excludedIngredients: limits.excludedIngredients,
  };
}

export function limitsFrom(values: ConstraintValues, current: Limits): Limits {
  return {
    portionGrams: values.portionGrams ?? current.portionGrams,
    maxDurationMinutes: values.maxDurationMinutes ?? null,
    maxKcal: values.kcal.maximum ?? null,
    minProtein: values.protein.minimum ?? null,
    maxCarbohydrates: values.carbohydrates.maximum ?? null,
    maxFat: values.fat.maximum ?? null,
    excludedIngredients: values.excludedIngredients ?? current.excludedIngredients,
  };
}
