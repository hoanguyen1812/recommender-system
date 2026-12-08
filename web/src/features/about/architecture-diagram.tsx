import { ArrowDown, ArrowRight } from "lucide-react";
import { Fragment } from "react";

import { ABOUT_COPY, ARCHITECTURE_LAYERS } from "@/content/about";

type Layer = (typeof ARCHITECTURE_LAYERS)[number];

function LayerBox({ layer, step }: { layer: Layer; step: number }) {
  return (
    <div className="flex flex-1 flex-col gap-2 rounded-xl border bg-card p-4">
      <div className="flex items-center gap-2">
        <span className="flex size-7 items-center justify-center rounded-full bg-primary/10 text-label font-semibold text-primary">
          {step}
        </span>
        <span className="font-medium">{layer.title}</span>
      </div>
      <span className="text-helper text-muted-foreground">{layer.where}</span>
      <ul className="flex list-disc flex-col gap-1 pl-4 text-body">
        {layer.points.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>
    </div>
  );
}

export function ArchitectureDiagram() {
  return (
    <figure
      className="flex flex-col items-stretch gap-2 xl:flex-row"
      aria-label={ABOUT_COPY.researchers.architectureLabel}
    >
      {ARCHITECTURE_LAYERS.map((layer, index) => (
        <Fragment key={layer.title}>
          <LayerBox layer={layer} step={index + 1} />
          {index < ARCHITECTURE_LAYERS.length - 1 ? (
            <div aria-hidden className="flex items-center justify-center text-muted-foreground">
              <ArrowDown className="size-4.5 xl:hidden" />
              <ArrowRight className="hidden size-4.5 xl:block" />
            </div>
          ) : null}
        </Fragment>
      ))}
    </figure>
  );
}
