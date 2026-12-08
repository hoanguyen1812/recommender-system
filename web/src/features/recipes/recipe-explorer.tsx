"use client";

import { ChevronLeft, ChevronRight, SearchX } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

import { EmptyState } from "@/components/feedback/empty-state";
import { ErrorState } from "@/components/feedback/error-state";
import { LoadingList } from "@/components/feedback/loading-list";
import { DurationLabel, RatingLabel } from "@/components/recipes/recipe-meta";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useDebouncedCallback } from "@/hooks/use-debounced-callback";
import { useCatalogStats, useRecipePage } from "@/lib/api/queries";
import type { RecipeListRequest } from "@/lib/api/requests";
import type { RecipeSummary } from "@/lib/api/schemas";
import { fillTemplate } from "@/content/copy";
import { EXPLORER_COPY } from "@/content/recipes";
import { formatInteger } from "@/lib/format";

export const PAGE_SIZE = 20;
const ALL_CATEGORIES = "all";
const SEARCH_DEBOUNCE_MS = 300;

type RecipeSort = NonNullable<RecipeListRequest["sort"]>;

const SORT_OPTIONS: { value: RecipeSort; label: string }[] = [
  { value: "relevance", label: EXPLORER_COPY.sorts.relevance },
  { value: "rating", label: EXPLORER_COPY.sorts.rating },
  { value: "duration", label: EXPLORER_COPY.sorts.duration },
  { value: "name", label: EXPLORER_COPY.sorts.name },
];

export interface ExplorerState {
  search: string;
  category: string | null;
  sort: RecipeSort;
  page: number;
}

function isSort(value: string | null): value is RecipeSort {
  return SORT_OPTIONS.some((option) => option.value === value);
}

export function explorerStateFrom(params: URLSearchParams): ExplorerState {
  const sort = params.get("sort");
  const page = Number(params.get("page"));
  return {
    search: params.get("q") ?? "",
    category: params.get("category"),
    sort: isSort(sort) ? sort : "relevance",
    page: Number.isInteger(page) && page > 0 ? page : 1,
  };
}

export function effectiveSort(state: ExplorerState): RecipeSort {
  if (state.search === "" && state.sort === "relevance") {
    return "rating";
  }
  return state.sort;
}

export function sortOptionsFor(search: string): { value: RecipeSort; label: string }[] {
  if (search === "") {
    return SORT_OPTIONS.filter((option) => option.value !== "relevance");
  }
  return SORT_OPTIONS;
}

export function kcalPerHundredGrams(recipe: RecipeSummary): number {
  return (recipe.perPortion.kcal * 100) / recipe.portionGrams;
}

export function explorerSearchParams(state: ExplorerState): string {
  const params = new URLSearchParams();
  if (state.search) {
    params.set("q", state.search);
  }
  if (state.category) {
    params.set("category", state.category);
  }
  if (state.sort !== "relevance") {
    params.set("sort", state.sort);
  }
  if (state.page > 1) {
    params.set("page", String(state.page));
  }
  return params.toString();
}

function RecipeRow({ recipe }: { recipe: RecipeSummary }) {
  return (
    <li className="flex flex-col gap-1.5 px-4 py-3 sm:flex-row sm:items-center sm:gap-4">
      <div className="min-w-0 flex-1">
        <Link href={`/recipes/${recipe.id}`} className="font-medium hover:underline">
          {recipe.name}
        </Link>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-helper sm:shrink-0">
        <Badge variant="secondary">{recipe.category}</Badge>
        <RatingLabel rating={recipe.rating} />
        <DurationLabel minutes={recipe.durationMinutes} />
        <span className="text-muted-foreground tabular-nums">
          {fillTemplate(EXPLORER_COPY.kcalPerHundredGrams, { kcal: formatInteger(kcalPerHundredGrams(recipe)) })}
        </span>
      </div>
    </li>
  );
}

export function RecipeExplorer() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const state = explorerStateFrom(new URLSearchParams(searchParams.toString()));
  const [searchInput, setSearchInput] = useState(state.search);

  function update(changes: Partial<ExplorerState>) {
    const query = explorerSearchParams({ ...state, page: 1, ...changes });
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  const scheduleSearch = useDebouncedCallback((search: string) => update({ search }), SEARCH_DEBOUNCE_MS);
  const { data: stats } = useCatalogStats();
  const request: RecipeListRequest = {
    search: state.search,
    category: state.category ?? undefined,
    sort: effectiveSort(state),
    page: state.page,
    pageSize: PAGE_SIZE,
  };
  const { data, error, isPending, isFetching, refetch } = useRecipePage(request);

  function changeSearch(value: string) {
    setSearchInput(value);
    scheduleSearch(value.trim());
  }

  const pageCount = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-[1fr_200px_180px]">
        <div className="flex flex-col gap-2">
          <Label htmlFor="recipe-search">{EXPLORER_COPY.searchLabel}</Label>
          <Input
            id="recipe-search"
            type="search"
            placeholder={EXPLORER_COPY.searchPlaceholder}
            value={searchInput}
            onChange={(event) => changeSearch(event.target.value)}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="recipe-category">{EXPLORER_COPY.dishType}</Label>
          <Select
            value={state.category ?? ALL_CATEGORIES}
            onValueChange={(value) => update({ category: value === ALL_CATEGORIES ? null : value })}
          >
            <SelectTrigger id="recipe-category" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_CATEGORIES}>{EXPLORER_COPY.allDishTypes}</SelectItem>
              {stats?.categories.map((bucket) => (
                <SelectItem key={bucket.label} value={bucket.label}>
                  {bucket.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="recipe-sort">{EXPLORER_COPY.sortLabel}</Label>
          <Select
            value={effectiveSort(state)}
            onValueChange={(value) => update({ sort: isSort(value) ? value : "relevance" })}
          >
            <SelectTrigger id="recipe-sort" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {sortOptionsFor(state.search).map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {isPending ? <LoadingList count={6} className="h-12" /> : null}
      {error ? <ErrorState error={error} onRetry={() => refetch()} /> : null}
      {data && data.total === 0 ? (
        <EmptyState icon={SearchX} title={EXPLORER_COPY.noResults.title}>
          {EXPLORER_COPY.noResults.body}
        </EmptyState>
      ) : null}
      {data && data.total > 0 ? (
        <>
          <p className="text-helper text-muted-foreground" aria-live="polite">
            {fillTemplate(EXPLORER_COPY.count, { count: formatInteger(data.total) })}
            {isFetching ? EXPLORER_COPY.updating : ""}
          </p>
          <Card className="py-0">
            <ul className="divide-y">
              {data.items.map((recipe) => (
                <RecipeRow key={recipe.id} recipe={recipe} />
              ))}
            </ul>
          </Card>
          <nav aria-label={EXPLORER_COPY.pagesLabel} className="flex items-center justify-between gap-4">
            <Button variant="outline" disabled={state.page <= 1} onClick={() => update({ page: state.page - 1 })}>
              <ChevronLeft aria-hidden />
              {EXPLORER_COPY.previous}
            </Button>
            <span className="text-helper text-muted-foreground tabular-nums">
              {fillTemplate(EXPLORER_COPY.pageOf, { page: formatInteger(state.page), count: formatInteger(pageCount) })}
            </span>
            <Button
              variant="outline"
              disabled={state.page >= pageCount}
              onClick={() => update({ page: state.page + 1 })}
            >
              {EXPLORER_COPY.next}
              <ChevronRight aria-hidden />
            </Button>
          </nav>
        </>
      ) : null}
    </div>
  );
}
