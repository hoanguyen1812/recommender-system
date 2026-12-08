import type { z } from "zod";

import { fillTemplate } from "@/content/copy";
import { KITCHEN_COPY } from "@/content/kitchen";

import { type MealPlan, PLAN_NAME_MAX, type SaveMealPlanRequest, type SaveSearchRequest } from "./schemas";
import { UserDataError } from "./store";

const MAX_COPY_ATTEMPTS = 50;

function sortedUnique(values: readonly string[]): string[] {
  return [...new Set(values.map((value) => value.trim().toLowerCase()))].sort();
}

export function searchQueryKey(search: SaveSearchRequest): string {
  const { filters } = search;
  return JSON.stringify({
    ingredients: sortedUnique(search.ingredients),
    staples: search.useStaples ? sortedUnique(search.staples) : [],
    exclude: sortedUnique(filters.exclude),
    diet: filters.diet,
    maxDurationMinutes: filters.maxDurationMinutes,
    categories: sortedUnique(filters.categories),
    maxMissing: filters.maxMissing,
  });
}

export function planNameKey(name: string): string {
  return name.trim().toLocaleLowerCase("en");
}

export function samePlanName(first: string, second: string): boolean {
  return planNameKey(first) === planNameKey(second);
}

export function newestFirst<T extends { updatedAt: string }>(items: readonly T[]): T[] {
  return [...items].sort((first, second) => second.updatedAt.localeCompare(first.updatedAt));
}

export function plansInDisplayOrder(plans: readonly MealPlan[]): MealPlan[] {
  return [...plans].sort(
    (first, second) =>
      second.weekStart.localeCompare(first.weekStart) || second.updatedAt.localeCompare(first.updatedAt),
  );
}

export function sortedItems(items: SaveMealPlanRequest["items"]): SaveMealPlanRequest["items"] {
  return [...items].sort((first, second) => first.day - second.day || first.position - second.position);
}

export function validated<T>(schema: z.ZodType<T>, value: unknown): T {
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    throw new UserDataError("validation_error", parsed.error.issues.map((issue) => issue.message).join("; "));
  }
  return parsed.data;
}

export function notFound(what: string): UserDataError {
  return new UserDataError("not_found", `${what} was not found.`);
}

export function planExists(): UserDataError {
  return new UserDataError("plan_exists", "You already have a plan with that name for that week.");
}

function copyName(name: string, attempt: number): string {
  const { copySuffix, copySuffixNumbered } = KITCHEN_COPY.plans;
  const suffix = attempt === 1 ? copySuffix : fillTemplate(copySuffixNumbered, { n: String(attempt) });
  return `${name.slice(0, PLAN_NAME_MAX - suffix.length - 1)} ${suffix}`;
}

export function firstFreePlanName(name: string, isTaken: (candidate: string) => boolean): string {
  if (!isTaken(name)) {
    return name;
  }
  for (let attempt = 1; attempt <= MAX_COPY_ATTEMPTS; attempt += 1) {
    const candidate = copyName(name, attempt);
    if (!isTaken(candidate)) {
      return candidate;
    }
  }
  throw planExists();
}
