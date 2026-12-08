import { describe, expect, it } from "vitest";

import { algorithmsFor } from "@/components/forms/method-select";
import { limitFromPosition, sliderPosition } from "@/components/forms/limit-slider";
import { breakdownLabel } from "@/content/labels";
import { sortShoppingList } from "@/components/recipes/shopping-list";
import type { Algorithm } from "@/lib/api/schemas";

describe("limit slider positions", () => {
  it("puts no limit at the chosen end of the track", () => {
    expect(sliderPosition(null, 10, 180, "max")).toBe(180);
    expect(sliderPosition(null, 0, 60, "min")).toBe(0);
    expect(sliderPosition(500, 10, 180, "max")).toBe(180);
    expect(sliderPosition(45, 10, 180, "max")).toBe(45);
  });

  it("reads the no-limit end back as null", () => {
    expect(limitFromPosition(180, 10, 180, "max")).toBeNull();
    expect(limitFromPosition(0, 0, 60, "min")).toBeNull();
    expect(limitFromPosition(30, 0, 60, "min")).toBe(30);
    expect(limitFromPosition(10, 10, 180, "max")).toBe(10);
  });
});

describe("algorithmsFor", () => {
  it("keeps only algorithms for the use case", () => {
    const algorithms: Algorithm[] = [
      { id: "kb", name: "KB", family: "knowledge_based", description: "", useCases: ["weekly_plan"] },
      { id: "cb", name: "CB", family: "content_based", description: "", useCases: ["pantry", "similar"] },
    ];
    expect(algorithmsFor(algorithms, "pantry").map((algorithm) => algorithm.id)).toEqual(["cb"]);
  });
});

describe("breakdownLabel", () => {
  it("names known parts and spaces out unknown ones", () => {
    expect(breakdownLabel("pantry_share")).toBe("Your ingredients used");
    expect(breakdownLabel("new_part")).toBe("new part");
  });
});

describe("sortShoppingList", () => {
  it("puts ingredients used in more dishes first, then sorts by name", () => {
    const sorted = sortShoppingList([
      { ingredient: "onion", recipeIds: [1] },
      { ingredient: "garlic", recipeIds: [1, 2, 3] },
      { ingredient: "basil", recipeIds: [1] },
      { ingredient: "egg", recipeIds: [1, 2] },
    ]);
    expect(sorted.map((item) => item.ingredient)).toEqual(["garlic", "egg", "basil", "onion"]);
  });
});
