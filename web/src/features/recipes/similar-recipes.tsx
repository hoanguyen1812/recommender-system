"use client";

import { useId, useState } from "react";

import { ErrorState } from "@/components/feedback/error-state";
import { LoadingList } from "@/components/feedback/loading-list";
import { MethodDisclosure } from "@/components/forms/method-select";
import { AppliedLimits } from "@/components/recipes/applied-limits";
import { RecommendationCard } from "@/components/recipes/recommendation-card";
import { MatchScore } from "@/components/recipes/match-score";
import { WhyItMatches } from "@/components/recipes/why-it-matches";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { friendlyReason } from "@/content/limits";
import { SIMILAR_COPY } from "@/content/recipes";
import { useShowsMatchScore } from "@/hooks/use-shows-match-score";
import { useSimilarRecipes } from "@/lib/api/queries";
import type { SimilarRequest } from "@/lib/api/requests";
import type { RecipeDetail } from "@/lib/api/schemas";

const SIMILAR_COUNT = 6;

export function similarRequestFor(seed: RecipeDetail, algorithm: string, keepLimits: boolean): SimilarRequest {
  const request: SimilarRequest = { algorithm, k: SIMILAR_COUNT };
  if (!keepLimits) {
    return request;
  }
  request.maxKcal = Math.ceil(seed.perPortion.kcal);
  if (seed.durationMinutes !== null) {
    request.maxDurationMinutes = seed.durationMinutes;
  }
  return request;
}

export function SimilarRecipes({ seed }: { seed: RecipeDetail }) {
  const switchId = useId();
  const [algorithm, setAlgorithm] = useState("content_based");
  const [keepLimits, setKeepLimits] = useState(false);
  const showsMatchScore = useShowsMatchScore(algorithm);
  const { data, error, isPending, isFetching, refetch } = useSimilarRecipes(
    seed.id,
    similarRequestFor(seed, algorithm, keepLimits),
  );

  return (
    <section aria-labelledby="similar-heading" className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h2 id="similar-heading" className="text-section font-semibold">
          {SIMILAR_COPY.title}
        </h2>
        <p className="text-body text-muted-foreground">{SIMILAR_COPY.intro}</p>
      </div>
      <div className="grid gap-4 rounded-xl border bg-card p-4 sm:grid-cols-2">
        <MethodDisclosure useCase="similar" value={algorithm} onChange={setAlgorithm} />
        <div className="flex items-start gap-3">
          <Switch id={switchId} checked={keepLimits} onCheckedChange={setKeepLimits} />
          <div className="flex flex-col gap-1">
            <Label htmlFor={switchId}>{SIMILAR_COPY.keepLimits}</Label>
            <p className="text-helper text-muted-foreground">{SIMILAR_COPY.keepLimitsHint}</p>
          </div>
        </div>
      </div>
      {data ? <AppliedLimits values={data.applied.values} /> : null}
      {isPending ? <LoadingList count={3} /> : null}
      {error ? <ErrorState error={error} onRetry={() => refetch()} /> : null}
      {data ? (
        <ol className="grid gap-4 lg:grid-cols-2" aria-busy={isFetching}>
          {data.items.map((item, index) => (
            <li key={item.recipe.id}>
              <RecommendationCard
                recipe={item.recipe}
                rank={index + 1}
                reasons={item.reasons.map((reason) =>
                  friendlyReason(reason, data.applied.values, item.recipe.category),
                )}
                aside={showsMatchScore ? <MatchScore score={item.score} /> : null}
              >
                <WhyItMatches breakdown={item.breakdown} />
              </RecommendationCard>
            </li>
          ))}
        </ol>
      ) : null}
      {data && data.items.length === 0 ? (
        <p className="text-body text-muted-foreground">{SIMILAR_COPY.noResults}</p>
      ) : null}
    </section>
  );
}
