import {
  GLOSSARY,
  GLOSSARY_COPY,
  GLOSSARY_SECTIONS,
  type GlossaryEntry,
  type GlossarySection,
} from "@/content/glossary";

export function glossaryElementId(entry: GlossaryEntry): string {
  return `glossary-${entry.id}`;
}

function entriesIn(section: GlossarySection): GlossaryEntry[] {
  return GLOSSARY.filter((entry) => entry.section === section);
}

function GlossaryItem({ entry }: { entry: GlossaryEntry }) {
  return (
    <div
      id={glossaryElementId(entry)}
      className="flex scroll-mt-24 flex-col gap-1 rounded-lg border border-transparent p-3 target:border-primary/40 target:bg-primary/8"
    >
      <dt className="font-medium">{entry.term}</dt>
      <dd className="max-w-prose text-body text-pretty text-muted-foreground">{entry.definition}</dd>
      <dd className="text-helper text-muted-foreground">
        <span className="font-medium text-foreground">{GLOSSARY_COPY.technical}</span> {entry.technical}
      </dd>
    </div>
  );
}

export function GlossaryList() {
  return (
    <div className="flex flex-col gap-8">
      {GLOSSARY_SECTIONS.map((section) => (
        <div key={section} className="flex flex-col gap-2">
          <h3 className="text-title font-semibold">{section}</h3>
          <dl className="grid gap-x-4 gap-y-1 md:grid-cols-2">
            {entriesIn(section).map((entry) => (
              <GlossaryItem key={entry.id} entry={entry} />
            ))}
          </dl>
        </div>
      ))}
    </div>
  );
}
