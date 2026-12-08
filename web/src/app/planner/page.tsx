import type { Metadata } from "next";

import { PageHeader } from "@/components/layout/page-header";
import { PAGES } from "@/content/copy";
import { WeeklyPlanner } from "@/features/planner/weekly-planner";

const copy = PAGES.planner;

export const metadata: Metadata = { title: copy.navLabel, description: copy.intro };

export default function PlannerPage() {
  return (
    <>
      <PageHeader title={copy.title} description={copy.intro} />
      <WeeklyPlanner />
    </>
  );
}
