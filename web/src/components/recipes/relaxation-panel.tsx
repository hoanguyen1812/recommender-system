import { Lightbulb } from "lucide-react";

import { InfoTip } from "@/components/help/info-tip";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { relaxationChanges } from "@/content/limits";
import type { ConstraintValues, Relaxation } from "@/lib/api/schemas";
import { formatInteger } from "@/lib/format";
import { UI_COPY } from "@/content/ui";

interface RelaxationPanelProps {
  found: number;
  returned: number;
  wanted: number;
  relaxations: Relaxation[];
  current: ConstraintValues;
  onApply: (constraints: ConstraintValues) => void;
}

function resultLabel(count: number): string {
  return count === 1 ? "1 recipe" : `${formatInteger(count)} recipes`;
}

export function relaxationTitle(found: number, returned: number, wanted: number): string {
  if (found === 0) {
    return UI_COPY.noRecipeMeetsLimits;
  }
  if (found < wanted) {
    const verb = found === 1 ? "meets" : "meet";
    return `Only ${resultLabel(found)} ${verb} all of your limits (you asked for ${wanted})`;
  }
  return `Only ${returned} of the ${wanted} you asked for could be filled`;
}

export function describeRelaxation(current: ConstraintValues, relaxation: Relaxation): string {
  const changes = relaxationChanges(current, relaxation.constraints);
  const described = changes.length > 0 ? changes : relaxation.changes;
  return described.join(" and ");
}

export function RelaxationPanel({ found, returned, wanted, relaxations, current, onApply }: RelaxationPanelProps) {
  if (relaxations.length === 0) {
    return null;
  }
  return (
    <Alert className="border-warning/50 bg-warning/5">
      <Lightbulb aria-hidden />
      <AlertTitle>{relaxationTitle(found, returned, wanted)}</AlertTitle>
      <AlertDescription>
        <p className="mb-3 flex items-center gap-1">
          Try one of these changes. Each is the smallest that finds more recipes.
          <InfoTip id="try-this-change" />
        </p>
        <ul className="flex flex-col gap-2">
          {relaxations.map((relaxation) => (
            <li
              key={relaxation.changes.join("|")}
              className="flex flex-col gap-2 rounded-lg border bg-background p-3 sm:flex-row sm:items-center"
            >
              <div className="flex-1 text-foreground">
                {describeRelaxation(current, relaxation)}
                <span className="block text-helper text-muted-foreground">
                  {resultLabel(relaxation.resultCount)} would fit
                </span>
              </div>
              <Button size="sm" variant="outline" onClick={() => onApply(relaxation.constraints)}>
                Apply
              </Button>
            </li>
          ))}
        </ul>
      </AlertDescription>
    </Alert>
  );
}
