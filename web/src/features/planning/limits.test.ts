import { describe, expect, it } from "vitest";

import { constraintsFrom, limitsFrom, NO_LIMITS } from "@/features/planning/limits";
import type { ConstraintValues } from "@/lib/api/schemas";

describe("limits", () => {
  it("turns limits into API constraints with open ends as null", () => {
    const constraints = constraintsFrom({ ...NO_LIMITS, maxKcal: 700, minProtein: 30 });
    expect(constraints.kcal).toEqual({ maximum: 700 });
    expect(constraints.protein).toEqual({ minimum: 30 });
    expect(constraints.fat).toEqual({ maximum: null });
    expect(constraints.portionGrams).toBe(300);
    expect(constraints.categories).toEqual(["Main", "Soup & Stew", "Salad"]);
  });

  it("reads a relaxation back into limits and keeps what it leaves out", () => {
    const relaxed: ConstraintValues = {
      maxDurationMinutes: 45,
      kcal: { maximum: 800 },
      protein: { minimum: null },
      carbohydrates: {},
      fat: {},
    };
    const current = { ...NO_LIMITS, excludedIngredients: ["peanut"], minProtein: 40 };
    const limits = limitsFrom(relaxed, current);
    expect(limits.maxDurationMinutes).toBe(45);
    expect(limits.maxKcal).toBe(800);
    expect(limits.minProtein).toBeNull();
    expect(limits.excludedIngredients).toEqual(["peanut"]);
    expect(limits.categories).toEqual(NO_LIMITS.categories);
  });

  it("round-trips through constraints", () => {
    const limits = { ...NO_LIMITS, maxDurationMinutes: 30, maxCarbohydrates: 50, excludedIngredients: ["egg"] };
    const constraints = constraintsFrom(limits);
    const values: ConstraintValues = {
      ...constraints,
      kcal: constraints.kcal ?? {},
      protein: constraints.protein ?? {},
      carbohydrates: constraints.carbohydrates ?? {},
      fat: constraints.fat ?? {},
    };
    expect(limitsFrom(values, NO_LIMITS)).toEqual(limits);
  });
});
