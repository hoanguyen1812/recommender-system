import { z } from "zod";

import { fridgeSettingsSchema } from "@/features/fridge/fridge-settings";

import type { UserDataErrorCode } from "./store";

export const ROLE_HEADER = "x-demo-role";
export const USER_DATA_API_BASE = "/api/me";

export const ERROR_STATUS: Record<UserDataErrorCode, number> = {
  not_found: 404,
  plan_exists: 409,
  validation_error: 422,
  storage_unavailable: 503,
};

export const USER_DATA_ERROR_CODES = Object.keys(ERROR_STATUS) as UserDataErrorCode[];

export const PREFERENCE_SCHEMAS = {
  fridge: fridgeSettingsSchema,
} as const;

type PreferenceKey = keyof typeof PREFERENCE_SCHEMAS;

export function isPreferenceKey(key: string): key is PreferenceKey {
  return Object.hasOwn(PREFERENCE_SCHEMAS, key);
}

export const savedIdSchema = z.object({ id: z.string() });

export const errorBodySchema = z.object({
  error: z.object({ code: z.string(), message: z.string() }),
});
