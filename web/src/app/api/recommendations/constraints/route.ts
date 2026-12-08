import type { NextRequest } from "next/server";

import { constraintSearch } from "@/lib/server/preview/recommendations";
import { constraintSearchRequestSchema } from "@/lib/server/preview/requests";
import { previewPost } from "@/lib/server/routes";

export function POST(request: NextRequest) {
  return previewPost(request, constraintSearchRequestSchema, constraintSearch);
}
