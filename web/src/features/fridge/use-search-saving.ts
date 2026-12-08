import { useCallback, useEffect, useMemo, useRef } from "react";

import { showToast } from "@/components/feedback/toast";
import { KITCHEN_COPY } from "@/content/kitchen";
import type { FridgeItem, FridgeResponse } from "@/lib/api/schemas";
import { searchQueryKey } from "@/lib/user-data/local-store";
import { useRecordOpened, useSaveSearch } from "@/lib/user-data/queries";
import { useSavingRole } from "@/lib/user-data/role-store";
import type { SaveSearchRequest } from "@/lib/user-data/schemas";

import type { FridgeSettings } from "./fridge-settings";

export const SEARCH_SETTLE_MS = 3000;

const RESPONSE_KEYS = {
  cook_now: "cookNow",
  almost_there: "almostThere",
  shopping_needed: "shoppingNeeded",
} as const;

export function searchRequestFrom(settings: FridgeSettings, response: FridgeResponse): SaveSearchRequest {
  const { counts } = response;
  return {
    ingredients: settings.ingredients,
    useStaples: settings.useStaples,
    staples: settings.staples,
    filters: {
      exclude: settings.exclude,
      diet: settings.diet,
      maxDurationMinutes: settings.maxDurationMinutes,
      categories: settings.categories,
      maxMissing: settings.maxMissing,
      sort: settings.sort,
    },
    resultCount: counts.cookNow + counts.almostThere + counts.shoppingNeeded,
  };
}

export function rankInBucket(response: FridgeResponse, item: FridgeItem): number {
  const list = response.buckets[RESPONSE_KEYS[item.bucket]];
  const index = list.findIndex((candidate) => candidate.recipe.id === item.recipe.id);
  return index + 1 || 1;
}

interface SearchSaving {
  recordOpened: (item: FridgeItem) => void;
}

interface SettledSearch {
  key: string;
  role: string;
  request: SaveSearchRequest;
}

export function useSearchSaving(
  settings: FridgeSettings,
  response: FridgeResponse | undefined,
  isSettled: boolean,
): SearchSaving {
  const role = useSavingRole();
  const { mutateAsync: saveSearch } = useSaveSearch();
  const { mutateAsync: saveOpened } = useRecordOpened();
  const savedIds = useRef(new Map<string, Promise<string>>());
  const lastSettled = useRef<SettledSearch | null>(null);
  const canSave = role !== null && isSettled && settings.ingredients.length > 0;
  const settled = useMemo<SettledSearch | null>(() => {
    if (!canSave || !role || !response) {
      return null;
    }
    const request = searchRequestFrom(settings, response);
    return { key: `${role}:${searchQueryKey(request)}`, role, request };
  }, [canSave, role, settings, response]);

  useEffect(() => {
    if (settled) {
      lastSettled.current = settled;
    }
  }, [settled]);

  const ensureSaved = useCallback(
    (search: SettledSearch) => {
      const known = savedIds.current.get(search.key);
      if (known) {
        return known;
      }
      const saving = saveSearch(search.request);
      savedIds.current.set(search.key, saving);
      saving.catch(() => {
        savedIds.current.delete(search.key);
        showToast(KITCHEN_COPY.saveFailed);
      });
      return saving;
    },
    [saveSearch],
  );

  useEffect(() => {
    if (!settled) {
      return;
    }
    const timer = setTimeout(() => void ensureSaved(settled), SEARCH_SETTLE_MS);
    return () => clearTimeout(timer);
  }, [settled, ensureSaved]);

  const recordOpened = useCallback(
    (item: FridgeItem) => {
      const shownSearch = settled ?? lastSettled.current;
      if (!shownSearch || shownSearch.role !== role || !response) {
        return;
      }
      const opened = {
        recipeId: item.recipe.id,
        recipeName: item.recipe.name,
        bucket: item.bucket,
        rank: rankInBucket(response, item),
      };
      ensureSaved(shownSearch)
        .then((searchId) => saveOpened({ searchId, opened }))
        .catch(() => showToast(KITCHEN_COPY.saveFailed));
    },
    [settled, role, response, ensureSaved, saveOpened],
  );

  return { recordOpened };
}
