"use client";

import { Check, CircleCheck, Copy, ExternalLink } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { ErrorState } from "@/components/feedback/error-state";
import { DurationLabel, RatingLabel } from "@/components/recipes/recipe-meta";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { fillTemplate } from "@/content/copy";
import { FRIDGE_COPY } from "@/content/fridge";
import { RATINGS_COPY } from "@/content/ratings";
import { useRecipe, useSimilarRecipes } from "@/lib/api/queries";
import type { FridgeItem } from "@/lib/api/schemas";

import { HaveChips, MatchBar, MissingChips } from "./fridge-match";
import { RecipeRating } from "./recipe-rating";

const copy = FRIDGE_COPY.drawer;
const SIMILAR_COUNT = 4;

type CopyStatus = "idle" | "copied" | "failed";

function copyStatusMessage(status: CopyStatus): string {
  if (status === "copied") {
    return copy.copied;
  }
  if (status === "failed") {
    return copy.copyFailed;
  }
  return "";
}

function MissingSection({ missing }: { missing: string[] }) {
  const [status, setStatus] = useState<CopyStatus>("idle");

  async function copyList() {
    try {
      await navigator.clipboard.writeText(missing.join("\n"));
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
  }

  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-medium">{copy.missingTitle}</h3>
        {missing.length > 0 ? (
          <Button variant="outline" size="sm" onClick={() => void copyList()}>
            {status === "copied" ? <Check aria-hidden /> : <Copy aria-hidden />}
            {copy.copy}
          </Button>
        ) : null}
      </div>
      {missing.length > 0 ? (
        <MissingChips missing={missing} />
      ) : (
        <p className="text-muted-foreground">{copy.nothingMissing}</p>
      )}
      <p aria-live="polite" className="text-helper text-muted-foreground">
        {copyStatusMessage(status)}
      </p>
    </section>
  );
}

function StepsSection({ recipeId }: { recipeId: number }) {
  const { data, error, isPending, refetch } = useRecipe(recipeId);
  return (
    <section className="flex flex-col gap-2">
      <h3 className="font-medium">{copy.steps}</h3>
      {isPending ? (
        <div className="flex flex-col gap-2" aria-busy="true" aria-label={copy.loading}>
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
          <Skeleton className="h-4 w-4/6" />
        </div>
      ) : null}
      {error ? <ErrorState error={error} onRetry={() => void refetch()} /> : null}
      {data ? (
        <ol className="flex list-decimal flex-col gap-2 pl-5 marker:text-muted-foreground">
          {data.directions.map((step, index) => (
            <li key={index} className="text-pretty">
              {step}
            </li>
          ))}
        </ol>
      ) : null}
    </section>
  );
}

function SimilarSection({ recipeId }: { recipeId: number }) {
  const { data, isPending } = useSimilarRecipes(recipeId, { k: SIMILAR_COUNT });
  const items = data?.items ?? [];
  return (
    <section className="flex flex-col gap-2">
      <h3 className="font-medium">{copy.similar}</h3>
      {isPending ? <Skeleton className="h-20 w-full" /> : null}
      {!isPending && items.length === 0 ? <p className="text-muted-foreground">{copy.similarEmpty}</p> : null}
      <ul className="flex flex-col divide-y rounded-lg border">
        {items.map((similar) => (
          <li key={similar.recipe.id}>
            <Link
              href={`/recipes/${similar.recipe.id}`}
              className="flex min-h-11 items-center justify-between gap-3 px-3 py-2 hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              <span className="font-medium">{similar.recipe.name}</span>
              <span className="shrink-0 text-helper text-muted-foreground">
                <DurationLabel minutes={similar.recipe.durationMinutes} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function FitsFilters({ labels }: { labels: string[] }) {
  if (labels.length === 0) {
    return null;
  }
  return (
    <p className="flex items-start gap-1.5">
      <CircleCheck className="mt-0.5 size-4.5 shrink-0 text-success" aria-hidden />
      {fillTemplate(copy.fits, { list: labels.join(", ") })}
    </p>
  );
}

function DrawerBody({ item, fits }: { item: FridgeItem; fits: string[] }) {
  const { recipe } = item;
  return (
    <div className="flex flex-col gap-6 px-4 pb-6">
      <section className="flex flex-col gap-3">
        <h3 className="font-medium">{copy.ingredients}</h3>
        <MatchBar have={item.have} need={item.need} />
        <HaveChips matched={item.matched} />
        {item.staplesUsed.length > 0 ? (
          <p className="text-helper text-muted-foreground">
            {fillTemplate(copy.basics, { list: item.staplesUsed.join(", ") })}
          </p>
        ) : null}
      </section>
      <MissingSection key={recipe.id} missing={item.missing} />
      <FitsFilters labels={fits} />
      {item.reasons.length > 0 ? (
        <ul className="flex list-disc flex-col gap-1 pl-5 text-muted-foreground">
          {item.reasons.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
      ) : null}
      <StepsSection recipeId={recipe.id} />
      <SimilarSection recipeId={recipe.id} />
      <Button asChild variant="outline" className="self-start">
        <Link href={`/recipes/${recipe.id}`}>
          <ExternalLink aria-hidden />
          {copy.openFull}
        </Link>
      </Button>
    </div>
  );
}

function AverageRating({ rating }: { rating: number | null }) {
  if (rating === null) {
    return <RatingLabel rating={rating} />;
  }
  return (
    <span className="inline-flex items-center gap-1">
      <span className="text-muted-foreground">{RATINGS_COPY.averageLabel}</span>
      <RatingLabel rating={rating} />
    </span>
  );
}

interface FridgeRecipeDrawerProps {
  item: FridgeItem | null;
  fits: string[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function FridgeRecipeDrawer({ item, fits, open, onOpenChange }: FridgeRecipeDrawerProps) {
  return (
    <Sheet open={open && item !== null} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-lg">
        {item ? (
          <>
            <SheetHeader className="pr-12">
              <SheetTitle className="text-section">{item.recipe.name}</SheetTitle>
              <SheetDescription>{copy.description}</SheetDescription>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-helper">
                <DurationLabel minutes={item.recipe.durationMinutes} />
                <AverageRating rating={item.recipe.rating} />
                <span className="text-muted-foreground">{item.recipe.category}</span>
              </div>
              <div className="pt-2">
                <RecipeRating recipeId={item.recipe.id} recipeName={item.recipe.name} />
              </div>
            </SheetHeader>
            <DrawerBody item={item} fits={fits} />
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
