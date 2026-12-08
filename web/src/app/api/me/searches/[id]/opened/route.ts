import type { NextRequest } from "next/server";

import { userDataRoute } from "@/lib/server/user-data/http";
import type { OpenedRecipeRequest } from "@/lib/user-data/schemas";

export async function POST(request: NextRequest, ctx: RouteContext<"/api/me/searches/[id]/opened">) {
  const { id } = await ctx.params;
  return userDataRoute(request, ({ store, role, body }) => store.recordOpened(role, id, body as OpenedRecipeRequest));
}
