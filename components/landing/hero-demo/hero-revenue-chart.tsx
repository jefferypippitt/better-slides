"use client";

import { Bar, BarChart, Cell, LabelList, XAxis } from "recharts";

import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { cn } from "@/lib/utils";
import { ACME_CHART_BARS } from "./hero-demo-data";

const chartData = ACME_CHART_BARS.map((bar) => ({
  id: bar.id,
  quarter: bar.label,
  revenue: bar.value,
}));

/** The latest quarter is the story; earlier ones are context. */
const LATEST_ID = ACME_CHART_BARS.at(-1)?.id;

const chartConfig = {
  revenue: {
    label: "Revenue",
    color: "var(--foreground)",
  },
} satisfies ChartConfig;

const LABEL_STYLE = {
  fontFamily: "var(--font-mono)",
  fontSize: 11,
} as const;

function formatMillions(value: unknown): string {
  return typeof value === "number" ? `$${value.toFixed(1)}M` : String(value);
}

interface HeroRevenueChartProps {
  readonly className?: string;
}

/**
 * Acme quarterly revenue widget: the `<RevenueChart />` in the hero deck.
 * Bars start at zero with their values on top, so no Y axis is needed.
 */
export default function HeroRevenueChart({ className }: HeroRevenueChartProps) {
  return (
    <ChartContainer
      className={cn("aspect-auto h-full w-full", className)}
      config={chartConfig}
    >
      <BarChart
        accessibilityLayer
        barCategoryGap="22%"
        data={chartData}
        margin={{ top: 20, right: 0, bottom: 0, left: 0 }}
      >
        <XAxis
          axisLine={{ stroke: "var(--border)" }}
          dataKey="quarter"
          tick={{ ...LABEL_STYLE, fill: "var(--muted-foreground)" }}
          tickLine={false}
          tickMargin={8}
        />
        <ChartTooltip
          content={
            <ChartTooltipContent
              formatter={(value) => (
                <div className="flex flex-1 items-center justify-between gap-4 leading-none">
                  <span className="text-muted-foreground">Revenue</span>
                  <span className="font-medium font-mono text-foreground tabular-nums">
                    {formatMillions(value)}
                  </span>
                </div>
              )}
              hideIndicator
            />
          }
          cursor={{ fill: "var(--muted)", opacity: 0.5 }}
        />
        <Bar dataKey="revenue" fill="var(--color-revenue)" radius={0}>
          {chartData.map((entry) => (
            <Cell
              fillOpacity={entry.id === LATEST_ID ? 1 : 0.22}
              key={entry.id}
            />
          ))}
          <LabelList
            className="fill-foreground"
            dataKey="revenue"
            formatter={formatMillions}
            offset={8}
            position="top"
            // Faded bars pass their opacity to labels; values stay readable.
            style={{ ...LABEL_STYLE, fillOpacity: 1 }}
          />
        </Bar>
      </BarChart>
    </ChartContainer>
  );
}
