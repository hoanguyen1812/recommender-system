import { mkdir } from "node:fs/promises";
import path from "node:path";

import { chromium } from "@playwright/test";

const BASE_URL = process.env.SCREENSHOT_BASE_URL ?? "http://localhost:3000";
const OUTPUT_ROOT = path.resolve(import.meta.dirname, "../../docs/screenshots");
const SETTLE_MS = 1500;

const PAGES = [
  { name: "overview", path: "/" },
  { name: "planner", path: "/planner" },
  { name: "pantry", path: "/pantry" },
  { name: "group", path: "/group" },
  { name: "recipes", path: "/recipes" },
  { name: "recipe-detail", path: "/recipes/view?id=135599" },
  { name: "compare", path: "/compare" },
  { name: "about", path: "/about" },
];

const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "mobile", width: 390, height: 844 },
];

const COLOR_SCHEMES = ["light", "dark"];

const UNAVAILABLE_BODY = JSON.stringify({
  error: {
    code: "backend_unavailable",
    message: "The recommendation service is not reachable. Start it with `npm run dev` and try again.",
  },
});

const STATES = [
  { name: "loading", handle: () => new Promise(() => {}) },
  {
    name: "error",
    handle: (route) => route.fulfill({ status: 503, contentType: "application/json", body: UNAVAILABLE_BODY }),
  },
];

const EMPTY_STATES = [
  { name: "recipes-no-match", path: "/recipes?search=zzzzqqq" },
  { name: "pantry-start", path: "/pantry" },
  { name: "recipe-missing", path: "/recipes/view?id=99999999" },
];

async function scrollThroughPage(page) {
  const viewportHeight = page.viewportSize()?.height ?? 900;
  const pageHeight = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let top = 0; top < pageHeight; top += viewportHeight) {
    await page.evaluate((y) => window.scrollTo(0, y), top);
    await page.waitForTimeout(150);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
}

async function capture(page, folder, fileName) {
  await page.waitForTimeout(SETTLE_MS);
  await scrollThroughPage(page);
  await page.waitForTimeout(SETTLE_MS);
  await page.screenshot({ path: path.join(folder, `${fileName}.jpg`), fullPage: true, type: "jpeg", quality: 80 });
}

async function capturePages(browser, folder) {
  for (const viewport of VIEWPORTS) {
    for (const colorScheme of COLOR_SCHEMES) {
      const context = await browser.newContext({ viewport, colorScheme });
      const page = await context.newPage();
      for (const target of PAGES) {
        await page.goto(`${BASE_URL}${target.path}`, { waitUntil: "networkidle" });
        await capture(page, folder, `${target.name}-${viewport.name}-${colorScheme}`);
      }
      await context.close();
    }
  }
}

async function captureStates(browser, folder) {
  for (const state of STATES) {
    const context = await browser.newContext({ viewport: VIEWPORTS[0] });
    await context.route("**/api/**", state.handle);
    const page = await context.newPage();
    for (const target of PAGES) {
      await page.goto(`${BASE_URL}${target.path}`, { waitUntil: "domcontentloaded" });
      await capture(page, folder, `${target.name}-${state.name}`);
    }
    await context.close();
  }
}

async function captureEmptyStates(browser, folder) {
  const context = await browser.newContext({ viewport: VIEWPORTS[0] });
  const page = await context.newPage();
  for (const target of EMPTY_STATES) {
    await page.goto(`${BASE_URL}${target.path}`, { waitUntil: "networkidle" });
    await capture(page, folder, `empty-${target.name}`);
  }
  await context.close();
}

async function main() {
  const label = process.argv[2] ?? "before";
  const folder = path.join(OUTPUT_ROOT, label);
  await mkdir(folder, { recursive: true });
  const browser = await chromium.launch({ channel: "msedge" });
  try {
    await capturePages(browser, folder);
    await captureStates(browser, folder);
    await captureEmptyStates(browser, folder);
  } finally {
    await browser.close();
  }
  console.log(`Saved screenshots to ${folder}`);
}

await main();
