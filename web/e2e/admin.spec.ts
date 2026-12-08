import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

import { ADMIN_COPY } from "@/content/admin";
import { ROLE_STORAGE_KEY } from "@/lib/user-data/role-store";

import { openSettled } from "./pages";

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const COLOR_SCHEMES = ["light", "dark"] as const;
const TAB_NAMES = Object.values(ADMIN_COPY.tabs);

async function useRole(page: Page, role: string): Promise<void> {
  await page.addInitScript(([key, value]) => window.localStorage.setItem(key, value), [
    ROLE_STORAGE_KEY,
    role,
  ] as const);
}

async function sidewaysOverflow(page: Page): Promise<number> {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
}

async function axeViolations(page: Page): Promise<string[]> {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  return results.violations.map((violation) => `${violation.id}: ${violation.nodes[0]?.html.slice(0, 160)}`);
}

test("other roles are asked to switch to Admin", async ({ page }) => {
  await useRole(page, "user");
  await openSettled(page, "/admin");
  await expect(page.getByText(ADMIN_COPY.notAdmin.title)).toBeVisible();
  await page.getByRole("button", { name: ADMIN_COPY.notAdmin.action }).click();
  await expect(page.getByRole("tab", { name: ADMIN_COPY.tabs.overview })).toBeVisible();
});

for (const colorScheme of COLOR_SCHEMES) {
  test.describe(() => {
    test.use({ colorScheme });

    test(`Admin can read every tab without axe violations or sideways scrolling (${colorScheme})`, async ({ page }) => {
      await useRole(page, "admin");
      await openSettled(page, "/admin");
      await expect(page.getByRole("heading", { name: ADMIN_COPY.overview.tablesTitle })).toBeVisible();
      for (const tabName of TAB_NAMES) {
        await page.getByRole("tab", { name: tabName }).click();
        await expect(page.getByRole("tab", { name: tabName })).toHaveAttribute("aria-selected", "true");
        await expect(page.locator('[role="tabpanel"] [aria-busy="true"]')).toHaveCount(0);
        expect(await axeViolations(page), tabName).toEqual([]);
        expect(await sidewaysOverflow(page), tabName).toBe(0);
      }
    });
  });
}

test("the recipe features tab searches the preview sample", async ({ page }) => {
  await useRole(page, "admin");
  await openSettled(page, "/admin");
  await page.getByRole("tab", { name: ADMIN_COPY.tabs.recipes }).click();
  await page.getByRole("switch", { name: ADMIN_COPY.recipes.previewOnly }).click();
  await page.getByRole("searchbox", { name: ADMIN_COPY.recipes.searchLabel }).fill("chicken");
  const firstRow = page.getByRole("table", { name: ADMIN_COPY.tabs.recipes }).getByRole("row").nth(1);
  await expect(firstRow).toContainText(/chicken/i);
  await expect(firstRow).toContainText(ADMIN_COPY.recipes.inPreview);
});
