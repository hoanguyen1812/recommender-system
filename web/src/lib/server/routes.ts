import { connection, NextResponse, type NextRequest } from "next/server";
import type { z } from "zod";

import { datasetRepositories } from "@/lib/server/preview/catalog";
import { PreviewError } from "@/lib/server/preview/errors";
import { paramsToObject } from "@/lib/server/preview/requests";

const RECIPE_ID_PATTERN = /^\d+$/;

export function errorResponse(status: number, code: string, message: string): NextResponse {
  return NextResponse.json({ error: { code, message } }, { status });
}

function validationResponse(error: z.ZodError): NextResponse {
  const details = error.issues.map((issue) => ({
    field: issue.path.join(".") || "body",
    message: issue.message,
  }));
  const summary = details.map((detail) => `${detail.field}: ${detail.message}`).join("; ");
  return NextResponse.json({ error: { code: "validation_error", message: summary, details } }, { status: 422 });
}

function answer<T>(produce: () => T): NextResponse {
  try {
    datasetRepositories();
    return NextResponse.json(produce());
  } catch (error) {
    if (error instanceof PreviewError) {
      return errorResponse(error.status, error.code, error.message);
    }
    console.error(error);
    return errorResponse(500, "internal_error", "Something went wrong while preparing the preview data.");
  }
}

export async function previewGet<P, T>(
  request: NextRequest,
  paramsSchema: z.ZodType<P>,
  handler: (params: P) => T,
): Promise<NextResponse> {
  await connection();
  const parsed = paramsSchema.safeParse(paramsToObject(request.nextUrl.searchParams));
  if (!parsed.success) {
    return validationResponse(parsed.error);
  }
  return answer(() => handler(parsed.data));
}

export async function previewRecipeGet<P, T>(
  request: NextRequest,
  params: Promise<{ id: string }>,
  paramsSchema: z.ZodType<P>,
  handler: (recipeId: number, params: P) => T,
): Promise<NextResponse> {
  await connection();
  const { id } = await params;
  if (!RECIPE_ID_PATTERN.test(id)) {
    return errorResponse(404, "not_found", `Recipe ${id} does not exist`);
  }
  const parsed = paramsSchema.safeParse(paramsToObject(request.nextUrl.searchParams));
  if (!parsed.success) {
    return validationResponse(parsed.error);
  }
  return answer(() => handler(Number(id), parsed.data));
}

export async function previewPost<B, T>(
  request: NextRequest,
  bodySchema: z.ZodType<B>,
  handler: (body: B) => T,
): Promise<NextResponse> {
  const text = await request.text();
  const body = parseJson(text);
  if (body === INVALID_JSON) {
    return errorResponse(400, "invalid_json", "The request body must be valid JSON.");
  }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return validationResponse(parsed.error);
  }
  return answer(() => handler(parsed.data));
}

const INVALID_JSON = Symbol("invalid-json");

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return INVALID_JSON;
  }
}
