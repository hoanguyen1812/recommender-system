import { describe, expect, it } from "vitest";

import { appliedLimitLabels, friendlyReason, relaxationChanges } from "@/content/limits";
import { noLimits } from "@/test/fixtures";

describe("appliedLimitLabels", () => {
  it("describes each limit in plain words", () => {
    const labels = appliedLimitLabels({
      ...noLimits,
      maxDurationMinutes: 30,
      kcal: { maximum: 700 },
      protein: { minimum: 30 },
      excludedIngredients: ["peanut"],
      categories: ["Main", "Salad"],
    });
    expect(labels).toEqual([
      "Ready in 30 min or less",
      "Calories: no more than 700 kcal",
      "Protein: at least 30 g",
      "No peanut",
      "Dish type: Main, Salad",
    ]);
  });

  it("lists up to three avoided ingredients and counts the rest", () => {
    expect(appliedLimitLabels({ ...noLimits, excludedIngredients: ["nut", "milk"] })).toEqual(["No nut, milk"]);
    expect(appliedLimitLabels({ ...noLimits, excludedIngredients: ["a", "b", "c", "d"] })).toEqual([
      "Avoids 4 ingredients",
    ]);
  });

  it("returns nothing when there are no limits", () => {
    expect(appliedLimitLabels(noLimits)).toEqual([]);
  });
});

describe("relaxationChanges", () => {
  const current = {
    ...noLimits,
    maxDurationMinutes: 30,
    kcal: { maximum: 700 },
    protein: { minimum: 30 },
    excludedIngredients: ["peanut"],
    categories: ["Main"],
  };

  it("names a removed limit by what it limits", () => {
    expect(relaxationChanges(current, { ...current, kcal: {} })).toEqual(["Remove the calorie limit"]);
    expect(relaxationChanges(current, { ...current, categories: [] })).toEqual(["Allow any dish type"]);
    expect(relaxationChanges(current, { ...current, excludedIngredients: [] })).toEqual(["Allow peanut"]);
  });

  it("says what a loosened limit changes to", () => {
    expect(relaxationChanges(current, { ...current, maxDurationMinutes: 45, protein: { minimum: 25 } })).toEqual([
      "Raise the time limit to 45 min (was 30 min)",
      "Lower the protein minimum to 25 g (was 30 g)",
    ]);
  });
});

describe("friendlyReason", () => {
  it("names the dish type when it is the only limit", () => {
    const values = { ...noLimits, categories: ["Main", "Salad"] };
    expect(friendlyReason("Meets your limit", values, "Main")).toBe("One of your dish types (Main)");
  });

  it("rewrites group and pantry wording", () => {
    expect(friendlyReason("Free of everyone's exclusions (11)", noLimits, "Main")).toBe(
      "Avoids all 11 ingredients people can't eat",
    );
    expect(friendlyReason("Fits every member: lowest match 39%", noLimits, "Main")).toBe(
      "Even the least keen person: 39% match",
    );
    expect(friendlyReason("Also in Main", noLimits, "Main")).toBe("Same dish type (Main)");
  });

  it("calls a target a goal", () => {
    expect(friendlyReason("620 kcal per portion (target 600)", noLimits, "Main")).toBe(
      "620 kcal per portion (your goal: 600)",
    );
  });
});
