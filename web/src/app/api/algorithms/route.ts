import type { NextRequest } from "next/server";

import { listAlgorithms } from "@/lib/server/preview/catalog-queries";
import { algorithmParamsSchema } from "@/lib/server/preview/requests";
import { previewGet } from "@/lib/server/routes";

export function GET(request: NextRequest) {
  return previewGet(request, algorithmParamsSchema, (params) => listAlgorithms(params.useCase));
}
