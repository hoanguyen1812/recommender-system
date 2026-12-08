import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { UI_COPY } from "@/content/ui";

export function LoadingList({ count = 4, className }: { count?: number; className?: string }) {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-label={UI_COPY.loading}>
      {Array.from({ length: count }, (_, index) => (
        <Skeleton key={index} className={cn("h-36 rounded-xl", className)} />
      ))}
    </div>
  );
}
