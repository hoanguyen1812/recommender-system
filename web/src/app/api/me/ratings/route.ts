import type { NextRequest } from "next/server";

import { userDataRoute } from "@/lib/server/user-data/http";

export function GET(request: NextRequest) {
  return userDataRoute(request, async ({ store, role }) => ({ ratings: await store.listRatings(role) }));
}
