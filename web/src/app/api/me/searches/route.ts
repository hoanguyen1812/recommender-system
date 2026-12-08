import type { NextRequest } from "next/server";

import { userDataRoute } from "@/lib/server/user-data/http";
import { searchLimitFrom } from "@/lib/server/user-data/params";
import type { SaveSearchRequest } from "@/lib/user-data/schemas";

export function GET(request: NextRequest) {
  return userDataRoute(request, ({ store, role }) =>
    store.listSearches(role, searchLimitFrom(request.nextUrl.searchParams)),
  );
}

export function POST(request: NextRequest) {
  return userDataRoute(request, async ({ store, role, body }) => ({
    id: await store.saveSearch(role, body as SaveSearchRequest),
  }));
}
