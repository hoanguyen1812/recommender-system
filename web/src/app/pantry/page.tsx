import type { Metadata } from "next";

import { PageHeader } from "@/components/layout/page-header";
import { PAGES } from "@/content/copy";
import { FridgeFinder } from "@/features/fridge/fridge-finder";

const copy = PAGES.pantry;

export const metadata: Metadata = { title: copy.navLabel, description: copy.intro };

export default function PantryPage() {
  return (
    <>
      <PageHeader title={copy.title} description={copy.intro} />
      <FridgeFinder />
    </>
  );
}
