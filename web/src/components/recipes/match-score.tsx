import { Badge } from "@/components/ui/badge";
import { matchLevel } from "@/content/labels";
import { formatShare } from "@/lib/format";

export function MatchScore({ score }: { score: number }) {
  const level = matchLevel(score);
  return (
    <Badge variant="outline" className="gap-1 tabular-nums">
      <span>Match {formatShare(score)}</span>
      <span aria-hidden>·</span>
      <span className="font-normal text-muted-foreground">{level}</span>
    </Badge>
  );
}
