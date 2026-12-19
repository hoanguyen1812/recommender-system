import type { Metadata } from "next";
import type { ReactNode } from "react";

import { DETAIL_COPY } from "@/content/recipes";

export const metadata: Metadata = { title: DETAIL_COPY.pageTitle };

export default function RecipeViewLayout({ children }: { children: ReactNode }) {
  return children;
}
