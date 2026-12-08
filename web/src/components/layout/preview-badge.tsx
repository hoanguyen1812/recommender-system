"use client";

import { FlaskConical } from "lucide-react";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { PREVIEW_COPY } from "@/content/preview";

export function PreviewBadge() {
  return (
    <Popover>
      <PopoverTrigger
        aria-label={PREVIEW_COPY.trigger}
        data-touch-target
        className="inline-flex h-9 min-w-9 items-center justify-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 text-label text-amber-900 max-sm:size-11 max-sm:px-0 outline-none hover:bg-amber-100 focus-visible:ring-3 focus-visible:ring-ring/50 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100 dark:hover:bg-amber-900"
      >
        <FlaskConical className="size-4.5" aria-hidden />
        <span className="max-sm:sr-only">{PREVIEW_COPY.badge}</span>
      </PopoverTrigger>
      <PopoverContent className="w-80 gap-2" align="end">
        <p className="font-medium">{PREVIEW_COPY.title}</p>
        <p className="text-pretty text-muted-foreground">{PREVIEW_COPY.body}</p>
        <p className="text-pretty text-muted-foreground">{PREVIEW_COPY.next}</p>
      </PopoverContent>
    </Popover>
  );
}
