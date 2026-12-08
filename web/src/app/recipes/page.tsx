import type { Metadata } from "next";
import { Suspense } from "react";

import { LoadingList } from "@/components/feedback/loading-list";
import { PageHeader } from "@/components/layout/page-header";
import { PAGES } from "@/content/copy";
import { RecipeExplorer } from "@/features/recipes/recipe-explorer";

const copy = PAGES.recipes;

export const metadata: Metadata = { title: copy.navLabel, description: copy.intro };

export default function RecipesPage() {
  return (
    <>
      <PageHeader title={copy.title} description={copy.intro} />
      <Suspense fallback={<LoadingList count={6} className="h-12" />}>
        <RecipeExplorer />
      </Suspense>
    </>
  );
}
