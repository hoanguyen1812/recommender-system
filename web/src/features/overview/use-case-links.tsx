import { ArrowRight } from "lucide-react";
import Link from "next/link";

import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { OVERVIEW_COPY } from "@/content/copy";
import { NAVIGATION_ITEMS } from "@/lib/navigation";

export function UseCaseLinks() {
  return (
    <section aria-labelledby="tasks-heading" className="flex flex-col gap-4">
      <h2 id="tasks-heading" className="text-section font-semibold">
        {OVERVIEW_COPY.tasksHeading}
      </h2>
      <div className="grid gap-4 sm:grid-cols-3">
        {OVERVIEW_COPY.tasks.map((task) => {
          const item = NAVIGATION_ITEMS.find((candidate) => candidate.href === task.href);
          if (!item) {
            return null;
          }
          return (
            <Link key={task.href} href={task.href} className="group rounded-xl focus-visible:outline-none">
              <Card className="h-full transition-colors group-hover:border-primary/50 group-focus-visible:ring-3 group-focus-visible:ring-ring/50">
                <CardHeader className="gap-2">
                  <item.icon className="size-5 text-primary" aria-hidden />
                  <CardTitle>{item.label}</CardTitle>
                  <CardDescription>{item.description}</CardDescription>
                  <span className="mt-1 flex items-center gap-1 text-control font-medium text-primary">
                    {task.cta}
                    <ArrowRight className="size-4.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
                  </span>
                </CardHeader>
              </Card>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
