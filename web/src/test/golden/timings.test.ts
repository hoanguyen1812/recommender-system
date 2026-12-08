import { writeFileSync } from "node:fs";
import path from "node:path";

import { describe, it, vi } from "vitest";

import { GOLDEN_CASES, runGoldenCase, type GoldenCase } from "./cases";

vi.mock("next/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next/server")>();
  return { ...actual, connection: async () => undefined };
});

const WARM_CALLS = 20;
const TIMED_CASE_NAMES = [
  "health",
  "stats",
  "algorithms:pantry",
  "ingredients:chick:10",
  "resolve:0",
  "recipe:3821",
  "recipes:soup:relevance:",
  "recipes::name:",
  "recipes:paging:15",
  "fridge:1:defaults",
  "fridge:2:vegetarian-30min",
  "pantry:hybrid:0:none",
  "similar:content_based:3821",
  "constraints:knowledge_based:protein-mains",
  "weekly:quick-light:null",
  "group:protein-mains:least_misery",
];

function percentile(sorted: readonly number[], share: number): number {
  const index = Math.min(sorted.length - 1, Math.ceil(share * sorted.length) - 1);
  return sorted[index];
}

function roundedMilliseconds(value: number): number {
  return Math.round(value * 100) / 100;
}

async function timeCase(goldenCase: GoldenCase) {
  const startedCold = performance.now();
  await runGoldenCase(goldenCase);
  const firstCall = performance.now() - startedCold;
  const durations: number[] = [];
  for (let call = 0; call < WARM_CALLS; call += 1) {
    const started = performance.now();
    await runGoldenCase(goldenCase);
    durations.push(performance.now() - started);
  }
  durations.sort((first, second) => first - second);
  return {
    name: goldenCase.name,
    firstCallMs: roundedMilliseconds(firstCall),
    p50Ms: roundedMilliseconds(percentile(durations, 0.5)),
    p95Ms: roundedMilliseconds(percentile(durations, 0.95)),
  };
}

describe.runIf(process.env.MEASURE_TIMINGS)("in-process API timings", () => {
  it("times the representative golden cases", async () => {
    const label = process.env.MEASURE_TIMINGS ?? "run";
    const results = [];
    for (const name of TIMED_CASE_NAMES) {
      const goldenCase = GOLDEN_CASES.find((candidate) => candidate.name === name);
      if (!goldenCase) {
        throw new Error(`No golden case named ${name}`);
      }
      results.push(await timeCase(goldenCase));
    }
    console.table(results);
    writeFileSync(path.join(import.meta.dirname, `timings-${label}.json`), `${JSON.stringify(results, null, 2)}\n`);
  }, 300_000);
});
