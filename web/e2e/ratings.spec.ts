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

async function clearEarlierRating(page: Page, drawer: Locator): Promise<void> {
  const fourStars = drawer.getByRole("radio", { name: "4 stars" });
  await expect(fourStars).toBeEnabled();
  const clear = drawer.getByRole("button", { name: RATINGS_COPY.clear });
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
      const saved = ratingResponse(page, "PUT");
      await drawer.locator("label", { has: page.getByRole("radio", { name: "4 stars" }) }).click();
      expect((await saved).status()).toBe(200);
      await expect(drawer.getByText("Saved: 4 of 5 stars.")).toBeVisible();
      await expect(drawer.getByText(RATINGS_COPY.averageLabel, { exact: true })).toBeVisible();
      expect(await axeViolations(page)).toEqual([]);

      const restoredResults = wholeFridgeResults(page);
      await page.reload();
      await resultsSettled(page, restoredResults);
      drawer = await openRecipe(page, recipeIndex);
      await expect(drawer.getByRole("radio", { name: "4 stars" })).toBeChecked();
      expect(await axeViolations(page)).toEqual([]);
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
