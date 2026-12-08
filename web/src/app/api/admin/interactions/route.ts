import type { NextRequest } from "next/server";

import { interactionQuerySchema } from "@/lib/admin/schemas";
import { adminGet } from "@/lib/server/admin/http";

export function GET(request: NextRequest) {
  return adminGet(request, interactionQuerySchema, ({ repository }, query) => repository.interactions(query));
}
