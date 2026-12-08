"use client";

import { ChevronRight } from "lucide-react";
import { useId } from "react";

import { InfoTip } from "@/components/help/info-tip";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { methodLabel, RECOMMENDED_METHOD } from "@/content/labels";
import { useAlgorithms } from "@/lib/api/queries";
import type { Algorithm, UseCase } from "@/lib/api/schemas";
import { UI_COPY } from "@/content/ui";

interface MethodSelectProps {
  useCase: UseCase;
  value: string;
  onChange: (next: string) => void;
  label?: string;
  markRecommended?: boolean;
}

export function algorithmsFor(algorithms: Algorithm[], useCase: UseCase): Algorithm[] {
  return algorithms.filter((algorithm) => algorithm.useCases.includes(useCase));
}

function optionName(algorithm: Algorithm, markRecommended: boolean): string {
  const name = methodLabel(algorithm.id, algorithm.name).name;
  if (markRecommended && algorithm.id === RECOMMENDED_METHOD) {
    return `${name} (recommended)`;
  }
  return name;
}

export function MethodSelect({
  useCase,
  value,
  onChange,
  label = "Method",
  markRecommended = false,
}: MethodSelectProps) {
  const id = useId();
  const { data = [] } = useAlgorithms();
  const options = algorithmsFor(data, useCase);
  const selected = methodLabel(value);
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id} className="w-full">
          <SelectValue placeholder={UI_COPY.methodPlaceholder} />
        </SelectTrigger>
        <SelectContent>
          {options.map((algorithm) => (
            <SelectItem key={algorithm.id} value={algorithm.id}>
              {optionName(algorithm, markRecommended)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {selected.summary ? (
        <p className="flex items-start gap-1.5 text-helper text-pretty text-muted-foreground">
          <span className="flex-1">{selected.summary}</span>
          <InfoTip id={selected.glossaryId} />
        </p>
      ) : null}
    </div>
  );
}

export function MethodDisclosure(props: Omit<MethodSelectProps, "markRecommended">) {
  return (
    <details className="group rounded-lg border px-3 py-2">
      <summary className="flex min-h-9 cursor-pointer list-none items-center gap-2 text-control [&::-webkit-details-marker]:hidden">
        <ChevronRight className="size-4.5 transition-transform group-open:rotate-90" aria-hidden />
        <span className="text-muted-foreground">{UI_COPY.methodLabel}</span>
        <span className="font-medium">{methodLabel(props.value).name}</span>
      </summary>
      <div className="pt-3 pb-1">
        <MethodSelect {...props} markRecommended />
      </div>
    </details>
  );
}
