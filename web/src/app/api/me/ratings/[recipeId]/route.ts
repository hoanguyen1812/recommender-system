import type { NextRequest } from "next/server";

import { userDataRoute } from "@/lib/server/user-data/http";
import { recipeIdFrom } from "@/lib/server/user-data/params";
import { ratingBodySchema } from "@/lib/user-data/schemas";
import { validated } from "@/lib/user-data/store-rules";

export async function PUT(request: NextRequest, ctx: RouteContext<"/api/me/ratings/[recipeId]">) {
  const { recipeId } = await ctx.params;
  return userDataRoute(request, ({ store, role, body }) => {
    const id = recipeIdFrom(recipeId);
    const rating = validated(ratingBodySchema, body);
    return store.rateRecipe(role, { recipeId: id, ...rating });
  });
}

export async function DELETE(request: NextRequest, ctx: RouteContext<"/api/me/ratings/[recipeId]">) {
  const { recipeId } = await ctx.params;
  return userDataRoute(request, ({ store, role }) => store.removeRating(role, recipeIdFrom(recipeId)));
}
