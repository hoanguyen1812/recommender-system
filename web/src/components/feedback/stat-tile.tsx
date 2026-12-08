import type { ReactNode } from "react";

export function StatTile({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-xl border bg-card p-4">
      <span className="text-helper text-muted-foreground">{label}</span>
      <span className="text-stat tabular-nums">{value}</span>
      {hint ? <span className="text-helper text-muted-foreground">{hint}</span> : null}
    </div>
  );
}
