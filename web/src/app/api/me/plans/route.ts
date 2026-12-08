import type { NextRequest } from "next/server";

import { userDataRoute } from "@/lib/server/user-data/http";
import type { SaveMealPlanRequest } from "@/lib/user-data/schemas";

export function GET(request: NextRequest) {
  return userDataRoute(request, ({ store, role }) => store.listPlans(role));
}

export function POST(request: NextRequest) {
  return userDataRoute(request, async ({ store, role, body }) => ({
    id: await store.savePlan(role, body as SaveMealPlanRequest),
  }));
}
