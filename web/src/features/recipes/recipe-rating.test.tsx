import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { USER_DATA_ERRORS } from "@/content/roles";
import { LocalUserDataStore } from "@/lib/user-data/local-store";
import { replaceUserDataStore } from "@/lib/user-data/queries";
import { ROLE_STORAGE_KEY } from "@/lib/user-data/role-store";
import type { RecipeRating as SavedRating } from "@/lib/user-data/schemas";
import { UserDataError } from "@/lib/user-data/store";
import { renderWithProviders } from "@/test/render";

import { RecipeRating } from "./recipe-rating";

afterEach(() => window.localStorage.clear());

const OMELETTE = { recipeId: 42, recipeName: "Omelette" };

class FailingRatingStore extends LocalUserDataStore {
  async rateRecipe(): Promise<SavedRating> {
    throw new UserDataError("storage_unavailable", "offline");
  }
}

function installStore(store: LocalUserDataStore): LocalUserDataStore {
  replaceUserDataStore(store);
  return store;
}

async function signInAsUser(stars?: number): Promise<LocalUserDataStore> {
  window.localStorage.setItem(ROLE_STORAGE_KEY, "user");
  const store = installStore(new LocalUserDataStore(window.localStorage));
  if (stars !== undefined) {
    await store.rateRecipe("user", { ...OMELETTE, stars });
  }
  return store;
}

function star(stars: number): HTMLInputElement {
  const name = stars === 1 ? "1 star" : `${stars} stars`;
  return screen.getByRole("radio", { name });
}

async function waitForStars(): Promise<void> {
  await waitFor(() => expect(star(1)).toBeEnabled());
}

describe("RecipeRating", () => {
  it("asks a guest to switch to User, then shows the stars", async () => {
    const user = userEvent.setup();
    renderWithProviders(<RecipeRating {...OMELETTE} />);

    expect(screen.getByText("Switch to User to rate recipes.")).toBeInTheDocument();
    expect(screen.queryByRole("radio")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Switch to User" }));
    await waitForStars();
    expect(screen.getByRole("group", { name: "Your rating" })).toBeInTheDocument();
    expect(screen.getAllByRole("radio")).toHaveLength(5);
  });

  it("saves a click at once and announces it", async () => {
    const user = userEvent.setup();
    const store = await signInAsUser();
    renderWithProviders(<RecipeRating {...OMELETTE} />);
    await waitForStars();

    await user.click(star(4));

    expect(star(4)).toBeChecked();
    expect(await screen.findByText("Saved: 4 of 5 stars.")).toHaveAttribute("aria-live", "polite");
    expect((await store.listRatings("user")).map((saved) => saved.stars)).toEqual([4]);
    expect(
      screen.getByText("Saved for your role. Later versions use your stars to suggest recipes you'll like."),
    ).toBeInTheDocument();
  });

  it("shows a rating saved earlier", async () => {
    await signInAsUser(3);
    renderWithProviders(<RecipeRating {...OMELETTE} />);

    await waitFor(() => expect(star(3)).toBeChecked());
    expect(screen.getByRole("button", { name: "Clear" })).toBeInTheDocument();
  });

  it("clears a rating and moves focus back to the stars", async () => {
    const user = userEvent.setup();
    const store = await signInAsUser(3);
    renderWithProviders(<RecipeRating {...OMELETTE} />);
    await waitFor(() => expect(star(3)).toBeChecked());

    await user.click(screen.getByRole("button", { name: "Clear" }));

    expect(await screen.findByText("Rating cleared.")).toBeInTheDocument();
    expect(screen.getAllByRole("radio").some((radio) => (radio as HTMLInputElement).checked)).toBe(false);
    expect(screen.queryByRole("button", { name: "Clear" })).not.toBeInTheDocument();
    expect(star(1)).toHaveFocus();
    expect(await store.listRatings("user")).toEqual([]);
  });

  it("goes back to the saved stars and explains when saving fails", async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(ROLE_STORAGE_KEY, "user");
    await new LocalUserDataStore(window.localStorage).rateRecipe("user", { ...OMELETTE, stars: 2 });
    installStore(new FailingRatingStore(window.localStorage));
    renderWithProviders(<RecipeRating {...OMELETTE} />);
    await waitFor(() => expect(star(2)).toBeChecked());

    await user.click(star(5));

    expect(await screen.findByText(USER_DATA_ERRORS.storage_unavailable)).toBeInTheDocument();
    expect(star(2)).toBeChecked();
    expect(star(5)).not.toBeChecked();
  });

  it("saves once after the arrow keys stop moving", async () => {
    const user = userEvent.setup();
    const store = await signInAsUser(1);
    const rateRecipe = vi.spyOn(store, "rateRecipe");
    renderWithProviders(<RecipeRating {...OMELETTE} />);
    await waitFor(() => expect(star(1)).toBeChecked());

    star(1).focus();
    await user.keyboard("{ArrowRight}{ArrowRight}{ArrowRight}");

    expect(star(4)).toBeChecked();
    expect(rateRecipe).not.toHaveBeenCalled();
    expect(await screen.findByText("Saved: 4 of 5 stars.", {}, { timeout: 2000 })).toBeInTheDocument();
    expect(rateRecipe).toHaveBeenCalledTimes(1);
    expect(rateRecipe).toHaveBeenCalledWith("user", { ...OMELETTE, stars: 4 });
  });
});
