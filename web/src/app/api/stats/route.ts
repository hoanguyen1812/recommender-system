import type { NextRequest } from "next/server";
import { z } from "zod";

import { catalogStats } from "@/lib/server/preview/catalog-queries";
import { previewGet } from "@/lib/server/routes";

export function GET(request: NextRequest) {
  return previewGet(request, z.object({}), catalogStats);
}
