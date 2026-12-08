"use client";

import { Sparkles } from "lucide-react";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { fillTemplate } from "@/content/copy";
import { type CourseTerm, FRIDGE_COPY, FRIDGE_COURSE_TERMS, FRIDGE_FACTORS } from "@/content/fridge";
import type { FridgeWeights } from "@/lib/api/schemas";
import { formatShare } from "@/lib/format";

const copy = FRIDGE_COPY.howWePicked;

function CourseTermTip({ term }: { term: CourseTerm }) {
  return (
    <Popover>
      <PopoverTrigger className="min-h-9 cursor-help rounded-full border px-3 text-helper outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50">
        {term.term}
      </PopoverTrigger>
      <PopoverContent className="w-72 gap-2" align="start">
        <p className="font-medium">{term.term}</p>
        <p className="text-pretty text-muted-foreground">{term.plain}</p>
        <p className="text-helper text-muted-foreground">{fillTemplate(copy.source, { source: term.source })}</p>
      </PopoverContent>
    </Popover>
  );
}

export function HowWePicked({ weights }: { weights: FridgeWeights }) {
  return (
    <details className="rounded-xl border bg-card text-card-foreground">
      <summary className="flex min-h-12 cursor-pointer items-center gap-2 px-4 font-medium">
        <Sparkles className="size-4.5" aria-hidden />
        <h2 className="text-title">{copy.title}</h2>
      </summary>
      <div className="flex flex-col gap-4 border-t p-4 text-body">
        <p className="text-pretty">{copy.intro}</p>
        <p className="text-pretty text-muted-foreground">{copy.filtersStep}</p>
        <ol className="grid gap-3 sm:grid-cols-2">
          {FRIDGE_FACTORS.map((factor) => (
            <li key={factor.key} className="flex flex-col gap-1 rounded-lg border p-3">
              <p className="flex items-baseline justify-between gap-2 font-medium">
                {factor.label}
                <span className="shrink-0 text-label text-muted-foreground tabular-nums">
                  {fillTemplate(copy.weight, { percent: formatShare(weights[factor.key]) })}
                </span>
              </p>
              <p className="text-pretty text-muted-foreground">{factor.body}</p>
            </li>
          ))}
        </ol>
        <div className="flex flex-col gap-2">
          <h3 className="font-medium">{copy.courseTermsTitle}</h3>
          <ul className="flex flex-wrap gap-2">
            {FRIDGE_COURSE_TERMS.map((term) => (
              <li key={term.term}>
                <CourseTermTip term={term} />
              </li>
            ))}
          </ul>
        </div>
        <p className="text-helper text-muted-foreground">{copy.phase2}</p>
      </div>
    </details>
  );
}
