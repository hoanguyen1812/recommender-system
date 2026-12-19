import { existsSync, readdirSync, readFileSync } from "node:fs";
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

const API_PREFIX = "api";
const FLASK_ROUTE_DECORATOR = /@blueprint\.(?:get|post|put|patch|delete)\("([^"]+)"\)/g;

export function flaskApiRoutes(sources: readonly string[]): string[][] {
  return sources.flatMap((source) =>
    [...source.matchAll(FLASK_ROUTE_DECORATOR)].map((match) => [API_PREFIX, ...match[1].split("/").filter(Boolean)]),
  );
}

function isFlaskVariable(segment: string): boolean {
  return segment.startsWith("<") && segment.endsWith(">");
}

export function matchesFlaskRoute(pattern: readonly string[], segments: readonly string[]): boolean {
  return (
    pattern.length === segments.length &&
    pattern.every((part, index) => isFlaskVariable(part) || part === segments[index])
  );
}

function readFlaskRouteFiles(apiDirectory: string): string[] {
  if (!existsSync(apiDirectory)) {
    return [];
  }
  return readdirSync(apiDirectory)
    .filter((name) => name.endsWith(".py"))
    .map((name) => readFileSync(join(apiDirectory, name), "utf8"));
}

export function createCodebaseProbe(repoRoot: string): CodebaseProbe {
  const appDirectory = join(repoRoot, "web", "src", "app");
  const apiRoutes = flaskApiRoutes(readFlaskRouteFiles(join(repoRoot, "recipe_app", "api")));
  return {
    fileExists: (pathFromRepoRoot) => existsSync(join(repoRoot, pathFromRepoRoot)),
    routeExists: (route) => {
      const segments = withoutHashOrQuery(route).split("/").filter(Boolean);
      if (segments[0] === API_PREFIX) {
        return apiRoutes.some((pattern) => matchesFlaskRoute(pattern, segments));
      }
      return resolveRoute(appDirectory, segments);
    },
  };
}
