// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { cn, TYPE_SCALE } from "@/lib/utils";

const SOURCE_ROOT = path.resolve(import.meta.dirname, "..");
const HARD_CODED_SIZE = /(?<![\w-])text-(?:xs|sm|base|lg|[2-9]?xl|\[[\d.]+(?:px|rem|em)\])(?![\w-])/g;

function listComponentFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      return listComponentFiles(fullPath);
    }
    const isComponent = entry.name.endsWith(".tsx") && !entry.name.endsWith(".test.tsx");
    return isComponent ? [fullPath] : [];
  });
}

function findHardCodedSizes(filePath: string): string[] {
  const lines = readFileSync(filePath, "utf8").split("\n");
  return lines.flatMap((line, index) => {
    const matches = line.match(HARD_CODED_SIZE) ?? [];
    const location = `${path.relative(SOURCE_ROOT, filePath)}:${index + 1}`;
    return matches.map((match) => `${location} ${match}`);
  });
}

function findDirectClassMergerImports(filePath: string): string[] {
  const usesUnconfiguredMerger = readFileSync(filePath, "utf8").includes('from "cn"');
  return usesUnconfiguredMerger ? [path.relative(SOURCE_ROOT, filePath)] : [];
}

describe("typography", () => {
  it("uses the type scale tokens instead of hard-coded text sizes", () => {
    const offenders = listComponentFiles(SOURCE_ROOT).flatMap(findHardCodedSizes);

    expect(offenders).toEqual([]);
  });

  it("defines every type scale token in the theme", () => {
    const globalStyles = readFileSync(path.join(SOURCE_ROOT, "app/globals.css"), "utf8");
    const missing = TYPE_SCALE.filter((token) => !globalStyles.includes(`--text-${token}:`));

    expect(missing).toEqual([]);
  });

  it("merges a type scale size with a text colour without dropping either", () => {
    expect(cn("text-primary-foreground", "text-helper")).toBe("text-primary-foreground text-helper");
    expect(cn("text-helper text-muted-foreground", "text-body")).toBe("text-muted-foreground text-body");
  });

  it("imports cn from the configured helper so the type scale is known", () => {
    const offenders = listComponentFiles(SOURCE_ROOT).flatMap(findDirectClassMergerImports);

    expect(offenders).toEqual([]);
  });
});
