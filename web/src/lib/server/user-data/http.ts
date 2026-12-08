import { connection, NextResponse, type NextRequest } from "next/server";

import { ERROR_STATUS, ROLE_HEADER } from "@/lib/user-data/api-contract";
import { type SavingRole, savingRoleSchema } from "@/lib/user-data/schemas";
import { UserDataError } from "@/lib/user-data/store";

import { serverUserDataStore } from "./server-store";
import type { SqliteUserDataStore } from "./sqlite-store";

export interface UserDataContext {
  store: SqliteUserDataStore;
  role: SavingRole;
  body: unknown;
}

type Handler<T> = (context: UserDataContext) => Promise<T>;

function errorResponse(status: number, code: string, message: string): NextResponse {
  return NextResponse.json({ error: { code, message } }, { status });
}

const METHODS_WITH_BODY = new Set(["POST", "PUT", "PATCH"]);
const INVALID_JSON = Symbol("invalid-json");

async function readBody(request: NextRequest): Promise<unknown> {
  if (!METHODS_WITH_BODY.has(request.method)) {
    return undefined;
  }
  const text = await request.text();
  if (text === "") {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return INVALID_JSON;
  }
}

function failureResponse(error: unknown): NextResponse {
  if (error instanceof UserDataError) {
    return errorResponse(ERROR_STATUS[error.code], error.code, error.message);
  }
  console.error(error);
  return errorResponse(500, "internal_error", "Something went wrong while reading or saving your data.");
}

export async function userDataRoute<T>(request: NextRequest, handler: Handler<T>): Promise<NextResponse> {
  await connection();
  const role = savingRoleSchema.safeParse(request.headers.get(ROLE_HEADER));
  if (!role.success) {
    return errorResponse(403, "guest_role", "Only the Admin and User roles save data. Switch role to save.");
  }
  const body = await readBody(request);
  if (body === INVALID_JSON) {
    return errorResponse(400, "invalid_json", "The request body must be valid JSON.");
  }
  try {
    const result = await handler({ store: serverUserDataStore(), role: role.data, body });
    if (result === undefined) {
      return new NextResponse(null, { status: 204 });
    }
    return NextResponse.json(result, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    return failureResponse(error);
  }
}
