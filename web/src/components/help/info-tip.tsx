"use client";

import { Info } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { fillTemplate } from "@/content/copy";
import { GLOSSARY_COPY, glossaryAnchor, glossaryEntry } from "@/content/glossary";
import type { GlossaryId } from "@/content/labels";

function GlossaryCard({ id }: { id: GlossaryId }) {
  const entry = glossaryEntry(id);
  return (
    <PopoverContent className="w-80 gap-2" align="start">
      <p className="font-medium">{entry.term}</p>
      <p className="text-pretty text-muted-foreground">{entry.definition}</p>
      <p className="text-helper text-muted-foreground">
        <span className="font-medium text-foreground">{GLOSSARY_COPY.technical}</span> {entry.technical}
      </p>
      <Link
        href={glossaryAnchor(id)}
        className="text-helper font-medium text-primary underline-offset-4 hover:underline"
      >
        {GLOSSARY_COPY.open}
      </Link>
    </PopoverContent>
  );
}

export function InfoTip({ id }: { id: GlossaryId }) {
  const entry = glossaryEntry(id);
  return (
    <Popover>
      <PopoverTrigger
        aria-label={fillTemplate(GLOSSARY_COPY.trigger, { term: entry.term })}
        className="relative inline-flex size-5 shrink-0 items-center justify-center rounded-full align-middle text-muted-foreground outline-none after:absolute after:-inset-3 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <Info className="size-4.5" aria-hidden />
      </PopoverTrigger>
      <GlossaryCard id={id} />
    </Popover>
  );
}

export function GlossaryTerm({ id, children }: { id: GlossaryId; children: ReactNode }) {
  return (
    <Popover>
      <PopoverTrigger className="cursor-help rounded-sm underline decoration-muted-foreground decoration-dotted underline-offset-4 outline-none hover:decoration-foreground focus-visible:ring-3 focus-visible:ring-ring/50">
        {children}
      </PopoverTrigger>
      <GlossaryCard id={id} />
    </Popover>
  );
}
