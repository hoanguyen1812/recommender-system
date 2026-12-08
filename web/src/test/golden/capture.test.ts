import { writeFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it, vi } from "vitest";

import { GOLDEN_CASES, runGoldenCase, type GoldenResponse } from "./cases";

vi.mock("next/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next/server")>();
  return { ...actual, connection: async () => undefined };
});

const GOLDEN_FILE = path.join(import.meta.dirname, "responses.json");

describe.runIf(process.env.CAPTURE_GOLDEN === "1")("golden snapshot capture", () => {
  it("records every golden case", async () => {
    const responses: Record<string, GoldenResponse> = {};
    for (const goldenCase of GOLDEN_CASES) {
      expect(responses[goldenCase.name], `duplicate case ${goldenCase.name}`).toBeUndefined();
      responses[goldenCase.name] = await runGoldenCase(goldenCase);
    }
    writeFileSync(GOLDEN_FILE, `${JSON.stringify(responses)}\n`);
  }, 300_000);
});
