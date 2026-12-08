import type { NextRequest } from "next/server";

import { userDataRoute } from "@/lib/server/user-data/http";

export async function POST(request: NextRequest, ctx: RouteContext<"/api/me/plans/[id]/duplicate">) {
  const { id } = await ctx.params;
  return userDataRoute(request, ({ store, role }) => store.duplicatePlanToNextWeek(role, id));
}
