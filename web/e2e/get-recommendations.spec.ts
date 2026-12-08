import { expect, test } from "@playwright/test";

import { PLANNER_COPY, SHOPPING_COPY } from "@/content/forms";

test("Plan your week shows a plan and a shopping list from the starting point", async ({ page }) => {
  await page.goto("/planner");
  const plan = page.getByRole("region", { name: PLANNER_COPY.resultsLabel });
  await expect(plan.getByRole("list", { name: PLANNER_COPY.mealsLabel }).getByRole("listitem").first()).toBeVisible();
  await expect(plan.getByText(SHOPPING_COPY.title, { exact: true })).toBeVisible();
});
