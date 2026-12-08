import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

import { KNOWLEDGE_MAP } from "../knowledge-map.ts";
import { DIAGRAM_MODES, diagramFilters, filterMap, ALL } from "../core/model.ts";
import { courseMapHtml } from "../page/page.ts";
import { COURSE_MAP_DIRECTORY } from "../core/paths.ts";
import { diagramMarkup, wrapText } from "../page/render-diagram.ts";

const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
const TINY_WEBP = "data:image/webp;base64,UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA==";

function moduleSources(html: string): string[] {
  const importMap = html.match(/<script type="importmap">([\s\S]*?)<\/script>/);
  assert.ok(importMap, "the import map is missing");
  const imports = (JSON.parse(importMap[1]) as { imports: Record<string, string> }).imports;
  return Object.values(imports).map((url) => {
    assert.ok(url.startsWith("data:text/javascript;base64,"), `module is not embedded: ${url.slice(0, 60)}`);
    return Buffer.from(url.slice(url.indexOf(",") + 1), "base64").toString("utf8");
  });
}

function jsonBlock<T>(html: string, id: string): T {
  const block = html.match(new RegExp(`<script type="application/json" id="${id}">([\\s\\S]*?)</script>`));
  assert.ok(block, `${id} is missing`);
  return JSON.parse(block[1]) as T;
}

function assertSelfContained(html: string): void {
  const everything = [html, ...moduleSources(html)].join("\n").replaceAll(SVG_NAMESPACE, "");
  assert.equal(everything.match(/https?:\/\//i)?.[0], undefined, "found an http(s):// reference");
  assert.equal(everything.match(/localhost/i)?.[0], undefined, "found a localhost reference");
  const references = [...html.matchAll(/\s(?:src|href|xlink:href)="([^"]*)"/g)].map((match) => match[1]);
  const external = references.filter((value) => !value.startsWith("data:") && !value.startsWith("#"));
  assert.deepEqual(external, [], "found src or href values that point outside the file");
  const cssUrls = [...html.matchAll(/url\(\s*['"]?([^'")]+)/g)].map((match) => match[1]);
  assert.deepEqual(cssUrls.filter((value) => !value.startsWith("data:") && !value.startsWith("#")), []);
  assert.equal(/<link\s/i.test(html), false, "found a <link> element");
  assert.equal(/\bfetch\(|XMLHttpRequest|import\(/.test(everything), false, "found a runtime network load");
}

function assertHasDataAndDiagram(html: string): void {
  const map = jsonBlock<typeof KNOWLEDGE_MAP>(html, "course-map-data");
  assert.equal(map.concepts.length, KNOWLEDGE_MAP.concepts.length);
  assert.equal(map.features.length, KNOWLEDGE_MAP.features.length);
  assert.match(html, /<svg class="diagram-svg"[^>]*viewBox="/, "the pre-rendered diagram SVG is missing");
  assert.ok((html.match(/class="node node-/g) ?? []).length > 0, "the diagram has no nodes");
  assert.match(html, /<table class="matrix">/, "the matrix table is missing");
  assert.match(html, /<noscript>/, "the no-script message is missing");
}

describe("course map HTML", () => {
  const html = courseMapHtml(KNOWLEDGE_MAP, "2026-01-01", { "page-home": TINY_WEBP });

  it("makes no request outside the file", () => {
    assertSelfContained(html);
  });

  it("embeds the data, the diagram, the matrix and the no-script fallback", () => {
    assertHasDataAndDiagram(html);
  });

  it("embeds screenshots as data URIs", () => {
    const screenshots = jsonBlock<Record<string, string>>(html, "course-map-screenshots");
    assert.deepEqual(screenshots, { "page-home": TINY_WEBP });
  });

  it("keeps a script-injected closing tag out of the data blocks", () => {
    const tricky = courseMapHtml(
      { ...KNOWLEDGE_MAP, documents: [{ ...KNOWLEDGE_MAP.documents[0], topic: "</script><b>x" }, ...KNOWLEDGE_MAP.documents.slice(1)] },
      "2026-01-01",
    );
    const block = tricky.match(/id="course-map-data">([\s\S]*?)<\/script>/);
    assert.ok(block?.[1].includes("\\u003c/script>"));
  });
});

describe("generated docs/course-map/course-map.html", () => {
  const path = join(COURSE_MAP_DIRECTORY, "course-map.html");

  it("is self-contained, with embedded screenshots", { skip: !existsSync(path) }, () => {
    const generated = readFileSync(path, "utf8");
    assertSelfContained(generated);
    assertHasDataAndDiagram(generated);
    const screenshots = Object.values(jsonBlock<Record<string, string>>(generated, "course-map-screenshots"));
    assert.ok(screenshots.length > 0, "no screenshots are embedded");
    assert.ok(screenshots.every((source) => source.startsWith("data:image/")));
  });
});

describe("diagram renderer", () => {
  it("draws one node per document, concept and feature in each view", () => {
    for (const mode of DIAGRAM_MODES) {
      const view = filterMap(KNOWLEDGE_MAP, diagramFilters(mode, ALL));
      const markup = diagramMarkup(KNOWLEDGE_MAP, view).markup.value;
      const nodes = (markup.match(/class="node node-/g) ?? []).length;
      assert.equal(nodes, view.documents.length + view.concepts.length + view.features.length, mode);
    }
  });

  it("breaks words that are longer than a line", () => {
    assert.deepEqual(wrapText("GET /api/recipes/similar", 10, 3), ["GET", "/api/recip", "es/similar"]);
    assert.deepEqual(wrapText("one two three four", 7, 1), ["one tw…"]);
  });
});
