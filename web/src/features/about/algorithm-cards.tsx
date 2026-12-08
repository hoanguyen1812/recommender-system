"use client";

import { ErrorState } from "@/components/feedback/error-state";
import { LoadingList } from "@/components/feedback/loading-list";
import { InfoTip } from "@/components/help/info-tip";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ABOUT_COPY } from "@/content/about";
import { fillTemplate } from "@/content/copy";
import { isYardstick, methodLabel, RECOMMENDED_METHOD } from "@/content/labels";
import { useAlgorithms } from "@/lib/api/queries";
import type { Algorithm } from "@/lib/api/schemas";

const COPY = ABOUT_COPY.methods;

export function orderMethods(algorithms: Algorithm[]): Algorithm[] {
  const methods = algorithms.filter((algorithm) => !isYardstick(algorithm));
  const yardsticks = algorithms.filter((algorithm) => isYardstick(algorithm));
  return [...methods, ...yardsticks];
}

function MethodBadge({ algorithm }: { algorithm: Algorithm }) {
  if (isYardstick(algorithm)) {
    return <Badge variant="outline">{COPY.yardstick}</Badge>;
  }
  if (algorithm.id === RECOMMENDED_METHOD) {
    return <Badge>{COPY.recommended}</Badge>;
  }
  return null;
}

function MethodCard({ algorithm }: { algorithm: Algorithm }) {
  const label = methodLabel(algorithm.id, algorithm.name);
  const tasks = algorithm.useCases.map((useCase) => ABOUT_COPY.taskNames[useCase]).join(", ");
  return (
    <Card className="h-full gap-3">
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2">
          {label.name}
          <InfoTip id={label.glossaryId} />
          <MethodBadge algorithm={algorithm} />
        </CardTitle>
        <CardDescription className="text-pretty">{label.summary || algorithm.description}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <p className="text-helper text-muted-foreground">{fillTemplate(COPY.usedFor, { tasks })}</p>
        <details className="text-helper">
          <summary className="cursor-pointer font-medium text-muted-foreground hover:text-foreground">
            {COPY.technical}
          </summary>
          <div className="mt-2 flex flex-col gap-1 text-pretty text-muted-foreground">
            <p>{fillTemplate(COPY.technicalName, { name: `${algorithm.name} (${algorithm.id})` })}</p>
            <p>{algorithm.description}</p>
          </div>
        </details>
      </CardContent>
    </Card>
  );
}

export function AlgorithmCards() {
  const { data, error, isPending, refetch } = useAlgorithms();
  if (isPending) {
    return <LoadingList count={3} className="h-28" />;
  }
  if (error) {
    return <ErrorState error={error} onRetry={() => refetch()} />;
  }
  return (
    <ul className="grid gap-4 md:grid-cols-2">
      {orderMethods(data).map((algorithm) => (
        <li key={algorithm.id}>
          <MethodCard algorithm={algorithm} />
        </li>
      ))}
    </ul>
  );
}
