import type { NextRequest } from "next/server";

import { pantryRecommendations } from "@/lib/server/preview/recommendations";
import { pantryRequestSchema } from "@/lib/server/preview/requests";
import { previewPost } from "@/lib/server/routes";

export function POST(request: NextRequest) {
  return previewPost(request, pantryRequestSchema, pantryRecommendations);
}
