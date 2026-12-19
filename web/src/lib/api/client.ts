import type { z } from "zod";

import { errorBodySchema } from "@/lib/api/schemas";
import { apiUrl } from "@/lib/base-path";

export interface FieldIssue {
  field: string;
  message: string;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: FieldIssue[];

  constructor(status: number, code: string, message: string, details: FieldIssue[] = []) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function isRetryable(error: unknown): boolean {
  if (error instanceof ApiError) {
    return error.status >= 500;
  }
  return true;
}

export type QueryValue = string | number | boolean | null | undefined | readonly string[];

export function toQueryString(params: Record<string, QueryValue>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === null || value === undefined || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      value.forEach((item) => search.append(key, item));
    } else {
      search.append(key, String(value));
    }
  }
  const query = search.toString();
  return query ? `?${query}` : "";
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function toApiError(status: number, payload: unknown): ApiError {
  const parsed = errorBodySchema.safeParse(payload);
  if (parsed.success) {
    const { code, message, details } = parsed.data.error;
    return new ApiError(status, code, message, details);
  }
  return new ApiError(status, "unexpected_response", `The server answered with status ${status}.`);
}

async function requestJson<T>(
  path: string,
  schema: z.ZodType<T>,
  init: RequestInit,
  extraHeaders: Record<string, string> = {},
): Promise<T> {
  const response = await fetch(apiUrl(path), {
    ...init,
    headers: { Accept: "application/json", "Content-Type": "application/json", ...extraHeaders },
  });
  const payload = await readJson(response);
  if (!response.ok) {
    throw toApiError(response.status, payload);
  }
  const parsed = schema.safeParse(payload);
  if (!parsed.success) {
    throw new ApiError(response.status, "contract_mismatch", "The server sent data in an unexpected shape.");
  }
  return parsed.data;
}

export function apiGet<T>(
  path: string,
  schema: z.ZodType<T>,
  signal?: AbortSignal,
  headers?: Record<string, string>,
): Promise<T> {
  return requestJson(path, schema, { method: "GET", signal }, headers);
}

export function apiPost<T>(path: string, body: unknown, schema: z.ZodType<T>): Promise<T> {
  return requestJson(path, schema, { method: "POST", body: JSON.stringify(body) });
}
