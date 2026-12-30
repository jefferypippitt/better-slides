"use client";

import { type ReactElement, useId, useState } from "react";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";

import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { ACME_QUARTERS } from "./hero-demo-data";

/** Recharts takes a mutable array. */
const chartData = [...ACME_QUARTERS];

const chartConfig = {
  revenue: { label: "Revenue", color: "var(--foreground)" },
} satisfies ChartConfig;

const LAST_INDEX = ACME_QUARTERS.length - 1;
const Y_TICKS = [0, 10, 20];
const Y_MAX = 26;
/** Every other quarter, ending on the latest, so labels fit on phones. */
const X_TICKS = ACME_QUARTERS.filter(
  (_, index) => index % 2 === LAST_INDEX % 2
).map(({ quarter }) => quarter);
const DRAW_MS = 900;

interface DotProps {
  readonly cx?: number;
  readonly cy?: number;
  readonly index?: number;
}

/** Marks only the latest quarter, ringed in the slide's surface colour. */
function renderLatestDot({
  cx,
  cy,
  index,
}: DotProps): ReactElement<SVGElement> {
  if (index !== LAST_INDEX) {
    return <g key={index} />;
  }
  return (
    <circle
      cx={cx}
      cy={cy}
      fill="var(--color-revenue)"
      key={index}
      r={4.5}
      stroke="var(--editor-surface)"
      strokeWidth={2}
    />
  );
}

/**
 * The `<RevenueChart />` in the hero deck: a plain shadcn chart, as a user's
 * own revenue-chart.tsx would be. The slide's Markdown supplies its title.
 */
export default function HeroRevenueChart() {
  const gradientId = useId();
  const [isAnimated] = useState(
    () => !globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches
  );

  return (
    <ChartContainer className="aspect-auto h-full w-full" config={chartConfig}>
      <AreaChart
        accessibilityLayer
        data={chartData}
        margin={{ top: 8, right: 18, bottom: 0, left: 0 }}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
            <stop
              offset="0%"
              stopColor="var(--color-revenue)"
              stopOpacity={0.22}
            />
            <stop
              offset="100%"
              stopColor="var(--color-revenue)"
              stopOpacity={0}
            />
          </linearGradient>
        </defs>
        <CartesianGrid
          stroke="var(--foreground)"
          strokeOpacity={0.1}
          syncWithTicks
          vertical={false}
        />
        <XAxis
          axisLine={false}
          dataKey="quarter"
          interval={0}
          tickLine={false}
          tickMargin={10}
          ticks={X_TICKS}
        />
        <YAxis
          axisLine={false}
          domain={[0, Y_MAX]}
          interval={0}
          tickFormatter={(value: number) => (value === 0 ? "$0" : `$${value}M`)}
          tickLine={false}
          tickMargin={10}
          tickSize={0}
          ticks={Y_TICKS}
          width={46}
        />
        <ChartTooltip
          content={
            <ChartTooltipContent
              formatter={(value) => (
                <span className="font-medium text-foreground tabular-nums">
                  ${Number(value).toFixed(1)}M
                </span>
              )}
              hideIndicator
            />
          }
          cursor={{ stroke: "var(--foreground)", strokeOpacity: 0.3 }}
        />
        <Area
          activeDot={{
            r: 4.5,
            stroke: "var(--editor-surface)",
            strokeWidth: 2,
          }}
          animationDuration={DRAW_MS}
          dataKey="revenue"
          dot={renderLatestDot}
          fill={`url(#${gradientId})`}
          isAnimationActive={isAnimated}
          stroke="var(--color-revenue)"
          strokeLinecap="round"
          strokeWidth={2}
          type="monotone"
        />
      </AreaChart>
    </ChartContainer>
  );
}
