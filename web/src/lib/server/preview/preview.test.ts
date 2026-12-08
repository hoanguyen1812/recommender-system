import { describe, expect, it } from "vitest";

import { findRecipe, nonStapleIngredients, perPortion } from "./catalog";
import { bucketCounts, catalogStats, listRecipes, suggestIngredients } from "./catalog-queries";
import { containsIngredient, resolveConstraints } from "./constraints";
import { PreviewError } from "./errors";
import { groupPlan, weeklyPlan } from "./planners";
import { constraintSearch, pantryRecommendations, similarRecipes } from "./recommendations";
import {
  constraintSearchRequestSchema,
  groupPlanRequestSchema,
  pantryRequestSchema,
  recipeListParamsSchema,
  similarParamsSchema,
  weeklyPlanRequestSchema,
} from "./requests";
import { formatQuantity, listed } from "./text";

const LASAGNA_ID = 135599;

const busyWeekday = {
  constraints: {
    maxDurationMinutes: 30,
    kcal: { maximum: 700 },
    protein: { minimum: 30 },
    categories: ["Main", "Soup & Stew", "Salad"],
  },
  targets: { protein: 40 },
};

function expectPreviewError(action: () => unknown, code: string) {
  try {
    action();
  } catch (error) {
    expect(error).toBeInstanceOf(PreviewError);
    expect((error as PreviewError).code).toBe(code);
    return;
  }
  throw new Error(`Expected a ${code} error`);
}

describe("text helpers", () => {
  it("lists at most three names", () => {
    expect(listed(["a", "b"])).toBe("a, b");
    expect(listed(["a", "b", "c", "d", "e"])).toBe("a, b, c and 2 more");
  });

  it("formats quantities like the recommendation service", () => {
    expect(formatQuantity(35.24)).toBe("35.2");
    expect(formatQuantity(40)).toBe("40");
    expect(formatQuantity(1234.5)).toBe("1,235");
  });
});

describe("pantry recommendations", () => {
  const request = pantryRequestSchema.parse({ ingredients: ["chicken", "broccoli", "garlic", "rice", "salt", "zzz"] });
  const response = pantryRecommendations(request);

  it("splits typed words into ingredients, unknown words and basics", () => {
    expect(response.resolvedIngredients).toEqual(["chicken", "broccoli", "garlic", "rice"]);
    expect(response.unknownIngredients).toEqual(["zzz"]);
    expect(response.ignoredStaples).toEqual(["salt"]);
  });

  it("returns ten suggestions, best first, that use some of the ingredients", () => {
    expect(response.items).toHaveLength(10);
    const scores = response.items.map((item) => item.score);
    expect([...scores].sort((first, second) => second - first)).toEqual(scores);
    expect(response.items[0].matchedIngredients.length).toBeGreaterThan(0);
    expect(response.items[0].reasons[0]).toMatch(/^Uses \d+ of your 4 ingredients: /);
  });

  it("rejects a list with no known ingredient", () => {
    const unknownOnly = pantryRequestSchema.parse({ ingredients: ["zzz"] });
    expectPreviewError(() => pantryRecommendations(unknownOnly), "unknown_ingredients");
  });

  it("rejects a method that cannot answer this question", () => {
    const wrongMethod = pantryRequestSchema.parse({ ingredients: ["egg"], algorithm: "knowledge_based" });
    expectPreviewError(() => pantryRecommendations(wrongMethod), "unsupported_use_case");
  });

  it("respects excluded ingredients", () => {
    const withExclusion = pantryRequestSchema.parse({
      ingredients: ["chicken", "rice"],
      constraints: { excludedIngredients: ["garlic"] },
    });
    for (const item of pantryRecommendations(withExclusion).items) {
      expect(containsIngredient(findRecipe(item.recipe.id)!, "garlic")).toBe(false);
    }
  });
});

describe("constraint search", () => {
  it("returns only recipes that meet every limit", () => {
    const response = constraintSearch(constraintSearchRequestSchema.parse({ ...busyWeekday, k: 10 }));
    expect(response.items.length).toBeGreaterThan(0);
    expect(response.applied.labels).toContain("ready in 30 min or less");
    for (const item of response.items) {
      expect(item.recipe.durationMinutes).not.toBeNull();
      expect(item.recipe.durationMinutes!).toBeLessThanOrEqual(30);
      expect(item.recipe.perPortion.kcal).toBeLessThanOrEqual(700);
      expect(item.recipe.perPortion.protein).toBeGreaterThanOrEqual(30);
      expect(item.reasons[0]).toBe("Meets all 4 of your limits");
    }
  });

  it("offers changes that each find enough recipes when nothing fits", () => {
    const impossible = {
      ...busyWeekday,
      constraints: { ...busyWeekday.constraints, maxDurationMinutes: 10, categories: ["Salad"] },
      k: 5,
    };
    const response = constraintSearch(constraintSearchRequestSchema.parse(impossible));
    expect(response.relaxations.length).toBeGreaterThan(0);
    for (const relaxation of response.relaxations) {
      expect(relaxation.resultCount).toBeGreaterThanOrEqual(5);
      expect(relaxation.changes.length).toBeGreaterThan(0);
    }
  });
});

describe("similar recipes", () => {
  it("leaves out the recipe itself and explains shared ingredients", () => {
    const response = similarRecipes(LASAGNA_ID, similarParamsSchema.parse({ k: 5 }));
    expect(response.seed.name).toBe("Lasagna");
    expect(response.items.map((item) => item.recipe.id)).not.toContain(LASAGNA_ID);
    expect(response.items[0].reasons[0]).toMatch(/^Shares \d+ ingredients? with Lasagna/);
  });

  it("answers not found for an unknown recipe", () => {
    expectPreviewError(() => similarRecipes(-1, similarParamsSchema.parse({})), "not_found");
  });
});

describe("weekly plan", () => {
  it("plans distinct meals within the limits and one shopping list", () => {
    const plan = weeklyPlan(weeklyPlanRequestSchema.parse({ ...busyWeekday, meals: 5 }));
    expect(plan.meals).toHaveLength(5);
    expect(new Set(plan.meals.map((meal) => meal.recipe.name)).size).toBe(5);
    const mentioned = plan.meals.flatMap((meal) => nonStapleIngredients(findRecipe(meal.recipe.id)!));
    expect(plan.shoppingList.map((item) => item.ingredient).sort()).toEqual([...new Set(mentioned)].sort());
  });

  it("shares more ingredients when reuse is turned up", () => {
    const off = weeklyPlan(weeklyPlanRequestSchema.parse({ ...busyWeekday, overlapWeight: 0 }));
    const high = weeklyPlan(weeklyPlanRequestSchema.parse({ ...busyWeekday, overlapWeight: 1 }));
    expect(high.sharedIngredientRatio).toBeGreaterThanOrEqual(off.sharedIngredientRatio);
  });
});

describe("group plan", () => {
  const request = groupPlanRequestSchema.parse({
    members: [
      { name: "Alex", excludedIngredients: ["nut", "peanut"] },
      { name: "Sam", excludedIngredients: ["milk", "cheese", "butter"] },
      { name: "Kim", likedIngredient: "chicken" },
      { name: "Lee", likedRecipeId: LASAGNA_ID },
    ],
    groupSize: 4,
    constraints: { maxDurationMinutes: 120 },
  });
  const plan = groupPlan(request);

  it("avoids everyone's exclusions", () => {
    expect(plan.combinedExclusions).toEqual(["nut", "peanut", "milk", "cheese", "butter"]);
    for (const dish of plan.dishes) {
      const recipe = findRecipe(dish.recipe.id)!;
      for (const term of plan.combinedExclusions) {
        expect(containsIngredient(recipe, term)).toBe(false);
      }
    }
  });

  it("scores each member with a preference and scales servings", () => {
    expect(plan.dishes).toHaveLength(3);
    for (const dish of plan.dishes) {
      expect(Object.keys(dish.memberScores)).toEqual(["Kim", "Lee"]);
      expect(dish.servingsScale * dish.recipe.servings).toBeGreaterThanOrEqual(4);
    }
  });
});

describe("catalog queries", () => {
  it("puts exact name matches first", () => {
    const page = listRecipes(recipeListParamsSchema.parse({ search: "lasagna", pageSize: "3" }));
    expect(page.items[0].name).toBe("Lasagna");
    expect(page.total).toBeGreaterThan(3);
  });

  it("suggests ingredients that start with the typed text first", () => {
    const suggestions = suggestIngredients({ search: "chick", limit: 5 });
    expect(suggestions.length).toBeGreaterThan(0);
    expect(suggestions[0].name.startsWith("chick")).toBe(true);
  });

  it("counts values into buckets that include their upper edge", () => {
    expect(bucketCounts([10, 15, 16, null], [15, 30], ["low", "mid", "high"])).toEqual([
      { label: "low", count: 2 },
      { label: "mid", count: 1 },
      { label: "high", count: 0 },
      { label: "Not given", count: 1 },
    ]);
  });

  it("describes the sample in the stats", () => {
    const stats = catalogStats();
    expect(stats.kpis.recipes).toBeGreaterThan(500);
    expect(stats.topIngredients).toHaveLength(15);
    expect(stats.topIngredients.map((bucket) => bucket.label)).not.toContain("salt");
  });

  it("scales nutrition to the portion size", () => {
    const recipe = findRecipe(LASAGNA_ID)!;
    expect(perPortion(recipe, 200).kcal).toBeCloseTo(recipe.perHundredGrams.kcal * 2);
    expect(resolveConstraints(undefined).portionGrams).toBe(300);
  });
});
