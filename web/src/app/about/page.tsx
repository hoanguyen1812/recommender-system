import type { Metadata } from "next";
import type { ReactNode } from "react";

import { InfoTip } from "@/components/help/info-tip";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ABOUT_COPY } from "@/content/about";
import { PAGES } from "@/content/copy";
import { AlgorithmCards } from "@/features/about/algorithm-cards";
import { ArchitectureDiagram } from "@/features/about/architecture-diagram";
import { DataLimitations } from "@/features/about/data-limitations";
import { GlossaryList } from "@/features/about/glossary-list";

const copy = PAGES.about;

export const metadata: Metadata = { title: copy.navLabel, description: copy.intro };

interface AboutSectionProps {
  id: string;
  title: string;
  intro?: string;
  children: ReactNode;
}

function AboutSection({ id, title, intro, children }: AboutSectionProps) {
  return (
    <section aria-labelledby={id} className="flex scroll-mt-24 flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 id={id} className="text-section font-semibold">
          {title}
        </h2>
        {intro ? <p className="max-w-prose text-body text-pretty text-muted-foreground">{intro}</p> : null}
      </div>
      {children}
    </section>
  );
}

function TextCard({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-1">{title}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-2 text-pretty">{children}</CardContent>
    </Card>
  );
}

function UseCaseTable() {
  const columns = ABOUT_COPY.useCaseColumns;
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{columns.code}</TableHead>
          <TableHead>{columns.task}</TableHead>
          <TableHead>{columns.detail}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {ABOUT_COPY.useCaseRows.map((row) => (
          <TableRow key={row.code}>
            <TableCell className="font-medium">{row.code}</TableCell>
            <TableCell>{row.task}</TableCell>
            <TableCell className="whitespace-normal">{row.detail}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function ResearcherDetails() {
  const researchers = ABOUT_COPY.researchers;
  return (
    <div className="flex flex-col gap-4">
      <TextCard title={researchers.architecture}>
        <ArchitectureDiagram />
      </TextCard>
      <TextCard title={researchers.useCases}>
        <UseCaseTable />
      </TextCard>
      <TextCard
        title={
          <>
            {researchers.noPeopleLikeYou}
            <InfoTip id="people-like-you" />
          </>
        }
      >
        {researchers.noPeopleLikeYouPoints.map((point) => (
          <p key={point}>{point}</p>
        ))}
      </TextCard>
      <TextCard title={researchers.limitations}>
        <DataLimitations />
      </TextCard>
    </div>
  );
}

export default function AboutPage() {
  return (
    <>
      <PageHeader title={copy.title} description={copy.intro} />
      <div className="flex flex-col gap-12">
        <AboutSection id="methods" title={ABOUT_COPY.methods.title} intro={ABOUT_COPY.methods.intro}>
          <AlgorithmCards />
          <TextCard title={ABOUT_COPY.explanations.title}>
            {ABOUT_COPY.explanations.points.map((point) => (
              <p key={point}>{point}</p>
            ))}
          </TextCard>
        </AboutSection>
        <AboutSection id="glossary" title={ABOUT_COPY.glossary.title} intro={ABOUT_COPY.glossary.intro}>
          <GlossaryList />
        </AboutSection>
        <AboutSection id="for-researchers" title={ABOUT_COPY.researchers.title} intro={ABOUT_COPY.researchers.intro}>
          <ResearcherDetails />
        </AboutSection>
      </div>
    </>
  );
}
