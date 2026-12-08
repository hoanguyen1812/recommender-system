import type { NextRequest } from "next/server";

import { recipeFeatureQuerySchema } from "@/lib/admin/schemas";
import { adminGet, requireDataset } from "@/lib/server/admin/http";

export function GET(request: NextRequest) {
  return adminGet(request, recipeFeatureQuerySchema, (context, query) =>
    context.repository.recipeFeatures(requireDataset(context), query),
  );
}
