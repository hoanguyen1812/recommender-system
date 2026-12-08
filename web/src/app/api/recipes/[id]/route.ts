import type { NextRequest } from "next/server";

import { getRecipe } from "@/lib/server/preview/catalog-queries";
import { portionParamsSchema } from "@/lib/server/preview/requests";
import { previewRecipeGet } from "@/lib/server/routes";

export function GET(request: NextRequest, ctx: RouteContext<"/api/recipes/[id]">) {
  return previewRecipeGet(request, ctx.params, portionParamsSchema, (recipeId, params) =>
    getRecipe(recipeId, params.portionGrams),
  );
}
