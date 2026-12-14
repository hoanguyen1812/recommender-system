import { connection, NextResponse, type NextRequest } from "next/server";
import type { z } from "zod";

import { appDatabase } from "@/lib/server/data/app-db";
import { datasetConnection, type DatasetDatabase } from "@/lib/server/data/db";
import { serverUserDataStore } from "@/lib/server/user-data/server-store";
import type { SqliteUserDataStore } from "@/lib/server/user-data/sqlite-store";
import { ROLE_HEADER } from "@/lib/user-data/api-contract";

import { AdminRepository } from "./admin-repository";

export const ADMIN_ROLE = "admin";

export interface AdminContext {
  repository: AdminRepository;
  userData: SqliteUserDataStore;
  dataset: DatasetDatabase | null;
}

class AdminRouteError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function errorResponse(status: number, code: string, message: string): NextResponse {
  return NextResponse.json({ error: { code, message } }, { status });
}

function queryObject(params: URLSearchParams): Record<string, string> {
  return Object.fromEntries(params.entries());
}

export function requireDataset(context: AdminContext): DatasetDatabase {
  if (!context.dataset) {
    throw new AdminRouteError(503, "data_not_loaded", "The recipe data is not loaded. Run npm run data:rebuild.");
  }
  return context.dataset;
}

function adminContext(): AdminContext {
  const { database: dataset } = datasetConnection();
  return {
    repository: new AdminRepository(appDatabase(), dataset),
    userData: serverUserDataStore(),
    dataset,
  };
}

export async function adminGet<P, T>(
  request: NextRequest,
  paramsSchema: z.ZodType<P>,
  handler: (context: AdminContext, params: P) => T | Promise<T>,
): Promise<NextResponse> {
  await connection();
  if (request.headers.get(ROLE_HEADER) !== ADMIN_ROLE) {
    return errorResponse(403, "admin_only", "Only the Admin role can view the stored data. Switch role to Admin.");
  }
  const parsed = paramsSchema.safeParse(queryObject(request.nextUrl.searchParams));
  if (!parsed.success) {
    const message = parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ");
    return errorResponse(422, "validation_error", message);
  }
  try {
    const result = await handler(adminContext(), parsed.data);
    return NextResponse.json(result, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    if (error instanceof AdminRouteError) {
      return errorResponse(error.status, error.code, error.message);
    }
    console.error(error);
    return errorResponse(500, "internal_error", "Something went wrong while reading the stored data.");
  }
}
