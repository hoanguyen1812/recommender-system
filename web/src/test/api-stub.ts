import { vi } from "vitest";

import { catalogStatsFixture, jsonResponse } from "@/test/fixtures";

export interface ApiCall {
  path: string;
  search: string;
  body: unknown;
}

export function stubApi(respond: (call: ApiCall) => Response): ApiCall[] {
  const calls: ApiCall[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input), "http://localhost");
      const body = typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
      const call = { path: url.pathname, search: url.search, body };
      calls.push(call);
      return respond(call);
    }),
  );
  return calls;
}

export function catalogResponse(call: ApiCall): Response | null {
  if (call.path === "/api/stats") {
    return jsonResponse(catalogStatsFixture);
  }
  if (call.path === "/api/algorithms") {
    return jsonResponse([]);
  }
  return null;
}
