import { Check, ShoppingBasket } from "lucide-react";
import { useId } from "react";

import { Progress } from "@/components/ui/progress";
import { fillTemplate } from "@/content/copy";
import { FRIDGE_COPY } from "@/content/fridge";
import type { FridgeItem } from "@/lib/api/schemas";
import { cn } from "@/lib/utils";

const copy = FRIDGE_COPY.results;

type MatchedIngredient = FridgeItem["matched"][number];

function matchPercent(have: number, need: number): number {
  if (need === 0) {
    return 100;
  }
  return Math.round((have / need) * 100);
}

export function matchedLabel(match: MatchedIngredient): string {
  if (match.via === null || match.via === match.name) {
    return match.name;
  }
  return fillTemplate(copy.via, { name: match.name, via: match.via });
}

export function MatchBar({ have, need }: { have: number; need: number }) {
  const labelId = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <p id={labelId} className="text-control font-medium tabular-nums">
        {fillTemplate(copy.matchBar, { have: String(have), need: String(need) })}
      </p>
      <Progress value={matchPercent(have, need)} aria-labelledby={labelId} className="h-2" />
    </div>
  );
}

function MoreChip({ count }: { count: number }) {
  if (count <= 0) {
    return null;
  }
  return (
    <li className="inline-flex min-h-8 items-center px-1 text-helper text-muted-foreground">
      {fillTemplate(copy.more, { count: String(count) })}
    </li>
  );
}

const chipBase = "inline-flex min-h-8 items-center gap-1 rounded-full border px-3 text-helper";

export function HaveChips({ matched, limit }: { matched: MatchedIngredient[]; limit?: number }) {
  const shown = limit === undefined ? matched : matched.slice(0, limit);
  return (
    <ul aria-label={copy.haveList} className="flex flex-wrap gap-1.5">
      {shown.map((match) => (
        <li key={match.name} className={cn(chipBase, "border-success/40 bg-success/10")}>
          <Check className="size-3.5 text-success" aria-hidden />
          {matchedLabel(match)}
        </li>
      ))}
      <MoreChip count={matched.length - shown.length} />
    </ul>
  );
}

export function MissingChips({ missing, limit }: { missing: string[]; limit?: number }) {
  if (missing.length === 0) {
    return null;
  }
  const shown = limit === undefined ? missing : missing.slice(0, limit);
  return (
    <ul aria-label={copy.missingList} className="flex flex-wrap gap-1.5">
      {shown.map((name) => (
        <li key={name} className={cn(chipBase, "border-warning/60 bg-warning/15 font-medium")}>
          <ShoppingBasket className="size-3.5" aria-hidden />
          {name}
        </li>
      ))}
      <MoreChip count={missing.length - shown.length} />
    </ul>
  );
}
