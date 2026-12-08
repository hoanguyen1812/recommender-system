"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ADMIN_COPY } from "@/content/admin";
import { fillTemplate } from "@/content/copy";
import { useAdminKnowledgeBase } from "@/lib/admin/queries";
import type { KnowledgeBase } from "@/lib/admin/schemas";
import { formatInteger } from "@/lib/format";

import { AdminSection, QueryView, WordChips } from "./admin-parts";

const copy = ADMIN_COPY.knowledge;

function entryCount(count: number): string {
  return fillTemplate(copy.count, { count: formatInteger(count) });
}

function WordCard({ title, words }: { title: string; words: readonly string[] }) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <p className="text-helper text-muted-foreground">{entryCount(words.length)}</p>
      </CardHeader>
      <CardContent>
        <WordChips words={words} />
      </CardContent>
    </Card>
  );
}

function mappingLabels(pairs: readonly [string, string][]): string[] {
  return pairs.map(([from, to]) => `${from} → ${to}`);
}

function groupLabels(groups: readonly string[][]): string[] {
  return groups.map((group) => group.join(" · "));
}

export function KnowledgeBasePanel() {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-body text-muted-foreground">{copy.intro}</p>
      <QueryView query={useAdminKnowledgeBase()}>
        {(knowledge: KnowledgeBase) => (
          <div className="flex flex-col gap-8">
            <AdminSection title={ADMIN_COPY.knowledge.groups.synonym}>
              <WordChips words={groupLabels(knowledge.ingredientGroups.synonym)} />
            </AdminSection>
            <AdminSection title={ADMIN_COPY.knowledge.groups.family}>
              <WordChips words={groupLabels(knowledge.ingredientGroups.family)} />
            </AdminSection>
            <div className="grid gap-4 lg:grid-cols-2">
              {Object.entries(knowledge.wordLists).map(([name, words]) => (
                <WordCard key={name} title={copy.lists[name] ?? name} words={words} />
              ))}
              {Object.entries(knowledge.wordMappings).map(([name, pairs]) => (
                <WordCard key={name} title={copy.mappings[name] ?? name} words={mappingLabels(pairs)} />
              ))}
            </div>
          </div>
        )}
      </QueryView>
    </div>
  );
}
