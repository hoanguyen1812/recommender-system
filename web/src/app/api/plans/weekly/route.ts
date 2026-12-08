import type { NextRequest } from "next/server";

import { weeklyPlan } from "@/lib/server/preview/planners";
import { weeklyPlanRequestSchema } from "@/lib/server/preview/requests";
import { previewPost } from "@/lib/server/routes";

export function POST(request: NextRequest) {
  return previewPost(request, weeklyPlanRequestSchema, weeklyPlan);
}
