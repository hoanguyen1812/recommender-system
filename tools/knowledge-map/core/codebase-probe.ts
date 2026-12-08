import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

import type { CodebaseProbe } from "./validate.ts";

const PAGE_FILES = ["page.tsx", "page.ts", "route.ts"];

function withoutHashOrQuery(route: string): string {
  return route.split(/[?#]/)[0];
}

function dynamicSegmentDirectory(directory: string): string | undefined {
  return readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .find((name) => name.startsWith("[") && name.endsWith("]"));
}

function routeGroupDirectories(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name.startsWith("(") && entry.name.endsWith(")"))
    .map((entry) => join(directory, entry.name));
}

function resolveRoute(directory: string, segments: readonly string[]): boolean {
  if (segments.length === 0) {
    return PAGE_FILES.some((file) => existsSync(join(directory, file)));
  }
  const [segment, ...rest] = segments;
  const exact = join(directory, segment);
  if (existsSync(exact) && resolveRoute(exact, rest)) {
    return true;
  }
  const dynamic = dynamicSegmentDirectory(directory);
  if (dynamic && resolveRoute(join(directory, dynamic), rest)) {
    return true;
  }
  return routeGroupDirectories(directory).some((group) => resolveRoute(group, segments));
}

export function createCodebaseProbe(repoRoot: string): CodebaseProbe {
  const appDirectory = join(repoRoot, "web", "src", "app");
  return {
    fileExists: (pathFromRepoRoot) => existsSync(join(repoRoot, pathFromRepoRoot)),
    routeExists: (route) => {
      const segments = withoutHashOrQuery(route).split("/").filter(Boolean);
      return resolveRoute(appDirectory, segments);
    },
  };
}
