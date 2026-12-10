import { AlertTriangleIcon, ClipboardListIcon, CircleDashedIcon, WrenchIcon } from "lucide-react"

import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

export function SectionCards({ stats, isLoading = false }) {
  const cards = [
    {
      label: "Total problems",
      value: stats?.total,
      icon: ClipboardListIcon,
      description: "All reported maintenance requests",
    },
    {
      label: "Open",
      value: stats?.byStatus?.Open,
      icon: CircleDashedIcon,
      description: "Waiting for admin review",
    },
    {
      label: "In progress",
      value: stats?.byStatus?.["In Progress"],
      icon: WrenchIcon,
      description: "Currently being addressed",
    },
    {
      label: "Active high priority",
      value: stats?.activeHighPriorityCount,
      icon: AlertTriangleIcon,
      description: "High priority and not resolved",
    },
  ]

  return (
    <div className="grid grid-cols-1 gap-4 px-4 sm:grid-cols-2 lg:px-6 xl:grid-cols-4">
      {cards.map(({ label, value, icon: Icon, description }) => (
        <Card key={label} className="@container/card">
          <CardHeader>
            <CardDescription className="flex items-center gap-2">
              <Icon className="size-4" />
              {label}
            </CardDescription>
            <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
              {isLoading ? "—" : (value ?? 0).toLocaleString()}
            </CardTitle>
            <p className="text-sm text-muted-foreground">{description}</p>
          </CardHeader>
        </Card>
      ))}
    </div>
  )
}
