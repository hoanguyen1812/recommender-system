"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { type ReactNode, useId } from "react";

import { ErrorState } from "@/components/feedback/error-state";
import { LoadingList } from "@/components/feedback/loading-list";
import { Button } from "@/components/ui/button";
import { ADMIN_COPY } from "@/content/admin";
import { fillTemplate } from "@/content/copy";
import { formatInteger } from "@/lib/format";

export function AdminSection({ title, intro, children }: { title: string; intro?: string; children: ReactNode }) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 id={headingId} className="text-section font-semibold">
          {title}
        </h2>
        {intro ? <p className="text-body text-muted-foreground">{intro}</p> : null}
      </div>
      {children}
    </section>
  );
}

interface QueryResult<T> {
  data: T | undefined;
  error: unknown;
  isError: boolean;
  refetch: () => unknown;
}

export function QueryView<T>({ query, children }: { query: QueryResult<T>; children: (data: T) => ReactNode }) {
  if (query.isError) {
    return <ErrorState error={query.error} onRetry={() => query.refetch()} />;
  }
  if (query.data === undefined) {
    return <LoadingList count={2} className="h-24" />;
  }
  return <>{children(query.data)}</>;
}

interface PagerProps {
  offset: number;
  pageSize: number;
  total: number;
  onChange: (offset: number) => void;
}

export function Pager({ offset, pageSize, total, onChange }: PagerProps) {
  if (total === 0) {
    return null;
  }
  const copy = ADMIN_COPY.pagination;
  const lastShown = Math.min(offset + pageSize, total);
  const range = fillTemplate(ADMIN_COPY.interactions.range, {
    from: formatInteger(offset + 1),
    to: formatInteger(lastShown),
    total: formatInteger(total),
  });
  return (
    <nav aria-label={copy.label} className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-helper text-muted-foreground" aria-live="polite">
        {range}
      </p>
      <div className="flex gap-2">
        <Button variant="outline" disabled={offset === 0} onClick={() => onChange(Math.max(0, offset - pageSize))}>
          <ChevronLeft aria-hidden />
          {copy.previous}
        </Button>
        <Button variant="outline" disabled={lastShown >= total} onClick={() => onChange(offset + pageSize)}>
          {copy.next}
          <ChevronRight aria-hidden />
        </Button>
      </div>
    </nav>
  );
}

export function WordChips({ words }: { words: readonly string[] }) {
  return (
    <ul className="flex flex-wrap gap-1.5">
      {words.map((word) => (
        <li key={word} className="rounded-md border bg-muted/40 px-2 py-0.5 text-helper">
          {word}
        </li>
      ))}
    </ul>
  );
}
