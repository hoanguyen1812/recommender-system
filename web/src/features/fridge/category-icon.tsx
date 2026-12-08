import {
  CakeSlice,
  Carrot,
  ChefHat,
  Croissant,
  CupSoda,
  Droplet,
  EggFried,
  type LucideIcon,
  Popcorn,
  Salad,
  Soup,
  UtensilsCrossed,
} from "lucide-react";

import { cn } from "@/lib/utils";

const ICON_BY_CATEGORY: Record<string, LucideIcon> = {
  Main: UtensilsCrossed,
  Drink: CupSoda,
  Dessert: CakeSlice,
  "Bread & Baking": Croissant,
  Salad: Salad,
  Breakfast: EggFried,
  "Appetizer & Snack": Popcorn,
  "Soup & Stew": Soup,
  Side: Carrot,
  "Sauce & Condiment": Droplet,
};

export function CategoryIcon({ category, className }: { category: string; className?: string }) {
  const Icon = ICON_BY_CATEGORY[category] ?? ChefHat;
  return (
    <div
      aria-hidden
      className={cn("flex shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground", className)}
    >
      <Icon className="size-1/2" />
    </div>
  );
}
