import { Check } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { NutritionLine, RecipeFacts } from "@/components/recipes/recipe-meta";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { RecipeSummary } from "@/lib/api/schemas";
import { formatInteger } from "@/lib/format";
import { UI_COPY } from "@/content/ui";

interface RecommendationCardProps {
  recipe: RecipeSummary;
  rank?: number;
  reasons?: string[];
  aside?: ReactNode;
  children?: ReactNode;
}

export function RecommendationCard({ recipe, rank, reasons = [], aside, children }: RecommendationCardProps) {
  return (
    <Card className="gap-3">
      <CardHeader className="flex flex-row items-start gap-3">
        {rank === undefined ? null : (
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-helper font-semibold text-primary tabular-nums">
            {rank}
          </span>
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <CardTitle>
            <Link href={`/recipes/${recipe.id}`} title={recipe.name} className="line-clamp-2 hover:underline">
              {recipe.name}
            </Link>
          </CardTitle>
          <RecipeFacts recipe={recipe} />
        </div>
        <div className="flex shrink-0 flex-col items-end gap-2">
          <Badge variant="secondary">{recipe.category}</Badge>
          {aside}
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <p className="text-helper text-muted-foreground">
          Per {formatInteger(recipe.portionGrams)} g portion: <NutritionLine nutrition={recipe.perPortion} />
        </p>
        {reasons.length > 0 ? (
          <ul className="flex flex-col gap-1 text-body" aria-label={UI_COPY.recipe.whyThisRecipe}>
            {reasons.map((reason) => (
              <li key={reason} className="flex gap-2">
                <Check className="mt-0.5 size-4.5 shrink-0 text-primary" aria-hidden />
                <span>{reason}</span>
              </li>
            ))}
          </ul>
        ) : null}
        {children}
      </CardContent>
    </Card>
  );
}
