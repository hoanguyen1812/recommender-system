import type { Metadata } from "next";

import { PageHeader } from "@/components/layout/page-header";
import { PAGES } from "@/content/copy";
import { AdminData } from "@/features/admin/admin-data";

const copy = PAGES.admin;

export const metadata: Metadata = { title: copy.navLabel, description: copy.intro };

export default function AdminPage() {
  return (
    <>
      <PageHeader title={copy.title} description={copy.intro} />
      <AdminData />
    </>
  );
}
