import { Clock, Star } from "lucide-react";

import type { Nutrition, RecipeSummary } from "@/lib/api/schemas";
import { formatDecimal, formatInteger, formatMinutes } from "@/lib/format";
import { cn } from "@/lib/utils";
import { RATINGS_COPY } from "@/content/ratings";
import { UI_COPY } from "@/content/ui";

export function RatingLabel({ rating }: { rating: number | null }) {
  if (rating === null) {
    return <span className="text-muted-foreground">{UI_COPY.recipe.unrated}</span>;
  }
  return (
    <span className="inline-flex items-center gap-1">
      <Star className="size-4 fill-warning text-warning" aria-hidden />
      <span className="tabular-nums">{formatDecimal(rating)}</span>
      <span className="sr-only">{UI_COPY.outOfFive}</span>
    </span>
  );
}

export function AverageRating({ rating }: { rating: number | null }) {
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

export function DurationLabel({ minutes }: { minutes: number | null }) {
  return (
    <span className="inline-flex items-center gap-1">
      <Clock className="size-4 text-muted-foreground" aria-hidden />
      {minutes === null ? (
        <span className="text-muted-foreground">{UI_COPY.recipe.noTime}</span>
      ) : (
        formatMinutes(minutes)
      )}
    </span>
  );
}

export function NutritionLine({ nutrition, className }: { nutrition: Nutrition; className?: string }) {
  return (
    <span className={cn("tabular-nums", className)}>
      {formatInteger(nutrition.kcal)} kcal · {formatInteger(nutrition.protein)} g protein ·{" "}
      {formatInteger(nutrition.carbohydrates)} g carbs · {formatInteger(nutrition.fat)} g fat
    </span>
  );
}

interface RecipeFactsProps {
  recipe: RecipeSummary;
  labelAverageRating?: boolean;
}

export function RecipeFacts({ recipe, labelAverageRating = false }: RecipeFactsProps) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-helper">
      {labelAverageRating ? <AverageRating rating={recipe.rating} /> : <RatingLabel rating={recipe.rating} />}
      <DurationLabel minutes={recipe.durationMinutes} />
      <span className="text-muted-foreground">Serves {recipe.servings}</span>
    </div>
  );
}
