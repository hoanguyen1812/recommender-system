import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { CompareView } from "@/features/compare/compare-view";
import type { PantryRequest } from "@/lib/api/requests";
import { catalogResponse, stubApi } from "@/test/api-stub";
import { jsonResponse, pantryResponseFixture, recipeNamed } from "@/test/fixtures";
import { renderWithProviders } from "@/test/render";

const RECIPES_BY_ALGORITHM: Record<string, [number, string][]> = {
  content_based: [
    [1, "Shared Stir Fry"],
    [2, "Broccoli Bake"],
  ],
  content_tfidf: [
    [1, "Shared Stir Fry"],
    [3, "Rice Bowl"],
  ],
  top_rated: [[4, "Perfect Pie"]],
};

function pantryResponseFor(request: PantryRequest) {
  const recipes = RECIPES_BY_ALGORITHM[request.algorithm ?? ""] ?? [];
  const template = pantryResponseFixture.items[0];
  return {
    ...pantryResponseFixture,
    items: recipes.map(([id, name]) => ({ ...template, recipe: recipeNamed(id, name) })),
  };
}

describe("CompareView", () => {
  it("highlights the recipes that more than one algorithm returns", async () => {
    stubApi((call) => catalogResponse(call) ?? jsonResponse(pantryResponseFor(call.body as PantryRequest)));
    renderWithProviders(<CompareView />);

    expect(await screen.findByText("1 recipe appears in more than one list. It is highlighted.")).toBeInTheDocument();
    expect(screen.getAllByText("In 2 lists")).toHaveLength(3);
    expect(screen.getByText("None of these are picked by another method")).toBeInTheDocument();
    expect(screen.getByText("Perfect Pie")).toBeInTheDocument();
  });
});
