import { Progress } from "@/components/ui/progress";
import { breakdownLabel } from "@/content/labels";
import { formatShare } from "@/lib/format";

export function ScoreBreakdown({ breakdown }: { breakdown: Record<string, number> }) {
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
      {Object.entries(breakdown).map(([key, value]) => (
        <div key={key} className="flex flex-col gap-1">
          <dt className="flex justify-between gap-2 text-helper text-muted-foreground">
            {breakdownLabel(key)}
            <span className="tabular-nums">{formatShare(value)}</span>
          </dt>
          <dd>
            <Progress value={value * 100} aria-label={breakdownLabel(key)} className="h-1.5" />
          </dd>
        </div>
      ))}
    </dl>
  );
}
