import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { RecipeDetail } from "@/features/recipes/recipe-detail";
import { LocalUserDataStore } from "@/lib/user-data/local-store";
import { replaceUserDataStore } from "@/lib/user-data/queries";
import { ROLE_STORAGE_KEY } from "@/lib/user-data/role-store";
import { catalogResponse, stubApi } from "@/test/api-stub";
import { jsonResponse, recipeDetailFixture } from "@/test/fixtures";
import { renderWithProviders } from "@/test/render";

const RECIPE_PATH = `/api/recipes/${recipeDetailFixture.id}`;

function renderRecipePage() {
  renderWithProviders(<RecipeDetail id={String(recipeDetailFixture.id)} />);
}

describe("RecipeDetail", () => {
  beforeEach(() => {
    stubApi((call) => {
      if (call.path === RECIPE_PATH) {
        return jsonResponse(recipeDetailFixture);
      }
      return catalogResponse(call) ?? jsonResponse({ items: [] });
    });
  });

  afterEach(() => window.localStorage.clear());

  it("labels the data set's rating as the average", async () => {
    renderRecipePage();

    expect(await screen.findByRole("heading", { level: 1, name: recipeDetailFixture.name })).toBeInTheDocument();
    expect(screen.getByText("Average")).toBeInTheDocument();
  });

  it("asks a guest to switch to User before rating", async () => {
    renderRecipePage();

    expect(await screen.findByText("Switch to User to rate recipes.")).toBeInTheDocument();
    expect(screen.queryByRole("radio")).not.toBeInTheDocument();
  });

  it("saves the User's stars for the open recipe", async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(ROLE_STORAGE_KEY, "user");
    const store = new LocalUserDataStore(window.localStorage);
    replaceUserDataStore(store);
    renderRecipePage();
    const fourStars = await screen.findByRole("radio", { name: "4 stars" });
    await waitFor(() => expect(fourStars).toBeEnabled());

    await user.click(fourStars);

    expect(await screen.findByText("Saved: 4 of 5 stars.")).toBeInTheDocument();
    expect(await store.listRatings("user")).toMatchObject([
      { recipeId: recipeDetailFixture.id, recipeName: recipeDetailFixture.name, stars: 4 },
    ]);
  });
});
