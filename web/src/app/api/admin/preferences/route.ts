import type { NextRequest } from "next/server";
import { z } from "zod";

import { adminGet } from "@/lib/server/admin/http";

export function GET(request: NextRequest) {
  return adminGet(request, z.object({}), ({ repository }) => repository.preferences());
}
