import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { join, posix } from "node:path";

import type { KnowledgeMap } from "../knowledge-map.ts";
import { TOOL_DIRECTORY } from "../core/paths.ts";
import { COURSE_MAP_COPY } from "./copy.ts";
import { escapeHtml, render } from "./html.ts";
import type { Screenshots } from "./render-details.ts";
import { pageBody } from "./render-page.ts";
import { PAGE_CSS } from "./styles.ts";

export const BROWSER_MODULES: readonly string[] = [
  "core/model",
  "core/graph-layout",
  "core/mermaid",
  "page/copy",
  "page/icons",
  "page/styles",
  "page/html",
  "page/render-parts",
  "page/render-diagram",
  "page/render-matrix",
  "page/render-details",
  "browser/diagram-view",
  "browser/viewer",
];
export const ENTRY_MODULE = "browser/app";
const MODULE_PREFIX = "course-map/";
const RELATIVE_IMPORT = /from\s+"(\.{1,2}\/[^"]+)\.ts"/g;
const ANY_IMPORT = /^\s*import\s[^;]*from\s+"([^"]+)"/gm;

const THEME_SCRIPT = `try{var t=localStorage.getItem("course-map-theme");if(t==="light"||t==="dark"){document.documentElement.dataset.theme=t}}catch(e){}`;

function scriptSafeJson(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

function moduleNameFor(importingModule: string, specifier: string): string {
  return posix.join(posix.dirname(importingModule), specifier);
}

export function browserModuleSource(name: string): string {
  const typescript = readFileSync(join(TOOL_DIRECTORY, `${name}.ts`), "utf8");
  const javascript = stripTypeScriptTypes(typescript, { mode: "strip" }).replace(
    RELATIVE_IMPORT,
    (_match, specifier: string) => `from "${MODULE_PREFIX}${moduleNameFor(name, specifier)}"`,
  );
  for (const match of javascript.matchAll(ANY_IMPORT)) {
    const embedded = BROWSER_MODULES.some((module) => match[1] === `${MODULE_PREFIX}${module}`);
    if (!embedded) {
      throw new Error(`${name}.ts has a runtime import the static page cannot load: ${match[1]}`);
    }
  }
  return javascript;
}

function dataUrl(source: string): string {
  return `data:text/javascript;base64,${Buffer.from(source, "utf8").toString("base64")}`;
}

function importMap(): string {
  const imports = Object.fromEntries(
    BROWSER_MODULES.map((name) => [`${MODULE_PREFIX}${name}`, dataUrl(browserModuleSource(name))]),
  );
  return JSON.stringify({ imports });
}

export function courseMapHtml(map: KnowledgeMap, generatedOn: string, screenshots: Screenshots = {}): string {
  const copy = COURSE_MAP_COPY;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<meta name="color-scheme" content="light dark">
<meta name="description" content="${escapeHtml(copy.lead)}">
<title>${escapeHtml(copy.title)}</title>
<script>${THEME_SCRIPT}</script>
<style>${PAGE_CSS}</style>
<script type="importmap">${importMap()}</script>
</head>
<body>
${render(pageBody(map, generatedOn))}
<script type="application/json" id="course-map-data">${scriptSafeJson(map)}</script>
<script type="application/json" id="course-map-screenshots">${scriptSafeJson(screenshots)}</script>
<script type="module">${browserModuleSource(ENTRY_MODULE)}</script>
</body>
</html>
`;
}
