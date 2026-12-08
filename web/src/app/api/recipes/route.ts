import type { NextRequest } from "next/server";

import { listRecipes } from "@/lib/server/preview/catalog-queries";
import { recipeListParamsSchema } from "@/lib/server/preview/requests";
import { previewGet } from "@/lib/server/routes";

export function GET(request: NextRequest) {
  return previewGet(request, recipeListParamsSchema, listRecipes);
}
