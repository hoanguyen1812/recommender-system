import { describe, expect, it } from "vitest";

import { listCountsByRecipe, overlapSummary, sharedRecipeCount, sharedWithOthers } from "@/features/compare/overlap";

describe("compare overlap", () => {
  it("counts each recipe once per list", () => {
    const counts = listCountsByRecipe([
      [1, 2, 2],
      [2, 3],
      [3, 4],
    ]);
    expect(Object.fromEntries(counts)).toEqual({ 1: 1, 2: 2, 3: 2, 4: 1 });
    expect(sharedRecipeCount([[1, 2], [2, 3], [3]])).toBe(2);
  });

  it("words the summary for none, one and many", () => {
    expect(overlapSummary(0)).toBe("No recipe appears in more than one list.");
    expect(overlapSummary(1)).toBe("1 recipe appears in more than one list. It is highlighted.");
    expect(overlapSummary(3)).toBe("3 recipes appear in more than one list. They are highlighted.");
  });

  it("counts how many of one list another list also has", () => {
    const lists = [[1, 2, 3], [2, 3, 4], [9]];
    expect(sharedWithOthers(lists, 0)).toBe(2);
    expect(sharedWithOthers(lists, 2)).toBe(0);
  });
});
