import { SearchX } from "lucide-react";

import { EmptyState } from "@/components/feedback/empty-state";
import { Button } from "@/components/ui/button";
import { fillTemplate } from "@/content/copy";
import { FRIDGE_COPY } from "@/content/fridge";
import type { FridgeResponse } from "@/lib/api/schemas";
import { formatInteger } from "@/lib/format";

import { activeFilterCount, type FridgeSettings, withoutFilters, withPatch } from "./fridge-settings";

interface FridgeNoResultsProps {
  response: FridgeResponse;
  settings: FridgeSettings;
  onChange: (next: FridgeSettings) => void;
}

export function FridgeNoResults({ response, settings, onChange }: FridgeNoResultsProps) {
  const noResults = FRIDGE_COPY.noResults;
  const hasSuggestions = response.suggestions.length > 0;
  const hasFilters = activeFilterCount(settings) > 0;
  return (
    <EmptyState icon={SearchX} title={noResults.title}>
      <div className="flex flex-col items-center gap-3">
        <p>{hasSuggestions ? noResults.withSuggestions : noResults.withoutSuggestions}</p>
        {hasSuggestions ? (
          <ul className="flex flex-col gap-2">
            {response.suggestions.map((suggestion) => (
              <li key={suggestion.label}>
                <Button
                  variant="outline"
                  className="h-auto min-h-9 whitespace-normal"
                  onClick={() => onChange(withPatch(settings, suggestion.patch))}
                >
                  {suggestion.label}
                  <span className="text-muted-foreground tabular-nums">
                    {fillTemplate(noResults.resultCount, { count: formatInteger(suggestion.resultCount) })}
                  </span>
                </Button>
              </li>
            ))}
          </ul>
        ) : null}
        {hasFilters ? (
          <Button variant="ghost" onClick={() => onChange(withoutFilters(settings))}>
            {noResults.clearFilters}
          </Button>
        ) : null}
      </div>
    </EmptyState>
  );
}
