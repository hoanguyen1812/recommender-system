import type { Metadata } from "next";

import { PageHeader } from "@/components/layout/page-header";
import { PAGES } from "@/content/copy";
import { CompareView } from "@/features/compare/compare-view";

const copy = PAGES.compare;

export const metadata: Metadata = { title: copy.navLabel, description: copy.intro };

export default function ComparePage() {
  return (
    <>
      <PageHeader title={copy.title} description={copy.intro} />
      <CompareView />
    </>
  );
}
