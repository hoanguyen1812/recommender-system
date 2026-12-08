import type { NextRequest } from "next/server";

import { groupPlan } from "@/lib/server/preview/planners";
import { groupPlanRequestSchema } from "@/lib/server/preview/requests";
import { previewPost } from "@/lib/server/routes";

export function POST(request: NextRequest) {
  return previewPost(request, groupPlanRequestSchema, groupPlan);
}
