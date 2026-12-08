import { ShoppingBasket } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { fillTemplate } from "@/content/copy";
import { SHOPPING_COPY } from "@/content/forms";
import type { ShoppingItem } from "@/lib/api/schemas";
import { formatInteger } from "@/lib/format";

interface ShoppingListProps {
  items: ShoppingItem[];
  dish: string;
  dishes: string;
}

export function sortShoppingList(items: ShoppingItem[]): ShoppingItem[] {
  return [...items].sort(
    (first, second) =>
      second.recipeIds.length - first.recipeIds.length || first.ingredient.localeCompare(second.ingredient),
  );
}

export function shoppingSummary(items: ShoppingItem[], dish: string): string {
  const shared = items.filter((item) => item.recipeIds.length > 1).length;
  const parts = [fillTemplate(SHOPPING_COPY.count, { count: formatInteger(items.length) })];
  if (shared > 0) {
    parts.push(fillTemplate(SHOPPING_COPY.shared, { count: formatInteger(shared), dish }));
  }
  parts.push(SHOPPING_COPY.basics);
  return parts.join(" ");
}

export function ShoppingList({ items, dish, dishes }: ShoppingListProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ShoppingBasket className="size-4.5" aria-hidden />
          {SHOPPING_COPY.title}
        </CardTitle>
        <CardDescription>{shoppingSummary(items, dish)}</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="grid gap-x-6 gap-y-1.5 text-body sm:grid-cols-2">
          {sortShoppingList(items).map((item) => (
            <li key={item.ingredient} className="flex items-center justify-between gap-2 border-b border-dashed pb-1.5">
              <span>{item.ingredient}</span>
              {item.recipeIds.length > 1 ? (
                <Badge variant="secondary" className="tabular-nums">
                  <span aria-hidden>×{item.recipeIds.length}</span>
                  <span className="sr-only">
                    {fillTemplate(SHOPPING_COPY.inMany, { count: String(item.recipeIds.length), dishes })}
                  </span>
                </Badge>
              ) : null}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
