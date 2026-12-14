import type { NextRequest } from "next/server";
import { z } from "zod";

import { adminGet } from "@/lib/server/admin/http";
import { SAVING_ROLES } from "@/lib/user-data/schemas";

export function GET(request: NextRequest) {
  return adminGet(request, z.object({}), ({ userData }) =>
    Promise.all(
      SAVING_ROLES.map(async (userId) => {
        const { searches, plans, ratings } = await userData.exportData(userId);
        return { userId, searches, plans, ratings };
      }),
    ),
  );
}
