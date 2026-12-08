import type { Metadata } from "next";

import { PageHeader } from "@/components/layout/page-header";
import { PAGES } from "@/content/copy";
import { GroupPlanner } from "@/features/group/group-planner";

const copy = PAGES.group;

export const metadata: Metadata = { title: copy.navLabel, description: copy.intro };

export default function GroupPage() {
  return (
    <>
      <PageHeader title={copy.title} description={copy.intro} />
      <GroupPlanner />
    </>
  );
}
