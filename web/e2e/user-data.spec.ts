import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

import { FRIDGE_COPY } from "@/content/fridge";
import { KITCHEN_COPY } from "@/content/kitchen";
import { ROLE_COPY } from "@/content/roles";

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const FRIDGE = ["chicken", "broccoli", "rice"];
const OPEN_PREFIX = FRIDGE_COPY.results.open.replace("{name}", "");
const PLAN_NAME = "Playwright week";
const SAVE_WAIT_MS = 10_000;

async function addIngredients(page: Page, ingredients: string[]): Promise<void> {
  const input = page.getByRole("combobox", { name: FRIDGE_COPY.input.label });
  for (const ingredient of ingredients) {
    await input.fill(ingredient);
    await expect(page.getByRole("option", { name: new RegExp(`^${ingredient}`) }).first()).toBeVisible();
    await input.press("Enter");
  }
}

async function addWholeFridge(page: Page): Promise<void> {
  const wholeFridgeResults = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/fridge/recommendations") &&
      response.request().postDataJSON()?.ingredients?.length === FRIDGE.length,
  );
  await addIngredients(page, FRIDGE);
  await wholeFridgeResults;
  await expect(page.getByText(FRIDGE_COPY.results.updating)).toBeHidden();
}

async function chooseRole(page: Page, role: string): Promise<void> {
  await page.getByRole("combobox", { name: /^Role: / }).click();
  await page.getByRole("option", { name: role, exact: true }).click();
  await expect(page.getByRole("combobox", { name: new RegExp(`^Role: ${role}`) })).toBeVisible();
}

async function axeViolations(page: Page): Promise<string[]> {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  return results.violations.map((violation) => `${violation.id}: ${violation.nodes[0]?.html.slice(0, 120)}`);
}

async function hasNoSidewaysScroll(page: Page): Promise<boolean> {
  return page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
}

test("User role: search, see it in My kitchen, search again, save a weekly plan", async ({ page }) => {
  await page.goto("/pantry");
  await chooseRole(page, "User");
  expect(await hasNoSidewaysScroll(page)).toBe(true);

  await addWholeFridge(page);
  const openButton = page.getByRole("button", { name: new RegExp(`^${OPEN_PREFIX}`) }).first();
  await expect(openButton).toBeVisible();
  const recipeName = ((await openButton.getAttribute("aria-label")) ?? "").replace(OPEN_PREFIX, "");
  const openSaved = page.waitForResponse(
    (response) => response.url().endsWith("/opened") && response.request().method() === "POST",
  );
  await openButton.click();
  await expect(page.getByRole("dialog", { name: recipeName })).toBeVisible();
  expect((await openSaved).status()).toBe(204);
  await page.keyboard.press("Escape");

  await page.goto("/kitchen");
  const searches = page.getByRole("region", { name: KITCHEN_COPY.searches.title });
  const ingredientList = FRIDGE.join(", ");
  // Saved data lives in the dev server's database, so earlier runs may have left older matching rows.
  const newestSearch = searches.getByRole("listitem").filter({ hasText: ingredientList }).first();
  await expect(newestSearch.getByText(ingredientList, { exact: true })).toBeVisible({ timeout: SAVE_WAIT_MS });
  await expect(newestSearch.getByRole("link", { name: recipeName })).toBeVisible();
  expect(await axeViolations(page)).toEqual([]);

  await page.evaluate(() => window.localStorage.removeItem("recipe-recommender:fridge:v1"));
  await newestSearch.getByRole("button", { name: `Search again with ${ingredientList}` }).click();
  await expect(page).toHaveURL(/\/pantry$/);
  await expect(page.getByRole("button", { name: new RegExp(`^${OPEN_PREFIX}`) }).first()).toBeVisible();
  await expect(page.getByRole("region", { name: KITCHEN_COPY.chips.label })).toBeVisible();

  await page.goto("/planner");
  await page.getByRole("button", { name: KITCHEN_COPY.savePlan.button }).click();
  const dialog = page.getByRole("dialog", { name: KITCHEN_COPY.savePlan.title });
  await dialog.getByLabel(KITCHEN_COPY.savePlan.nameLabel).fill(PLAN_NAME);
  await dialog.getByRole("button", { name: KITCHEN_COPY.savePlan.submit }).click();
  await expect(page.getByRole("button", { name: KITCHEN_COPY.savePlan.saveAgain })).toBeVisible();

  await page.goto("/kitchen");
  const plans = page.getByRole("region", { name: KITCHEN_COPY.plans.title });
  const savedPlan = plans.getByRole("listitem").filter({ hasText: PLAN_NAME }).first();
  await expect(savedPlan.getByText(PLAN_NAME, { exact: true })).toBeVisible();
  await expect(savedPlan.getByText("Monday").first()).toBeVisible();
  expect(await hasNoSidewaysScroll(page)).toBe(true);
});

test("Guest role: nothing is saved and the prompt offers the User role", async ({ page }) => {
  await page.goto("/pantry");
  await addWholeFridge(page);
  await page
    .getByRole("button", { name: new RegExp(`^${OPEN_PREFIX}`) })
    .first()
    .click();
  await page.keyboard.press("Escape");

  const prompt = page.getByRole("region", { name: ROLE_COPY.prompt.title });
  await expect(prompt).toBeVisible();
  const stored = await page.evaluate(() => Object.keys(window.localStorage).filter((key) => key.includes("user-data")));
  expect(stored).toEqual([]);

  await prompt.getByRole("button", { name: ROLE_COPY.prompt.action }).click();
  await expect(page.getByRole("combobox", { name: /^Role: User/ })).toBeVisible();
});
