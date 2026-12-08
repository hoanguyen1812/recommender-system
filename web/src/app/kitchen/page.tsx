import type { Metadata } from "next";

import { PageHeader } from "@/components/layout/page-header";
import { PAGES } from "@/content/copy";
import { MyKitchen } from "@/features/kitchen/my-kitchen";

const copy = PAGES.kitchen;

export const metadata: Metadata = { title: copy.navLabel, description: copy.intro };

export default function KitchenPage() {
  return (
    <>
      <PageHeader title={copy.title} description={copy.intro} />
      <MyKitchen />
    </>
  );
}
