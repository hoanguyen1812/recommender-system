import type { Metadata } from "next";
import { Suspense } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { DETAIL_COPY } from "@/content/recipes";
import { RecipeDetail } from "@/features/recipes/recipe-detail";

export const metadata: Metadata = { title: DETAIL_COPY.pageTitle };

async function RecipeFromParams({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <RecipeDetail id={id} />;
}

export default function RecipePage({ params }: PageProps<"/recipes/[id]">) {
  return (
    <Suspense fallback={<Skeleton className="h-28 w-full max-w-2xl" />}>
      <RecipeFromParams params={params} />
    </Suspense>
  );
}
