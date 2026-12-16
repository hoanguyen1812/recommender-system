"use client";

import { ArrowLeft, ExternalLink, SearchX } from "lucide-react";
import Link from "next/link";

import { EmptyState } from "@/components/feedback/empty-state";
import { ErrorState } from "@/components/feedback/error-state";
import { RecipeFacts } from "@/components/recipes/recipe-meta";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { RecipeRating } from "@/features/recipes/recipe-rating";
import { SimilarRecipes } from "@/features/recipes/similar-recipes";
import { ApiError } from "@/lib/api/client";
import { useRecipe } from "@/lib/api/queries";
import type { Nutrition, RecipeDetail as Recipe } from "@/lib/api/schemas";
import { fillTemplate } from "@/content/copy";
import { DETAIL_COPY } from "@/content/recipes";
import { formatDecimal, formatInteger } from "@/lib/format";

const RECIPE_ID_PATTERN = /^\d+$/;

const NUTRIENT_ROWS: { key: keyof Nutrition; unit: string }[] = [
  { key: "kcal", unit: "kcal" },
  { key: "protein", unit: "g" },
  { key: "carbohydrates", unit: "g" },
  { key: "fat", unit: "g" },
];

export function formatNutrient(key: keyof Nutrition, value: number): string {
  return key === "kcal" ? formatInteger(value) : formatDecimal(value);
}

function BackLink() {
  return (
    <Button variant="ghost" size="sm" asChild className="-ml-2 w-fit">
      <Link href="/recipes">
        <ArrowLeft aria-hidden />
        {DETAIL_COPY.back}
      </Link>
    </Button>
  );
}

function NutritionTable({ recipe }: { recipe: Recipe }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{DETAIL_COPY.nutrient}</TableHead>
          <TableHead className="text-right">{DETAIL_COPY.perHundredGrams}</TableHead>
          <TableHead className="text-right">
            {fillTemplate(DETAIL_COPY.perPortion, { grams: formatInteger(recipe.portionGrams) })}
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {NUTRIENT_ROWS.map((row) => (
          <TableRow key={row.key}>
            <TableCell>{DETAIL_COPY.nutrients[row.key]}</TableCell>
            <TableCell className="text-right tabular-nums">
              {formatNutrient(row.key, recipe.perHundredGrams[row.key])} {row.unit}
            </TableCell>
            <TableCell className="text-right tabular-nums">
              {formatNutrient(row.key, recipe.perPortion[row.key])} {row.unit}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function RecipeBody({ recipe }: { recipe: Recipe }) {
  return (
    <article className="flex flex-col gap-6">
      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary">{recipe.category}</Badge>
          <span className="text-helper text-muted-foreground">
            {fillTemplate(DETAIL_COPY.ingredientCount, { count: formatInteger(recipe.ingredientCount) })}
          </span>
        </div>
        <h1 className="text-page tracking-tight text-balance">{recipe.name}</h1>
        <RecipeFacts recipe={recipe} labelAverageRating />
        <div className="max-w-md">
          <RecipeRating recipeId={recipe.id} recipeName={recipe.name} />
        </div>
        {recipe.description ? (
          <p className="max-w-3xl text-pretty text-muted-foreground">{recipe.description}</p>
        ) : null}
        <a
          href={recipe.url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex w-fit items-center gap-1 text-control text-primary hover:underline"
        >
          {DETAIL_COPY.viewSource}
          <ExternalLink className="size-4" aria-hidden />
        </a>
      </header>
      <div className="grid gap-4 lg:grid-cols-[1fr_1.4fr]">
        <Card>
          <CardHeader>
            <CardTitle>{DETAIL_COPY.ingredients}</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col gap-1.5 text-body">
              {recipe.ingredients.map((ingredient) => (
                <li key={ingredient} className="border-b border-dashed pb-1.5 last:border-0">
                  {ingredient}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>{DETAIL_COPY.nutrition}</CardTitle>
            </CardHeader>
            <CardContent>
              <NutritionTable recipe={recipe} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>{DETAIL_COPY.directions}</CardTitle>
            </CardHeader>
            <CardContent>
              <ol className="flex list-decimal flex-col gap-2 max-w-prose pl-5 text-body marker:text-muted-foreground">
                {recipe.directions.map((step, index) => (
                  <li key={index}>{step}</li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </div>
      </div>
    </article>
  );
}

function NotFound() {
  return (
    <EmptyState
      icon={SearchX}
      title={DETAIL_COPY.notFound.title}
      action={
        <Button asChild>
          <Link href="/recipes">{DETAIL_COPY.notFound.action}</Link>
        </Button>
      }
    >
      {DETAIL_COPY.notFound.body}
    </EmptyState>
  );
}

function LoadedRecipe({ recipeId }: { recipeId: number }) {
  const { data, error, isPending, refetch } = useRecipe(recipeId);
  if (isPending) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-28 w-full max-w-2xl" />
        <Skeleton className="h-80 w-full rounded-xl" />
      </div>
    );
  }
  if (error instanceof ApiError && error.status === 404) {
    return <NotFound />;
  }
  if (error) {
    return <ErrorState error={error} onRetry={() => refetch()} />;
  }
  return (
    <div className="flex flex-col gap-12">
      <RecipeBody recipe={data} />
      <SimilarRecipes seed={data} />
    </div>
  );
}

export function RecipeDetail({ id }: { id: string }) {
  return (
    <div className="flex flex-col gap-4">
      <BackLink />
      {RECIPE_ID_PATTERN.test(id) ? <LoadedRecipe recipeId={Number(id)} /> : <NotFound />}
    </div>
  );
}
