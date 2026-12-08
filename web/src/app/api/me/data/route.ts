import type { NextRequest } from "next/server";

import { userDataRoute } from "@/lib/server/user-data/http";

export function DELETE(request: NextRequest) {
  return userDataRoute(request, ({ store, role }) => store.clearData(role));
}
