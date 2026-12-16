import { writeFileSync } from "node:fs";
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

describe.runIf(process.env.CAPTURE_GOLDEN === "1")("golden snapshot capture", () => {
  it("records every golden case", async () => {
    const responses: Record<string, GoldenResponse> = {};
    for (const goldenCase of GOLDEN_CASES) {
      expect(responses[goldenCase.name], `duplicate case ${goldenCase.name}`).toBeUndefined();
      responses[goldenCase.name] = await runGoldenCase(goldenCase);
    }
    writeFileSync(path.join(GOLDEN_FOLDER, "responses.json"), `${JSON.stringify(responses)}\n`);
  }, 300_000);

  it("records the preview sample", () => {
    const { database } = datasetConnection();
    expect(database).not.toBeNull();
    const recipes = new SqliteRecipeRepository(database!).previewRecipes();
    writeFileSync(path.join(GOLDEN_FOLDER, "preview-catalog.json"), `${JSON.stringify(recipes)}\n`);
  });
});
