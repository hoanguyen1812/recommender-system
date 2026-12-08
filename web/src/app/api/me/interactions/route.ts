import type { NextRequest } from "next/server";

import { userDataRoute } from "@/lib/server/user-data/http";

export function GET(request: NextRequest) {
  return userDataRoute(request, ({ store, role }) => store.listInteractions(role));
}
