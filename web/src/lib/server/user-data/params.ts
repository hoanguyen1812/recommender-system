import { z } from "zod";

import { isPreferenceKey, PREFERENCE_SCHEMAS } from "@/lib/user-data/api-contract";
import { SEARCH_HISTORY_LIMIT } from "@/lib/user-data/schemas";
import { notFound, validated } from "@/lib/user-data/store-rules";

const MAX_LISTED_SEARCHES = 1000;

const searchLimitSchema = z.coerce.number().int().min(1).max(MAX_LISTED_SEARCHES).default(SEARCH_HISTORY_LIMIT);

export function searchLimitFrom(params: URLSearchParams): number {
  return validated(searchLimitSchema, params.get("limit") ?? undefined);
}

export function preferenceSchemaFor(key: string): z.ZodType<unknown> {
  if (!isPreferenceKey(key)) {
    throw notFound(`The preference "${key}"`);
  }
  return PREFERENCE_SCHEMAS[key];
}
