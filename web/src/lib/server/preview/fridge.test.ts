import { describe, expect, it } from "vitest";

import type { RecipeDetail } from "@/lib/api/schemas";

import { findRecipe } from "./catalog";
import { PreviewError } from "./errors";
import { bucketFor, fitsDiet, fridgeRecommendations, naturalList } from "./fridge";
import { FRIDGE_WEIGHTS } from "./fridge-config";
import { covers, recipeMentions, resolveTerms, suggestCanonicalIngredients } from "./ingredient-matching";
import { fridgeRequestSchema } from "./requests";

const CHICKEN_FRIDGE = ["chicken", "rice", "onion", "garlic", "carrot", "soy sauce", "green onion", "broccoli"];
const BROCCOLI_CASSEROLE_ID = 1;

function recommend(body: Record<string, unknown>) {
  return fridgeRecommendations(fridgeRequestSchema.parse(body));
}

function allItems(body: Record<string, unknown>) {
  const { buckets } = recommend({ count: 50, ...body });
  return [...buckets.cookNow, ...buckets.almostThere, ...buckets.shoppingNeeded];
}

function recipe(id: number): RecipeDetail {
  const found = findRecipe(id);
  if (!found) {
    throw new Error(`Recipe ${id} is not in the preview sample`);
  }
  return found;
}

describe("ingredient matching", () => {
  it("resolves plurals, quantities, synonyms and fresh herbs to catalogue names", () => {
    const { resolved, unknown } = resolveTerms([
      "2 cups Tomatoes",
      "scallions",
      "fresh coriander",
      "chickpeas",
      "fresh basil",
      "quark",
    ]);
    expect(resolved.map((term) => term.canonical)).toEqual([
      "tomato",
      "green onion",
      "cilantro",
      "garbanzo bean",
      "basil",
    ]);
    expect(unknown).toEqual(["quark"]);
  });

  it("accepts a family name that only exists as variants", () => {
    expect(resolveTerms(["bell pepper"]).resolved[0].canonical).toBe("bell pepper");
    expect(covers("bell pepper", "red bell pepper")).toBe(true);
  });

  it("treats family members as interchangeable but keeps different things apart", () => {
    expect(covers("rice", "jasmine rice")).toBe(true);
    expect(covers("onion", "red onion")).toBe(true);
    expect(covers("onion", "green onion")).toBe(false);
    expect(covers("rice", "rice vinegar")).toBe(false);
  });

  it("finds a canonical ingredient by its alias", () => {
    expect(suggestCanonicalIngredients("scal", 5)[0]).toMatchObject({ name: "green onion", alias: "scallion" });
  });

  it("matches exclusions by name, family and whole word", () => {
    const casserole = recipe(BROCCOLI_CASSEROLE_ID);
    expect(recipeMentions(casserole, "broccoli")).toBe(true);
    expect(recipeMentions(casserole, "cheddar")).toBe(true);
    expect(recipeMentions(casserole, "peanut")).toBe(false);
  });
});

describe("fridge recommendations", () => {
  it("is deterministic", () => {
    expect(recommend({ ingredients: CHICKEN_FRIDGE })).toEqual(recommend({ ingredients: CHICKEN_FRIDGE }));
  });

  it("puts each recipe in the bucket for its number of missing ingredients", () => {
    const response = recommend({ ingredients: CHICKEN_FRIDGE });
    expect(response.counts.cookNow).toBeGreaterThan(0);
    expect(response.buckets.cookNow.every((item) => item.missing.length === 0)).toBe(true);
    const almost = response.buckets.almostThere;
    expect(almost.every((item) => item.missing.length >= 1 && item.missing.length <= 2)).toBe(true);
    expect(response.buckets.shoppingNeeded.every((item) => item.missing.length >= 3)).toBe(true);
    expect([0, 1, 2, 3, 7].map(bucketFor)).toEqual([
      "cook_now",
      "almost_there",
      "almost_there",
      "shopping_needed",
      "shopping_needed",
    ]);
  });

  it("reports have, need, match ratio and score consistently", () => {
    for (const item of allItems({ ingredients: CHICKEN_FRIDGE })) {
      expect(item.have).toBe(item.matched.length);
      expect(item.need).toBe(item.matched.length + item.missing.length);
      expect(item.matchRatio).toBeCloseTo(item.have / item.need);
      expect(item.have).toBeGreaterThan(0);
      expect(item.score).toBeGreaterThanOrEqual(0);
      expect(item.score).toBeLessThanOrEqual(1);
    }
  });

  it("never counts pantry staples or salt and water as missing", () => {
    const withStaples = allItems({ ingredients: ["egg"], pantryStaples: ["butter", "flour", "white sugar"] });
    const missing = withStaples.flatMap((item) => item.missing);
    for (const staple of ["butter", "flour", "white sugar", "salt", "water"]) {
      expect(missing).not.toContain(staple);
    }
    const withoutStaples = allItems({ ingredients: ["egg"], pantryStaples: [] }).flatMap((item) => item.missing);
    expect(withoutStaples).toContain("butter");
  });

  it("respects the missing-ingredient limit", () => {
    for (const maxMissing of [0, 1, 2]) {
      const items = allItems({ ingredients: CHICKEN_FRIDGE, maxMissing });
      expect(items.every((item) => item.missing.length <= maxMissing)).toBe(true);
    }
    const response = recommend({ ingredients: CHICKEN_FRIDGE, maxMissing: 0 });
    expect(response.counts.almostThere + response.counts.shoppingNeeded).toBe(0);
  });

  it("drops every recipe that contains an excluded ingredient, including by synonym", () => {
    const items = allItems({ ingredients: CHICKEN_FRIDGE, exclude: ["garlic", "scallion"] });
    expect(items.length).toBeGreaterThan(0);
    for (const item of items) {
      const ingredients = recipe(item.recipe.id).ingredients;
      expect(ingredients.some((name) => name.includes("garlic"))).toBe(false);
      expect(ingredients).not.toContain("green onion");
    }
  });

  it("applies the time, category and diet filters", () => {
    const items = allItems({
      ingredients: ["tomato", "onion", "garlic", "pasta"],
      filters: { maxDurationMinutes: 30, categories: ["Main", "Side"], diet: "vegetarian" },
    });
    expect(items.length).toBeGreaterThan(0);
    for (const item of items) {
      expect(item.recipe.durationMinutes).not.toBeNull();
      expect(item.recipe.durationMinutes ?? Number.POSITIVE_INFINITY).toBeLessThanOrEqual(30);
      expect(["Main", "Side"]).toContain(item.recipe.category);
      expect(fitsDiet(recipe(item.recipe.id), "vegetarian")).toBe(true);
    }
  });

  it("treats plant-based look-alikes as vegan and broth as meat", () => {
    const base = recipe(BROCCOLI_CASSEROLE_ID);
    expect(fitsDiet({ ...base, ingredients: ["peanut butter", "coconut milk", "eggplant"] }, "vegan")).toBe(true);
    expect(fitsDiet({ ...base, ingredients: ["chicken broth"] }, "vegetarian")).toBe(false);
  });

  it("sorts by the chosen order", () => {
    const quickest = allItems({ ingredients: CHICKEN_FRIDGE, sort: "quickest" }).filter(
      (item) => item.bucket === "almost_there",
    );
    const minutes = quickest.map((item) => item.recipe.durationMinutes ?? Number.POSITIVE_INFINITY);
    expect(minutes).toEqual([...minutes].sort((first, second) => first - second));
    const scores = recommend({ ingredients: CHICKEN_FRIDGE }).buckets.almostThere.map((item) => item.score);
    expect(scores).toEqual([...scores].sort((first, second) => second - first));
  });

  it("explains each result in plain words", () => {
    const [first] = recommend({ ingredients: CHICKEN_FRIDGE }).buckets.cookNow;
    expect(first.reasons[0]).toMatch(/^Uses your /);
    expect(first.reasons).toContain("You have everything you need.");
    expect(naturalList(["a", "b", "c"])).toBe("a, b and c");
    expect(naturalList(["a", "b", "c", "d", "e"])).toBe("a, b, c and 2 more");
  });

  it("suggests relaxations only when nothing matches", () => {
    const blocked = recommend({
      ingredients: ["chicken", "rice"],
      filters: { diet: "vegetarian", maxDurationMinutes: 10 },
      maxMissing: 0,
    });
    expect(blocked.counts).toEqual({ cookNow: 0, almostThere: 0, shoppingNeeded: 0 });
    expect(blocked.suggestions.length).toBeGreaterThan(0);
    expect(blocked.suggestions.every((suggestion) => suggestion.resultCount > 0)).toBe(true);
    expect(recommend({ ingredients: CHICKEN_FRIDGE }).suggestions).toEqual([]);
  });

  it("reports the scoring weights, which add up to 1", () => {
    expect(recommend({ ingredients: CHICKEN_FRIDGE }).scoring.weights).toEqual(FRIDGE_WEIGHTS);
    const total = Object.values(FRIDGE_WEIGHTS).reduce((sum, weight) => sum + weight, 0);
    expect(total).toBeCloseTo(1);
  });

  it("rejects a fridge with no known ingredient", () => {
    expect(() => recommend({ ingredients: ["quark", "salt"] })).toThrow(PreviewError);
  });
});
