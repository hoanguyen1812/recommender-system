import { fillTemplate } from "@/content/copy";
import { UI_COPY } from "@/content/ui";
export function listCountsByRecipe(lists: number[][]): Map<number, number> {
  const counts = new Map<number, number>();
  for (const list of lists) {
    for (const id of new Set(list)) {
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
  }
  return counts;
}

export function sharedRecipeCount(lists: number[][]): number {
  return [...listCountsByRecipe(lists).values()].filter((count) => count > 1).length;
}

export function overlapSummary(sharedCount: number): string {
  if (sharedCount === 0) {
    return UI_COPY.overlap.none;
  }
  if (sharedCount === 1) {
    return UI_COPY.overlap.one;
  }
  return fillTemplate(UI_COPY.overlap.many, { count: String(sharedCount) });
}

export function sharedWithOthers(lists: number[][], index: number): number {
  const others = new Set(lists.filter((_, position) => position !== index).flat());
  const own = new Set(lists[index] ?? []);
  return [...own].filter((id) => others.has(id)).length;
}
