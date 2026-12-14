import type { SavedDataSeed } from "./screenshot-targets.ts";

export const SAVED_DATA_ROUTE_PATTERN = "**/api/me/**";

export interface MockResponse {
  status: number;
  body?: unknown;
}

const API_PREFIX = "/api/me";
const PLAN_PATH = /^\/plans\/([^/]+)$/;
const SAVED_ID = "screenshot";

function readResponse(seed: SavedDataSeed, path: string, searchParams: URLSearchParams): MockResponse {
  if (path === "/searches") {
    const limit = Number(searchParams.get("limit") ?? seed.searches.length);
    return { status: 200, body: seed.searches.slice(0, limit) };
  }
  if (path === "/plans") {
    return { status: 200, body: seed.plans };
  }
  const planMatch = PLAN_PATH.exec(path);
  if (planMatch) {
    const plan = seed.plans.find((candidate) => candidate.id === decodeURIComponent(planMatch[1]));
    return plan ? { status: 200, body: plan } : notFound();
  }
  if (path.startsWith("/preferences/")) {
    return { status: 200, body: { value: null } };
  }
  if (path === "/interactions") {
    return { status: 200, body: [] };
  }
  if (path === "/ratings") {
    return { status: 200, body: { ratings: seed.ratings ?? [] } };
  }
  if (path === "/export") {
    return {
      status: 200,
      body: { exportedAt: new Date(0).toISOString(), role: "user", ratings: [], ...seed },
    };
  }
  return notFound();
}

function notFound(): MockResponse {
  return { status: 404, body: { error: { code: "not_found", message: "Not in the screenshot data." } } };
}

function writeResponse(method: string, path: string): MockResponse {
  const createsItem = method === "POST" && (path === "/searches" || path === "/plans");
  return createsItem ? { status: 200, body: { id: SAVED_ID } } : { status: 204 };
}

export function savedDataResponse(seed: SavedDataSeed, method: string, url: string): MockResponse {
  const { pathname, searchParams } = new URL(url);
  const path = pathname.slice(API_PREFIX.length);
  if (method === "GET") {
    return readResponse(seed, path, searchParams);
  }
  return writeResponse(method, path);
}
