"use client";

import { RotateCw, Search, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { EmptyState } from "@/components/feedback/empty-state";
import { ErrorState } from "@/components/feedback/error-state";
import { LoadingList } from "@/components/feedback/loading-list";
import { showToast } from "@/components/feedback/toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { fillTemplate } from "@/content/copy";
import { friendlyErrorMessage } from "@/content/errors";
import { FRIDGE_COPY } from "@/content/fridge";
import { KITCHEN_COPY } from "@/content/kitchen";
import { withSavedSearch } from "@/features/fridge/fridge-settings";
import { getFridgeSettings, setFridgeSettings } from "@/features/fridge/fridge-store";
import { formatDateTime, formatInteger } from "@/lib/format";
import { useDeleteSearch, useSavedSearches } from "@/lib/user-data/queries";
import type { SavedSearch, SearchFilters } from "@/lib/user-data/schemas";
import { recipeHref } from "@/lib/recipe-links";

const copy = KITCHEN_COPY.searches;
export const KITCHEN_SEARCH_COUNT = 20;

function dietLabel(diet: SearchFilters["diet"]): string | null {
  return FRIDGE_COPY.dietOptions.find((option) => option.value === diet)?.label ?? null;
}

export function filterLabels(search: SavedSearch): string[] {
  const { filters } = search;
  const labels: string[] = [search.useStaples ? copy.staplesOn : copy.staplesOff];
  const diet = dietLabel(filters.diet);
  if (diet) {
    labels.push(diet);
  }
  if (filters.maxDurationMinutes !== null) {
    labels.push(fillTemplate(copy.time, { minutes: String(filters.maxDurationMinutes) }));
  }
  if (filters.maxMissing === 0) {
    labels.push(copy.noMissing);
  } else if (filters.maxMissing !== null) {
    labels.push(fillTemplate(copy.missing, { count: String(filters.maxMissing) }));
  }
  if (filters.exclude.length > 0) {
    labels.push(fillTemplate(copy.avoid, { list: filters.exclude.join(", ") }));
  }
  return labels;
}

function OpenedRecipes({ search }: { search: SavedSearch }) {
  if (search.opened.length === 0) {
    return <p className="text-body text-muted-foreground">{copy.noneOpened}</p>;
  }
  return (
    <div className="flex flex-col gap-1">
      <p className="text-control font-medium">{copy.opened}</p>
      <ul className="flex flex-col gap-0.5 text-body">
        {search.opened.map((recipe) => (
          <li key={recipe.recipeId}>
            <Link
              href={recipeHref(recipe.recipeId)}
              className="text-primary underline-offset-4 hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              {recipe.recipeName}
            </Link>
            {recipe.openCount > 1 ? (
              <span className="text-muted-foreground">
                {" · "}
                {fillTemplate(copy.openedTimes, { count: formatInteger(recipe.openCount) })}
              </span>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

function SavedSearchCard({ search }: { search: SavedSearch }) {
  const router = useRouter();
  const deleteSearch = useDeleteSearch();
  const ingredients = search.ingredients.join(", ");

  function searchAgain() {
    setFridgeSettings(withSavedSearch(getFridgeSettings(), search));
    router.push("/pantry");
  }

  function remove() {
    deleteSearch.mutate(search.id, {
      onSuccess: () => showToast(copy.deleted),
      onError: (error) => showToast(friendlyErrorMessage(error)),
    });
  }

  return (
    <Card>
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <p className="font-medium text-pretty">{ingredients}</p>
          <p className="text-helper text-muted-foreground">
            {fillTemplate(copy.when, { when: formatDateTime(search.updatedAt) })}
            {" · "}
            {fillTemplate(copy.results, { count: formatInteger(search.resultCount) })}
          </p>
        </div>
        <ul className="flex flex-wrap gap-1.5" aria-label={FRIDGE_COPY.filters.title}>
          {filterLabels(search).map((label) => (
            <li key={label}>
              <Badge variant="secondary">{label}</Badge>
            </li>
          ))}
        </ul>
        <OpenedRecipes search={search} />
        <div className="flex flex-wrap gap-2">
          <Button onClick={searchAgain} aria-label={fillTemplate(copy.againLabel, { ingredients })}>
            <RotateCw aria-hidden />
            {copy.again}
          </Button>
          <Button
            variant="outline"
            onClick={remove}
            disabled={deleteSearch.isPending}
            aria-label={fillTemplate(copy.deleteLabel, { ingredients })}
          >
            <Trash2 aria-hidden />
            {copy.delete}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export function SavedSearchList() {
  const { data, error, isPending, refetch } = useSavedSearches(KITCHEN_SEARCH_COUNT);
  if (isPending) {
    return <LoadingList count={2} />;
  }
  if (error) {
    return <ErrorState error={error} onRetry={() => void refetch()} />;
  }
  if (data.length === 0) {
    return (
      <EmptyState
        icon={Search}
        title={copy.empty}
        action={
          <Button asChild variant="outline">
            <Link href="/pantry">{copy.emptyAction}</Link>
          </Button>
        }
      />
    );
  }
  return (
    <ul className="grid gap-4 lg:grid-cols-2">
      {data.map((search) => (
        <li key={search.id}>
          <SavedSearchCard search={search} />
        </li>
      ))}
    </ul>
  );
}
