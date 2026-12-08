import { Badge } from "@/components/ui/badge";
import { appliedLimitLabels } from "@/content/limits";
import type { ConstraintValues } from "@/lib/api/schemas";
import { UI_COPY } from "@/content/ui";

export function AppliedLimits({ values }: { values: ConstraintValues }) {
  const labels = appliedLimitLabels(values);
  if (labels.length === 0) {
    return null;
  }
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label={UI_COPY.recipe.yourLimits}>
      {labels.map((label) => (
        <li key={label}>
          <Badge variant="outline">{label}</Badge>
        </li>
      ))}
    </ul>
  );
}
