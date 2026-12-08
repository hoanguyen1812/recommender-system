import type { NextRequest } from "next/server";

import { similarRecipes } from "@/lib/server/preview/recommendations";
import { similarParamsSchema } from "@/lib/server/preview/requests";
import { previewRecipeGet } from "@/lib/server/routes";

export function GET(request: NextRequest, ctx: RouteContext<"/api/recipes/[id]/similar">) {
  return previewRecipeGet(request, ctx.params, similarParamsSchema, similarRecipes);
}
