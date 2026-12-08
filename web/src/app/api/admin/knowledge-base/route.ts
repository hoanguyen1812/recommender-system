import type { NextRequest } from "next/server";
import { z } from "zod";

import { adminGet } from "@/lib/server/admin/http";
import { appDatabase } from "@/lib/server/data/app-db";
import { readKnowledgeBase } from "@/lib/server/data/knowledge-base";

export function GET(request: NextRequest) {
  return adminGet(request, z.object({}), () => readKnowledgeBase(appDatabase()));
}
