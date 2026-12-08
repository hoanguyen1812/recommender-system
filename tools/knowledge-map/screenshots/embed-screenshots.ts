import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

import type { KnowledgeMap } from "../knowledge-map.ts";
import { REPO_ROOT, SCREENSHOT_DIRECTORY } from "../core/paths.ts";
import type { Screenshots } from "../page/render-details.ts";

const EMBED_WIDTH = 1280;
const WEBP_QUALITY = 62;

interface SharpImage {
  resize(options: { width: number; withoutEnlargement: boolean }): SharpImage;
  webp(options: { quality: number }): SharpImage;
  toBuffer(): Promise<Buffer>;
}

type SharpFactory = (input: Buffer) => SharpImage;

function loadSharp(): SharpFactory | null {
  try {
    const requireFromWeb = createRequire(join(REPO_ROOT, "web", "package.json"));
    return requireFromWeb("sharp") as SharpFactory;
  } catch {
    return null;
  }
}

async function encode(file: Buffer, sharp: SharpFactory | null): Promise<string> {
  if (!sharp) {
    return `data:image/jpeg;base64,${file.toString("base64")}`;
  }
  const webp = await sharp(file).resize({ width: EMBED_WIDTH, withoutEnlargement: true }).webp({ quality: WEBP_QUALITY }).toBuffer();
  return `data:image/webp;base64,${webp.toString("base64")}`;
}

export interface EmbeddedScreenshots {
  screenshots: Screenshots;
  encoder: "webp" | "jpeg";
}

export async function embeddedScreenshots(map: KnowledgeMap): Promise<EmbeddedScreenshots> {
  const sharp = loadSharp();
  const screenshots: Screenshots = {};
  for (const feature of map.features) {
    const path = join(SCREENSHOT_DIRECTORY, `${feature.id}.jpg`);
    if (existsSync(path)) {
      screenshots[feature.id] = await encode(readFileSync(path), sharp);
    }
  }
  return { screenshots, encoder: sharp ? "webp" : "jpeg" };
}
