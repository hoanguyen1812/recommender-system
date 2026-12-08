import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

import { APP_PAGES, openAllDisclosures, openSettled } from "./pages";

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const COLOR_SCHEMES = ["light", "dark"] as const;

for (const colorScheme of COLOR_SCHEMES) {
  test.describe(`accessibility (${colorScheme})`, () => {
    test.use({ colorScheme });

    for (const appPage of APP_PAGES) {
      test(`${appPage.name} has no axe violations`, async ({ page }) => {
        await openSettled(page, appPage.path);
        await openAllDisclosures(page);
        const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
        const violations = results.violations.map((violation) => ({
          rule: violation.id,
          impact: violation.impact,
          elements: violation.nodes.slice(0, 5).map((node) => node.html.slice(0, 160)),
        }));
        expect(violations).toEqual([]);
      });
    }
  });
}
