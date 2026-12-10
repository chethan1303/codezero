import { Label, PolarRadiusAxis, RadialBar, RadialBarChart } from "recharts"

import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart"

const chartConfig = {
  newProblems: {
    label: "New problems",
    color: "var(--chart-1)",
  },
  inProgress: {
    label: "In progress",
    color: "var(--chart-2)",
  },
}

function TotalLabel({ viewBox, total, isLoading }) {
  if (!viewBox || viewBox.cx == null || viewBox.cy == null) return null

  return (
    <text x={viewBox.cx} y={viewBox.cy} textAnchor="middle">
      <tspan
        x={viewBox.cx}
        y={(viewBox.cy || 0) - 16}
        className="fill-foreground text-2xl font-bold"
      >
        {isLoading ? "—" : total.toLocaleString()}
      </tspan>
      <tspan
        x={viewBox.cx}
        y={(viewBox.cy || 0) + 4}
        className="fill-muted-foreground"
      >
        Active problems
      </tspan>
    </text>
  )
}

export function ChartRadialStacked({ stats, isLoading = false }) {
  const newProblems = stats?.byStatus?.Open ?? 0
  const inProgress = stats?.byStatus?.["In Progress"] ?? 0
  const total = newProblems + inProgress
  const chartData = [{ newProblems, inProgress }]

  return (
    <Card className="flex flex-col">
      <CardHeader className="items-center pb-0">
        <CardTitle>New and in-progress problems</CardTitle>
        <CardDescription>Current active maintenance requests</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-1 items-center pb-0">
        <ChartContainer
          config={chartConfig}
          className="mx-auto aspect-square w-full max-w-[280px]"
        >
          <RadialBarChart
            data={chartData}
            endAngle={180}
            innerRadius={82}
            outerRadius={120}
          >
            <RadialBar
              dataKey="newProblems"
              fill="var(--color-newProblems)"
              stackId="active"
              cornerRadius={5}
              className="stroke-transparent stroke-2"
            />
            <RadialBar
              dataKey="inProgress"
              fill="var(--color-inProgress)"
              stackId="active"
              cornerRadius={5}
              className="stroke-transparent stroke-2"
            />
            <ChartTooltip
              cursor={false}
              content={<ChartTooltipContent hideLabel />}
            />
            <PolarRadiusAxis tick={false} tickLine={false} axisLine={false}>
              <Label
                content={(props) => (
                  <TotalLabel {...props} total={total} isLoading={isLoading} />
                )}
              />
            </PolarRadiusAxis>
          </RadialBarChart>
        </ChartContainer>
      </CardContent>
      <CardFooter className="flex flex-wrap justify-center gap-x-8 gap-y-2 text-sm">
        <div className="flex items-center gap-2">
          <span className="size-2.5 rounded-full bg-[var(--chart-1)]" />
          <span>New problems</span>
          <span className="font-semibold tabular-nums">
            {isLoading ? "—" : newProblems.toLocaleString()}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="size-2.5 rounded-full bg-[var(--chart-2)]" />
          <span>In progress</span>
          <span className="font-semibold tabular-nums">
            {isLoading ? "—" : inProgress.toLocaleString()}
          </span>
        </div>
      </CardFooter>
    </Card>
  )
}
