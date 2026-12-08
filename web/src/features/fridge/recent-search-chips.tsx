"use client";

import { History } from "lucide-react";
import { useId } from "react";

import { fillTemplate } from "@/content/copy";
import { KITCHEN_COPY } from "@/content/kitchen";
import { useSavedSearches } from "@/lib/user-data/queries";
import type { SavedSearch } from "@/lib/user-data/schemas";

export const RECENT_CHIP_COUNT = 5;
const NAMES_PER_CHIP = 3;

export function shortIngredientList(ingredients: readonly string[]): string {
  const shown = ingredients.slice(0, NAMES_PER_CHIP).join(", ");
  const hidden = ingredients.length - NAMES_PER_CHIP;
  if (hidden <= 0) {
    return shown;
  }
  return `${shown} ${fillTemplate(KITCHEN_COPY.chips.more, { count: String(hidden) })}`;
}

export function RecentSearchChips({ onPick }: { onPick: (search: SavedSearch) => void }) {
  const headingId = useId();
  const { data } = useSavedSearches(RECENT_CHIP_COUNT);
  if (!data || data.length === 0) {
    return null;
  }
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2">
      <h2 id={headingId} className="flex items-center gap-1.5 text-helper font-medium text-muted-foreground">
        <History className="size-4.5" aria-hidden />
        {KITCHEN_COPY.chips.label}
      </h2>
      <ul className="flex flex-wrap gap-1.5">
        {data.map((search) => (
          <li key={search.id}>
            <button
              type="button"
              onClick={() => onPick(search)}
              className="inline-flex min-h-9 items-center rounded-full border bg-background px-3 text-helper hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              {shortIngredientList(search.ingredients)}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
