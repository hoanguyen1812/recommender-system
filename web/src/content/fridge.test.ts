import { describe, expect, it } from "vitest";

import { fridgeRecommendations } from "@/lib/server/preview/fridge";
import { resolveTerms } from "@/lib/server/preview/ingredient-matching";
import { fridgeRequestSchema } from "@/lib/server/preview/requests";

import { EXAMPLE_FRIDGES, QUICK_ADD_GROUPS } from "./fridge";

describe("fridge content", () => {
  it.each(EXAMPLE_FRIDGES)("every ingredient in the $label example is known", (example) => {
    expect(resolveTerms(example.ingredients).unknown).toEqual([]);
  });

  it.each(QUICK_ADD_GROUPS)("every quick-add ingredient in $label is known", (group) => {
    expect(resolveTerms(group.ingredients).unknown).toEqual([]);
  });

  it.each(EXAMPLE_FRIDGES)("the $label example has recipes to cook now", (example) => {
    const response = fridgeRecommendations(fridgeRequestSchema.parse({ ingredients: example.ingredients }));
    expect(response.counts.cookNow).toBeGreaterThan(0);
  });
});
