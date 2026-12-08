import type { NextRequest } from "next/server";

import { resolveIngredientTerms } from "@/lib/server/preview/fridge";
import { ingredientResolveRequestSchema } from "@/lib/server/preview/requests";
import { previewPost } from "@/lib/server/routes";

export function POST(request: NextRequest) {
  return previewPost(request, ingredientResolveRequestSchema, resolveIngredientTerms);
}
