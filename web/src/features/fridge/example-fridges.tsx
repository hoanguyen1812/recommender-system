import { Refrigerator } from "lucide-react";

import { Button } from "@/components/ui/button";
import { EXAMPLE_FRIDGES, type ExampleFridge, FRIDGE_COPY } from "@/content/fridge";

interface ExampleFridgesProps {
  onPick: (example: ExampleFridge) => void;
}

export function ExampleFridges({ onPick }: ExampleFridgesProps) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-control font-medium">{FRIDGE_COPY.hero.examplesLabel}</p>
      <ul className="flex flex-wrap gap-2">
        {EXAMPLE_FRIDGES.map((example) => (
          <li key={example.id}>
            <Button variant="outline" className="min-h-10" onClick={() => onPick(example)}>
              <Refrigerator aria-hidden />
              {example.label}
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
