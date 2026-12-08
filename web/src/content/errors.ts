import { ApiError } from "@/lib/api/client";
import { UserDataError } from "@/lib/user-data/store";

import { USER_DATA_ERRORS } from "./roles";

const FRIENDLY_MESSAGES: Record<string, string> = {
  backend_unavailable: "We can't reach the recipe service right now. Try again in a moment.",
  backend_timeout: "The recipe service is taking too long to answer. Try again in a moment.",
  backend_error: "Something went wrong on our side. Try again.",
  internal_error: "Something went wrong on our side. Try again.",
  unexpected_response: "Something went wrong on our side. Try again.",
  contract_mismatch: "We got an answer we couldn't read. Try again.",
  invalid_json: "Something went wrong sending your request. Try again.",
  validation_error: "Some of your settings don't fit together. Check them and try again.",
  not_found: "We couldn't find that. It may not be in the collection.",
  unknown_algorithm: "That method isn't available. Pick another one.",
  unsupported_use_case: "That method can't answer this kind of question. Pick another one.",
};

const USER_INPUT_CODES = new Set(["unknown_ingredients", "unknown_recipe"]);

const FALLBACK_MESSAGE = "Something went wrong. Try again.";

export function friendlyErrorMessage(error: unknown): string {
  if (error instanceof UserDataError) {
    return USER_DATA_ERRORS[error.code];
  }
  if (!(error instanceof ApiError)) {
    return "We couldn't connect. Check your connection and try again.";
  }
  if (USER_INPUT_CODES.has(error.code)) {
    return error.message.replaceAll("the catalog", "our recipes");
  }
  return FRIENDLY_MESSAGES[error.code] ?? FALLBACK_MESSAGE;
}

export function isSilentError(error: unknown): boolean {
  return error instanceof ApiError && error.code === "request_cancelled";
}
