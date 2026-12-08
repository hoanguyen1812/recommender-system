import { DurationLabel, RatingLabel } from "@/components/recipes/recipe-meta";
import { Card } from "@/components/ui/card";
import { fillTemplate } from "@/content/copy";
import { FRIDGE_COPY } from "@/content/fridge";
import type { FridgeItem } from "@/lib/api/schemas";

import { CategoryIcon } from "./category-icon";
import { HaveChips, MatchBar, MissingChips } from "./fridge-match";

const CARD_CHIP_LIMIT = 5;

interface FridgeResultCardProps {
  item: FridgeItem;
  onOpen: (item: FridgeItem) => void;
}

export function FridgeResultCard({ item, onOpen }: FridgeResultCardProps) {
  const { recipe } = item;
  const firstReason = item.reasons[0];
  return (
    <Card className="relative flex w-full flex-col gap-3 p-4 transition-colors has-[button:hover]:border-primary/50">
      <div className="flex items-start gap-3">
        <CategoryIcon category={recipe.category} className="size-14" />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h3 className="text-title">
            <button
              type="button"
              onClick={() => onOpen(item)}
              aria-label={fillTemplate(FRIDGE_COPY.results.open, { name: recipe.name })}
              title={recipe.name}
              className="text-left after:absolute after:inset-0 after:rounded-xl hover:underline focus-visible:outline-none focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
            >
              <span className="line-clamp-2">{recipe.name}</span>
            </button>
          </h3>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-helper">
            <DurationLabel minutes={recipe.durationMinutes} />
            <RatingLabel rating={recipe.rating} />
            <span className="text-muted-foreground">{recipe.category}</span>
          </div>
        </div>
      </div>
      <MatchBar have={item.have} need={item.need} />
      <HaveChips matched={item.matched} limit={CARD_CHIP_LIMIT} />
      <MissingChips missing={item.missing} limit={CARD_CHIP_LIMIT} />
      {firstReason ? <p className="text-body text-muted-foreground">{firstReason}</p> : null}
    </Card>
  );
}
