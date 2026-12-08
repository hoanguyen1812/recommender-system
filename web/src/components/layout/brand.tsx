import { ChefHat } from "lucide-react";
import Link from "next/link";

import { SITE_COPY } from "@/content/copy";

export function Brand() {
  return (
    <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
      <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
        <ChefHat className="size-4.5" aria-hidden />
      </span>
      <span className="leading-tight">
        {SITE_COPY.name}
        <span className="block text-label font-normal text-muted-foreground">{SITE_COPY.tagline}</span>
      </span>
    </Link>
  );
}
