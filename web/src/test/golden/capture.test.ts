import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it, vi } from "vitest";

import { datasetConnection } from "@/lib/server/data/db";
import { SqliteRecipeRepository } from "@/lib/server/data/recipe-repository";

import { GOLDEN_CASES, runGoldenCase, type GoldenResponse } from "./cases";

vi.mock("next/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next/server")>();
  return { ...actual, connection: async () => undefined };
});

const GOLDEN_FOLDER = import.meta.dirname;
const outputFolder = process.env.GOLDEN_OUTPUT_FOLDER ? path.resolve(process.env.GOLDEN_OUTPUT_FOLDER) : null;

describe.runIf(process.env.CAPTURE_GOLDEN === "1")("golden snapshot capture", () => {
  it("records every golden case", async () => {
    const responses: Record<string, GoldenResponse> = {};
    for (const goldenCase of GOLDEN_CASES) {
      expect(responses[goldenCase.name], `duplicate case ${goldenCase.name}`).toBeUndefined();
      responses[goldenCase.name] = await runGoldenCase(goldenCase);
    }
    const folder = outputFolder ?? GOLDEN_FOLDER;
    mkdirSync(folder, { recursive: true });
    writeFileSync(path.join(folder, "responses.json"), `${JSON.stringify(responses)}\n`);
    if (outputFolder !== null) {
      writeFileSync(path.join(outputFolder, "cases.json"), `${JSON.stringify(GOLDEN_CASES)}\n`);
    }
  }, 300_000);

  it.runIf(outputFolder !== null)("records the preview sample for a diff", () => {
    const { database } = datasetConnection();
    expect(database).not.toBeNull();
    const recipes = new SqliteRecipeRepository(database!).previewRecipes();
    writeFileSync(path.join(outputFolder!, "preview-catalog.json"), `${JSON.stringify(recipes)}\n`);
  });
});
