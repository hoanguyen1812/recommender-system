import { writeFileSync } from "node:fs";
import { join } from "node:path";

import { KNOWLEDGE_MAP } from "../knowledge-map.ts";
import { courseMapHtml } from "../page/page.ts";
import { COURSE_MAP_DIRECTORY } from "../core/paths.ts";
import { knowledgeMapMarkdown } from "../core/report.ts";
import { embeddedScreenshots } from "../screenshots/embed-screenshots.ts";

const markdownPath = join(COURSE_MAP_DIRECTORY, "knowledge-map.md");
const htmlPath = join(COURSE_MAP_DIRECTORY, "course-map.html");
const today = new Date().toISOString().slice(0, 10);

function kilobytes(text: string): string {
  return `${Math.round(Buffer.byteLength(text, "utf8") / 1024)} KB`;
}

const { screenshots, encoder } = await embeddedScreenshots(KNOWLEDGE_MAP);
const html = courseMapHtml(KNOWLEDGE_MAP, today, screenshots);

writeFileSync(markdownPath, knowledgeMapMarkdown(KNOWLEDGE_MAP));
writeFileSync(htmlPath, html);
console.log(`Wrote ${markdownPath}`);
console.log(`Wrote ${htmlPath} (${kilobytes(html)}) with ${Object.keys(screenshots).length} embedded ${encoder} screenshots`);
if (encoder === "jpeg") {
  console.warn("sharp was not found in web/node_modules, so the screenshots are embedded at full size. Run npm install.");
}
