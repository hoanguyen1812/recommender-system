import type { NextRequest } from "next/server";

import { suggestIngredients } from "@/lib/server/preview/catalog-queries";
import { ingredientParamsSchema } from "@/lib/server/preview/requests";
import { previewGet } from "@/lib/server/routes";

export function GET(request: NextRequest) {
  return previewGet(request, ingredientParamsSchema, suggestIngredients);
}
