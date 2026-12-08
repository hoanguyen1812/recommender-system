import type { NextRequest } from "next/server";

import { userDataRoute } from "@/lib/server/user-data/http";

export async function DELETE(request: NextRequest, ctx: RouteContext<"/api/me/searches/[id]">) {
  const { id } = await ctx.params;
  return userDataRoute(request, ({ store, role }) => store.deleteSearch(role, id));
}
