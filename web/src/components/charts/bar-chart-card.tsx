"use client";

import { ChartColumnBig, Table2 } from "lucide-react";
import { useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, XAxis, YAxis } from "recharts";

import { InfoTip } from "@/components/help/info-tip";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { type ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Toggle } from "@/components/ui/toggle";
import type { GlossaryId } from "@/content/labels";
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import { fillTemplate } from "@/content/copy";
import { UI_COPY } from "@/content/ui";

export interface BarDatum {
  label: string;
  value: number;
  emphasis?: "highlight" | "muted";
}

interface BarChartCardProps {
  title: string;
  titleInfo?: GlossaryId;
  description?: string;
  data: BarDatum[];
  valueLabel: string;
  formatValue: (value: number) => string;
  orientation?: "columns" | "bars";
  categoryWidth?: number;
  maxValue?: number;
  higherIsBetter?: boolean;
  className?: string;
}

const MAX_BAR_THICKNESS = 24;
const COLUMN_RADIUS: [number, number, number, number] = [4, 4, 0, 0];
const BAR_RADIUS: [number, number, number, number] = [0, 4, 4, 0];
const BAR_ROW_HEIGHT = 32;

function fillFor(datum: BarDatum, hasHighlight: boolean): string {
  if (datum.emphasis === "muted") {
    return "var(--color-chart-muted)";
  }
  if (hasHighlight && datum.emphasis !== "highlight") {
    return "var(--color-chart-muted)";
  }
  return "var(--color-value)";
}

function DataTable({ data, valueLabel, formatValue }: Pick<BarChartCardProps, "data" | "valueLabel" | "formatValue">) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{UI_COPY.chart.labelColumn}</TableHead>
          <TableHead className="text-right">{valueLabel}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {data.map((datum) => (
          <TableRow key={datum.label}>
            <TableCell>{datum.label}</TableCell>
            <TableCell className="text-right tabular-nums">{formatValue(datum.value)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export function BarChartCard({
  title,
  titleInfo,
  description,
  data,
  valueLabel,
  formatValue,
  orientation = "columns",
  categoryWidth = 124,
  maxValue,
  higherIsBetter = false,
  className,
}: BarChartCardProps) {
  const [showTable, setShowTable] = useState(false);
  const reducedMotion = usePrefersReducedMotion();
  const config = { value: { label: valueLabel, color: "var(--chart-1)" } } satisfies ChartConfig;
  const hasHighlight = data.some((datum) => datum.emphasis === "highlight");
  const horizontal = orientation === "bars";
  const chartHeight = horizontal ? Math.max(160, data.length * BAR_ROW_HEIGHT) : 240;
  const valueDomain: [number, number | "auto"] = [0, maxValue ?? "auto"];

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="flex items-center gap-1">
          {title}
          {titleInfo ? <InfoTip id={titleInfo} /> : null}
        </CardTitle>
        {description ? <CardDescription>{description}</CardDescription> : null}
        <CardAction>
          <Toggle
            size="sm"
            pressed={showTable}
            onPressedChange={setShowTable}
            aria-label={fillTemplate(showTable ? UI_COPY.chart.showChart : UI_COPY.chart.showTable, { title })}
          >
            {showTable ? <ChartColumnBig aria-hidden /> : <Table2 aria-hidden />}
          </Toggle>
        </CardAction>
      </CardHeader>
      <CardContent>
        {showTable ? (
          <DataTable data={data} valueLabel={valueLabel} formatValue={formatValue} />
        ) : (
          <ChartContainer config={config} className="aspect-auto w-full" style={{ height: chartHeight }}>
            <BarChart
              accessibilityLayer
              data={data}
              layout={horizontal ? "vertical" : "horizontal"}
              margin={{ left: 4, right: 12, top: 8, bottom: 0 }}
              barCategoryGap={2}
            >
              <CartesianGrid vertical={horizontal} horizontal={!horizontal} strokeWidth={1} />
              {horizontal ? (
                <>
                  <XAxis
                    type="number"
                    domain={valueDomain}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={formatValue}
                  />
                  <YAxis
                    type="category"
                    dataKey="label"
                    tickLine={false}
                    axisLine={false}
                    width={categoryWidth}
                    interval={0}
                  />
                </>
              ) : (
                <>
                  <XAxis
                    dataKey="label"
                    tickLine={false}
                    axisLine={false}
                    interval="preserveStartEnd"
                    minTickGap={8}
                    tickMargin={6}
                  />
                  <YAxis
                    domain={valueDomain}
                    tickLine={false}
                    axisLine={false}
                    width={56}
                    tickFormatter={formatValue}
                  />
                </>
              )}
              <ChartTooltip
                cursor={false}
                content={<ChartTooltipContent formatter={(value) => `${valueLabel}: ${formatValue(Number(value))}`} />}
              />
              <Bar
                dataKey="value"
                maxBarSize={MAX_BAR_THICKNESS}
                radius={horizontal ? BAR_RADIUS : COLUMN_RADIUS}
                isAnimationActive={!reducedMotion}
              >
                {data.map((datum) => (
                  <Cell key={datum.label} fill={fillFor(datum, hasHighlight)} />
                ))}
              </Bar>
            </BarChart>
          </ChartContainer>
        )}
        <p className="mt-2 text-helper text-muted-foreground">
          {showTable ? UI_COPY.chart.values : UI_COPY.chart.barsShow}: {valueLabel}
          {higherIsBetter ? " (higher is better)" : ""}
        </p>
      </CardContent>
    </Card>
  );
}
