import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

import { EXAMPLE_FRIDGES, FRIDGE_COPY } from "@/content/fridge";

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const FRIDGE = ["chicken", "broccoli", "rice"];
const OPEN_PREFIX = FRIDGE_COPY.results.open.replace("{name}", "");
const OPEN_BUTTON = new RegExp(`^${OPEN_PREFIX}`);

async function addIngredients(page: Page, ingredients: string[]): Promise<void> {
  const input = page.getByRole("combobox", { name: FRIDGE_COPY.input.label });
  for (const ingredient of ingredients) {
    await input.fill(ingredient);
    await expect(page.getByRole("option", { name: new RegExp(`^${ingredient}`) }).first()).toBeVisible();
    await input.press("Enter");
  }
}

async function axeViolations(page: Page): Promise<string[]> {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  return results.violations.map((violation) => `${violation.id}: ${violation.nodes[0]?.html.slice(0, 120)}`);
}

test("Cook from your fridge: add 3 ingredients, see results, open a recipe", async ({ page }) => {
  await page.goto("/pantry");
  await addIngredients(page, FRIDGE);

  const results = page.getByRole("region", { name: FRIDGE_COPY.results.label });
  await expect(results.getByRole("tab", { name: new RegExp(FRIDGE_COPY.buckets.cook_now.label) })).toBeVisible();
  const openButtons = results.getByRole("button", { name: OPEN_BUTTON });
  await expect(openButtons.first()).toBeVisible();
  expect(await axeViolations(page)).toEqual([]);

  const label = (await openButtons.first().getAttribute("aria-label")) ?? "";
  const recipeName = label.replace(OPEN_PREFIX, "");
  await openButtons.first().click();

  const drawer = page.getByRole("dialog", { name: recipeName });
  await expect(drawer).toBeVisible();
  await expect(drawer.getByRole("heading", { name: FRIDGE_COPY.drawer.steps })).toBeVisible();
  await expect(drawer.getByRole("link", { name: FRIDGE_COPY.drawer.openFull })).toBeVisible();
  expect(await axeViolations(page)).toEqual([]);
});

test("An example fridge on the home page leads to results", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("heading", { level: 1, name: FRIDGE_COPY.hero.title }).waitFor();
  await page.getByRole("button", { name: EXAMPLE_FRIDGES[0].label }).click();
  await expect(page).toHaveURL(/\/pantry$/);
  await expect(page.getByRole("button", { name: OPEN_BUTTON }).first()).toBeVisible();
});
