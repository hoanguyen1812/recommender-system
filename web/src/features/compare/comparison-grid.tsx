"use client";

import Link from "next/link";

import { ErrorState } from "@/components/feedback/error-state";
import { MethodSelect } from "@/components/forms/method-select";
import { MatchScore } from "@/components/recipes/match-score";
import { RatingLabel } from "@/components/recipes/recipe-meta";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { COMPARE_COPY } from "@/content/compare";
import { fillTemplate } from "@/content/copy";
import { listCountsByRecipe, overlapSummary, sharedRecipeCount, sharedWithOthers } from "@/features/compare/overlap";
import { useShowsMatchScore } from "@/hooks/use-shows-match-score";
import type { RecipeSummary, UseCase } from "@/lib/api/schemas";
import { formatInteger } from "@/lib/format";
import { cn } from "@/lib/utils";
import { recipeHref } from "@/lib/recipe-links";

export interface RankedRecipe {
  recipe: RecipeSummary;
  score: number;
}

export interface ComparisonColumn {
  algorithm: string;
  items: RankedRecipe[] | undefined;
  error: Error | null;
  isFetching: boolean;
  refetch: () => void;
}

interface ComparisonGridProps {
  useCase: UseCase;
  columns: ComparisonColumn[];
  onAlgorithmChange: (index: number, algorithm: string) => void;
}

const SHARED_ROW_STYLE = "border-primary/30 bg-primary/8";

function SharedBadge({ count }: { count: number }) {
  return (
    <Badge variant="outline" className="border-primary/40 text-primary">
      {fillTemplate(COMPARE_COPY.inLists, { count: formatInteger(count) })}
    </Badge>
  );
}

function Legend() {
  return (
    <div className="flex items-center gap-2 text-helper text-muted-foreground">
      <span className={cn("inline-block h-4 w-6 rounded border", SHARED_ROW_STYLE)} aria-hidden />
      <SharedBadge count={2} />
      <span>{COMPARE_COPY.legend}</span>
    </div>
  );
}

interface RankedRowProps {
  item: RankedRecipe;
  rank: number;
  listCount: number;
  showsMatchScore: boolean;
}

function RankedRow({ item, rank, listCount, showsMatchScore }: RankedRowProps) {
  const shared = listCount > 1;
  return (
    <li
      className={cn(
        "flex items-start gap-3 rounded-lg border border-transparent px-2 py-2",
        shared && SHARED_ROW_STYLE,
      )}
    >
      <span className="w-6 shrink-0 text-right text-helper text-muted-foreground tabular-nums">{rank}</span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <Link
          href={recipeHref(item.recipe.id)}
          title={item.recipe.name}
          className="line-clamp-2 text-body leading-snug font-medium hover:underline"
        >
          {item.recipe.name}
        </Link>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-helper text-muted-foreground">
          <RatingLabel rating={item.recipe.rating} />
          {showsMatchScore ? <MatchScore score={item.score} /> : null}
          {shared ? <SharedBadge count={listCount} /> : null}
        </div>
      </div>
    </li>
  );
}

function sharedLine(shared: number, total: number): string {
  if (shared === 0) {
    return COMPARE_COPY.sharedWithNone;
  }
  return fillTemplate(COMPARE_COPY.sharedWithOthers, { count: formatInteger(shared), total: formatInteger(total) });
}

interface ColumnBodyProps {
  column: ComparisonColumn;
  counts: Map<number, number>;
  sharedCount: number;
}

function ColumnBody({ column, counts, sharedCount }: ColumnBodyProps) {
  const showsMatchScore = useShowsMatchScore(column.algorithm);
  if (column.error) {
    return <ErrorState error={column.error} onRetry={column.refetch} />;
  }
  if (!column.items) {
    return (
      <div className="flex flex-col gap-2" aria-busy="true" aria-label={COMPARE_COPY.loading}>
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} className="h-10" />
        ))}
      </div>
    );
  }
  if (column.items.length === 0) {
    return <p className="text-body text-muted-foreground">{COMPARE_COPY.noRecipe}</p>;
  }
  return (
    <div className="flex flex-col gap-3">
      <p className="text-helper text-muted-foreground">{sharedLine(sharedCount, column.items.length)}</p>
      <ol className="flex flex-col gap-1" aria-busy={column.isFetching}>
        {column.items.map((item, index) => (
          <RankedRow
            key={item.recipe.id}
            item={item}
            rank={index + 1}
            listCount={counts.get(item.recipe.id) ?? 0}
            showsMatchScore={showsMatchScore}
          />
        ))}
      </ol>
    </div>
  );
}

export function ComparisonGrid({ useCase, columns, onAlgorithmChange }: ComparisonGridProps) {
  const lists = columns.map((column) => (column.items ?? []).map((item) => item.recipe.id));
  const counts = listCountsByRecipe(lists);
  const ready = columns.every((column) => column.items !== undefined);
  return (
    <div className="flex flex-col gap-4">
      {ready ? (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-body text-muted-foreground" aria-live="polite">
            {overlapSummary(sharedRecipeCount(lists))}
          </p>
          <Legend />
        </div>
      ) : null}
      <div className="grid gap-4 lg:grid-cols-3">
        {columns.map((column, index) => (
          <Card key={index} className="gap-4">
            <CardHeader>
              <MethodSelect
                useCase={useCase}
                label={fillTemplate(COMPARE_COPY.method, { number: String(index + 1) })}
                value={column.algorithm}
                onChange={(algorithm: string) => onAlgorithmChange(index, algorithm)}
              />
            </CardHeader>
            <CardContent>
              <ColumnBody column={column} counts={counts} sharedCount={sharedWithOthers(lists, index)} />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
