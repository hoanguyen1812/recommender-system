import { ChevronRight } from "lucide-react";

import { ScoreBreakdown } from "@/components/recipes/score-breakdown";
import { SIMILAR_COPY } from "@/content/recipes";

export function WhyItMatches({ breakdown }: { breakdown: Record<string, number> }) {
  return (
    <details className="group">
      <summary className="flex min-h-9 w-fit cursor-pointer list-none items-center gap-1 text-control font-medium text-primary [&::-webkit-details-marker]:hidden">
        <ChevronRight className="size-4.5 transition-transform group-open:rotate-90" aria-hidden />
        {SIMILAR_COPY.whyItMatches}
      </summary>
      <div className="pt-2">
        <ScoreBreakdown breakdown={breakdown} />
      </div>
    </details>
  );
}
