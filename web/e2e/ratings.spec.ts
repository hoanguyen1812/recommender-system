import AxeBuilder from "@axe-core/playwright";
import { expect, type Locator, type Page, test } from "@playwright/test";

import { FRIDGE_COPY } from "@/content/fridge";
import { RATINGS_COPY } from "@/content/ratings";

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const FRIDGE = ["chicken", "broccoli", "rice"];
const OPEN_PREFIX = FRIDGE_COPY.results.open.replace("{name}", "");
const OPEN_BUTTON = new RegExp(`^${OPEN_PREFIX}`);
const COLOR_SCHEMES = ["light", "dark"] as const;
const ROLE_KEY = "recipe-recommender:role:v1";
const RECIPE_PAGE_IDS = [19, 264, 278, 347];

async function addIngredients(page: Page, ingredients: string[]): Promise<void> {
  const input = page.getByRole("combobox", { name: FRIDGE_COPY.input.label });
  for (const ingredient of ingredients) {
    await input.fill(ingredient);
    await expect(page.getByRole("option", { name: new RegExp(`^${ingredient}`) }).first()).toBeVisible();
    await input.press("Enter");
  }
}

function wholeFridgeResults(page: Page) {
  return page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/fridge/recommendations") &&
      response.request().postDataJSON()?.ingredients?.length === FRIDGE.length,
  );
}

async function resultsSettled(page: Page, results: Promise<unknown>): Promise<void> {
  await results;
  await expect(page.getByText(FRIDGE_COPY.results.updating)).toBeHidden();
}

async function axeViolations(page: Page): Promise<string[]> {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  return results.violations.map((violation) => `${violation.id}: ${violation.nodes[0]?.html.slice(0, 120)}`);
}

async function openRecipe(page: Page, index: number): Promise<Locator> {
  const openButton = page.getByRole("button", { name: OPEN_BUTTON }).nth(index);
  await expect(openButton).toBeVisible();
  const recipeName = ((await openButton.getAttribute("aria-label")) ?? "").replace(OPEN_PREFIX, "");
  await openButton.click();
  const drawer = page.getByRole("dialog", { name: recipeName });
  await expect(drawer.getByRole("group", { name: RATINGS_COPY.title })).toBeVisible();
  await expect(drawer.locator("[aria-busy=true]")).toHaveCount(0);
  return drawer;
}

function ratingResponse(page: Page, method: string) {
  return page.waitForResponse(
    (response) => response.url().includes("/api/me/ratings/") && response.request().method() === method,
  );
}

async function rateFourStars(page: Page, container: Locator): Promise<void> {
  const saved = ratingResponse(page, "PUT");
  await container.locator("label", { has: page.getByRole("radio", { name: "4 stars" }) }).click();
  expect((await saved).status()).toBe(200);
  await expect(container.getByText("Saved: 4 of 5 stars.")).toBeVisible();
}

async function clearEarlierRating(page: Page, container: Locator): Promise<void> {
  const fourStars = container.getByRole("radio", { name: "4 stars" });
  await expect(fourStars).toBeEnabled();
  const clear = container.getByRole("button", { name: RATINGS_COPY.clear });
  // Ratings live in the dev server's database, so an earlier run may have rated this recipe already.
  if (await clear.isVisible()) {
    const removed = ratingResponse(page, "DELETE");
    await clear.click();
    expect((await removed).status()).toBe(204);
  }
}

for (const [schemeIndex, colorScheme] of COLOR_SCHEMES.entries()) {
  test.describe(`ratings (${colorScheme})`, () => {
    test.use({ colorScheme });

    test(`User rates a recipe 4 stars and still sees them after a reload (${colorScheme})`, async ({
      page,
    }, testInfo) => {
      const recipeIndex = (testInfo.project.name === "mobile" ? 2 : 0) + schemeIndex;
      await page.goto("/pantry");
      await page.evaluate((key) => window.localStorage.setItem(key, "user"), ROLE_KEY);
      await page.reload();
      const firstResults = wholeFridgeResults(page);
      await addIngredients(page, FRIDGE);
      await resultsSettled(page, firstResults);

      let drawer = await openRecipe(page, recipeIndex);
      await clearEarlierRating(page, drawer);
      await rateFourStars(page, drawer);
      await expect(drawer.getByText(RATINGS_COPY.averageLabel, { exact: true })).toBeVisible();
      expect(await axeViolations(page)).toEqual([]);

      const restoredResults = wholeFridgeResults(page);
      await page.reload();
      await resultsSettled(page, restoredResults);
      drawer = await openRecipe(page, recipeIndex);
      await expect(drawer.getByRole("radio", { name: "4 stars" })).toBeChecked();
      expect(await axeViolations(page)).toEqual([]);
    });

    test(`User rates a recipe on its own page and still sees the stars after a reload (${colorScheme})`, async ({
      page,
    }, testInfo) => {
      const recipeIndex = (testInfo.project.name === "mobile" ? 2 : 0) + schemeIndex;
      await page.addInitScript((key) => window.localStorage.setItem(key, "user"), ROLE_KEY);
      await page.goto(`/recipes/view?id=${RECIPE_PAGE_IDS[recipeIndex]}`);
      const recipe = page.getByRole("article");
      await clearEarlierRating(page, recipe);
      await rateFourStars(page, recipe);
      await expect(recipe.getByText(RATINGS_COPY.averageLabel, { exact: true })).toBeVisible();
      expect(await axeViolations(page)).toEqual([]);

      await page.reload();
      await expect(recipe.getByRole("radio", { name: "4 stars" })).toBeChecked();
      const removed = ratingResponse(page, "DELETE");
      await recipe.getByRole("button", { name: RATINGS_COPY.clear }).click();
      expect((await removed).status()).toBe(204);
      await expect(recipe.getByText(RATINGS_COPY.cleared)).toBeVisible();
    });

    test(`Guest sees the prompt to switch to User in the drawer (${colorScheme})`, async ({ page }) => {
      await page.goto("/pantry");
      const results = wholeFridgeResults(page);
      await addIngredients(page, FRIDGE);
      await resultsSettled(page, results);
      const openButton = page.getByRole("button", { name: OPEN_BUTTON }).first();
      await openButton.click();
      const drawer = page.getByRole("dialog");
      await expect(drawer.getByText(RATINGS_COPY.guest.body)).toBeVisible();
      await expect(drawer.getByRole("radio")).toHaveCount(0);
      await expect(drawer.locator("[aria-busy=true]")).toHaveCount(0);
      expect(await axeViolations(page)).toEqual([]);
    });
  });
}
