import type { NextRequest } from "next/server";

import { fridgeRecommendations } from "@/lib/server/preview/fridge";
import { fridgeRequestSchema } from "@/lib/server/preview/requests";
import { previewPost } from "@/lib/server/routes";

export function POST(request: NextRequest) {
  return previewPost(request, fridgeRequestSchema, fridgeRecommendations);
}
