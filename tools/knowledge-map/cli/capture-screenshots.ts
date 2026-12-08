import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

import { REPO_ROOT, SCREENSHOT_DIRECTORY } from "../core/paths.ts";
import { SAVED_DATA_ROUTE_PATTERN, savedDataResponse } from "../screenshots/saved-data-mock.ts";
import {
  type FridgeSeed,
  NO_SAVED_DATA,
  type SavedDataSeed,
  type StorageSeed,
  SCREENSHOT_TARGETS,
  type ScreenshotTarget,
  type ShotBox,
  type ShotLocator,
  type ShotPage,
} from "../screenshots/screenshot-targets.ts";

const BASE_URL = process.env.COURSE_MAP_BASE_URL ?? "http://localhost:3000";
const VIEWPORT = { width: 1280, height: 800 };
const PADDING = 12;
const SETTLE_MS = 600;
const FRIDGE_STORAGE_KEY = "recipe-recommender:fridge:v1";
const SCREENSHOT_CSS = "nextjs-portal { display: none !important; } header { position: static !important; }";

interface ScreenshotOptions {
  path: string;
  type: "jpeg";
  quality: number;
  clip?: ShotBox;
}

interface CapturePage extends ShotPage {
  goto(url: string, options: { waitUntil: "networkidle" }): Promise<unknown>;
  addStyleTag(options: { content: string }): Promise<unknown>;
  evaluate<Result>(callback: () => Result): Promise<Result>;
  evaluate<Result, Argument>(callback: (argument: Argument) => Result, argument: Argument): Promise<Result>;
  screenshot(options: ScreenshotOptions): Promise<unknown>;
}

interface CaptureRoute {
  request(): { method(): string; url(): string };
  fulfill(options: { status: number; contentType?: string; body?: string }): Promise<void>;
}

interface CaptureContext {
  newPage(): Promise<CapturePage>;
  addInitScript(script: string): Promise<void>;
  route(url: string, handler: (route: CaptureRoute) => Promise<void>): Promise<void>;
  close(): Promise<void>;
}

interface CaptureBrowser {
  newContext(options: {
    viewport: typeof VIEWPORT;
    colorScheme: "light";
    reducedMotion: "reduce";
  }): Promise<CaptureContext>;
  close(): Promise<void>;
}

interface PlaywrightModule {
  chromium: { launch(options: { channel: string }): Promise<CaptureBrowser> };
}

function loadPlaywright(): PlaywrightModule {
  const requireFromWeb = createRequire(join(REPO_ROOT, "web", "package.json"));
  return requireFromWeb("@playwright/test");
}

function fridgeScript(seed: FridgeSeed): string {
  const value = JSON.stringify(JSON.stringify(seed));
  return `window.localStorage.setItem(${JSON.stringify(FRIDGE_STORAGE_KEY)}, ${value});`;
}

function storageScript(seed: StorageSeed): string {
  return Object.entries(seed)
    .map(([key, value]) => `window.localStorage.setItem(${JSON.stringify(key)}, ${JSON.stringify(value)});`)
    .join("\n");
}

async function answerFromSeed(route: CaptureRoute, seed: SavedDataSeed): Promise<void> {
  const request = route.request();
  const response = savedDataResponse(seed, request.method(), request.url());
  const body = response.body === undefined ? undefined : JSON.stringify(response.body);
  await route.fulfill({ status: response.status, contentType: "application/json", body });
}

async function waitUntilLoaded(page: CapturePage): Promise<void> {
  await page.locator('[aria-busy="true"]').first().waitFor({ state: "detached", timeout: 20_000 });
  await page.waitForTimeout(SETTLE_MS);
}

function clampToViewport(box: ShotBox): ShotBox {
  const x = Math.max(0, box.x - PADDING);
  const y = Math.max(0, box.y - PADDING);
  const width = Math.min(VIEWPORT.width - x, box.width + PADDING * 2);
  const height = Math.min(VIEWPORT.height - y, box.height + PADDING * 2);
  return { x, y, width, height };
}

async function scrollElementToTop(page: CapturePage, element: ShotLocator, box: ShotBox): Promise<ShotBox> {
  const top = await page.evaluate(() => window.scrollY);
  const target = top + box.y - PADDING;
  await page.evaluate((y: number) => window.scrollTo(0, y), target);
  await page.waitForTimeout(SETTLE_MS);
  return (await element.boundingBox()) ?? box;
}

async function elementClip(page: CapturePage, element: ShotLocator): Promise<ShotBox> {
  await element.scrollIntoViewIfNeeded();
  await page.waitForTimeout(SETTLE_MS);
  const box = await element.boundingBox();
  if (!box) {
    throw new Error("the element has no size");
  }
  const fitsOnScreen = box.y >= PADDING && box.y + box.height + PADDING <= VIEWPORT.height;
  if (fitsOnScreen) {
    return clampToViewport(box);
  }
  return clampToViewport(await scrollElementToTop(page, element, box));
}

async function captureTarget(browser: CaptureBrowser, target: ScreenshotTarget): Promise<void> {
  const context = await browser.newContext({
    viewport: VIEWPORT,
    colorScheme: "light",
    reducedMotion: "reduce",
  });
  try {
    if (target.fridge) {
      await context.addInitScript(fridgeScript(target.fridge));
    }
    if (target.storage) {
      await context.addInitScript(storageScript(target.storage));
    }
    // Saved data lives in the dev server's database; screenshots use a fixed seed and must never write to it.
    const savedData = target.savedData ?? NO_SAVED_DATA;
    await context.route(SAVED_DATA_ROUTE_PATTERN, (route) => answerFromSeed(route, savedData));
    const page = await context.newPage();
    await page.goto(`${BASE_URL}${target.route}`, { waitUntil: "networkidle" });
    await page.addStyleTag({ content: SCREENSHOT_CSS });
    await waitUntilLoaded(page);
    if (target.prepare) {
      await target.prepare(page);
      await waitUntilLoaded(page);
    }
    const path = join(SCREENSHOT_DIRECTORY, `${target.feature}.jpg`);
    const clip = target.element ? await elementClip(page, target.element(page)) : undefined;
    await page.screenshot({ path, type: "jpeg", quality: 80, clip });
  } finally {
    await context.close();
  }
}

function selectedTargets(): readonly ScreenshotTarget[] {
  const requested = process.argv.slice(2);
  if (requested.length === 0) {
    return SCREENSHOT_TARGETS;
  }
  return SCREENSHOT_TARGETS.filter((target) => requested.includes(target.feature));
}

async function main(): Promise<void> {
  mkdirSync(SCREENSHOT_DIRECTORY, { recursive: true });
  const browser = await loadPlaywright().chromium.launch({ channel: "msedge" });
  const failures: string[] = [];
  try {
    for (const target of selectedTargets()) {
      try {
        await captureTarget(browser, target);
        console.log(`Captured ${target.feature}`);
      } catch (error) {
        const reason = error instanceof Error ? error.message.split("\n")[0] : String(error);
        failures.push(`${target.feature}: ${reason}`);
      }
    }
  } finally {
    await browser.close();
  }
  if (failures.length > 0) {
    console.error(`Could not capture ${failures.length} screenshot(s):`);
    for (const failure of failures) {
      console.error(`  - ${failure}`);
    }
    process.exit(1);
  }
  console.log(`Saved ${selectedTargets().length} screenshots to ${SCREENSHOT_DIRECTORY}`);
}

await main();
