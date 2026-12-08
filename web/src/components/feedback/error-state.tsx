import { AlertTriangle, RotateCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { friendlyErrorMessage } from "@/content/errors";
import { ApiError } from "@/lib/api/client";
import { UI_COPY } from "@/content/ui";

interface ErrorStateProps {
  error: unknown;
  onRetry?: () => void;
}

function technicalDetail(error: unknown): string | null {
  if (error instanceof ApiError) {
    return `${error.code} (${error.status}): ${error.message}`;
  }
  if (error instanceof Error) {
    return error.message;
  }
  return null;
}

export function ErrorState({ error, onRetry }: ErrorStateProps) {
  const detail = technicalDetail(error);
  return (
    <Card role="alert" className="border-destructive/40">
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <AlertTriangle className="size-5 shrink-0 text-destructive" aria-hidden />
          <p className="flex-1">{friendlyErrorMessage(error)}</p>
          {onRetry ? (
            <Button variant="outline" onClick={onRetry}>
              <RotateCw aria-hidden />
              {UI_COPY.tryAgain}
            </Button>
          ) : null}
        </div>
        {detail ? (
          <details className="text-helper text-muted-foreground">
            <summary className="w-fit cursor-pointer">{UI_COPY.technicalDetails}</summary>
            <p className="mt-1 font-mono break-words">{detail}</p>
          </details>
        ) : null}
      </CardContent>
    </Card>
  );
}
