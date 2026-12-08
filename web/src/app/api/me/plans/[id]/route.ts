import type { NextRequest } from "next/server";

import { userDataRoute } from "@/lib/server/user-data/http";
import type { UpdateMealPlanRequest } from "@/lib/user-data/schemas";

export async function GET(request: NextRequest, ctx: RouteContext<"/api/me/plans/[id]">) {
  const { id } = await ctx.params;
  return userDataRoute(request, ({ store, role }) => store.getPlan(role, id));
}

export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/me/plans/[id]">) {
  const { id } = await ctx.params;
  return userDataRoute(request, ({ store, role, body }) => store.updatePlan(role, id, body as UpdateMealPlanRequest));
}

export async function DELETE(request: NextRequest, ctx: RouteContext<"/api/me/plans/[id]">) {
  const { id } = await ctx.params;
  return userDataRoute(request, ({ store, role }) => store.deletePlan(role, id));
}
