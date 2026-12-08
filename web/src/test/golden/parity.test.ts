import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it, vi } from "vitest";

import { GOLDEN_CASES, runGoldenCase, type GoldenResponse } from "./cases";

vi.mock("next/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next/server")>();
  return { ...actual, connection: async () => undefined };
});

const GOLDEN_FILE = path.join(import.meta.dirname, "responses.json");
const goldenResponses = JSON.parse(readFileSync(GOLDEN_FILE, "utf8")) as Record<string, GoldenResponse>;

describe.skipIf(process.env.CAPTURE_GOLDEN === "1")("parity with the catalog.json build", () => {
  it("covers every recorded golden case", () => {
    expect(GOLDEN_CASES.map((goldenCase) => goldenCase.name).sort()).toEqual(Object.keys(goldenResponses).sort());
  });

  it.each(GOLDEN_CASES.map((goldenCase) => [goldenCase.name, goldenCase] as const))(
    "%s answers exactly as before",
    async (name, goldenCase) => {
      const actual = await runGoldenCase(goldenCase);
      expect(actual).toStrictEqual(goldenResponses[name]);
    },
  );
});
