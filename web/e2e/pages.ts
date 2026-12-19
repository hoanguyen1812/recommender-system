import type { Page } from "@playwright/test";

export const APP_PAGES = [
  { name: "Home", path: "/" },
  { name: "Plan your week", path: "/planner" },
  { name: "Cook from your fridge", path: "/pantry" },
  { name: "Cook for a group", path: "/group" },
  { name: "Browse recipes", path: "/recipes" },
  { name: "My kitchen", path: "/kitchen" },
  { name: "Recipe", path: "/recipes/view?id=135599" },
  { name: "Compare methods", path: "/compare" },
  { name: "How it works", path: "/about" },
  { name: "Stored data", path: "/admin" },
];

export async function openSettled(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await page.waitForLoadState("networkidle");
  await page.locator('[aria-busy="true"]').first().waitFor({ state: "detached" });
}

export async function openAllDisclosures(page: Page): Promise<void> {
  await page.$$eval("details", (disclosures) => {
    for (const disclosure of disclosures) {
      (disclosure as HTMLDetailsElement).open = true;
    }
  });
}
