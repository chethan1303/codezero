import { ArrowUpRightIcon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

function formatDate(value) {
  if (!value) return "No reports yet"
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? "No reports yet"
    : date.toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
      })
}

export function DataTable({ data = [], onSelectRoom, isLoading = false }) {
  return (
    <div className="overflow-hidden rounded-xl border bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Room</TableHead>
            <TableHead className="text-right">Total problems</TableHead>
            <TableHead className="text-right">Open</TableHead>
            <TableHead className="text-right">In progress</TableHead>
            <TableHead className="text-right">Resolved</TableHead>
            <TableHead className="text-right">Closed</TableHead>
            <TableHead className="text-right">High priority</TableHead>
            <TableHead>Last reported</TableHead>
            <TableHead>
              <span className="sr-only">View room</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading ? (
            <TableRow>
              <TableCell colSpan={9} className="h-24 text-center text-muted-foreground">
                Loading room reports...
              </TableCell>
            </TableRow>
          ) : data.length ? (
            data.map((room) => (
              <TableRow key={room.roomNumber}>
                <TableCell className="font-medium">{room.roomNumber}</TableCell>
                <TableCell className="text-right">{room.totalCount ?? 0}</TableCell>
                <TableCell className="text-right">
                  {room.countsByStatus?.Open ?? 0}
                </TableCell>
                <TableCell className="text-right">
                  {room.countsByStatus?.["In Progress"] ?? 0}
                </TableCell>
                <TableCell className="text-right">
                  {room.countsByStatus?.Resolved ?? 0}
                </TableCell>
                <TableCell className="text-right">
                  {room.countsByStatus?.Closed ?? 0}
                </TableCell>
                <TableCell className="text-right">
                  <Badge variant={room.activeHighPriorityCount ? "destructive" : "outline"}>
                    {room.activeHighPriorityCount ?? 0}
                  </Badge>
                </TableCell>
                <TableCell>{formatDate(room.lastReportedAt)}</TableCell>
                <TableCell className="text-right">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onSelectRoom?.(room.roomNumber)}
                    aria-label={`View problems in room ${room.roomNumber}`}
                  >
                    View
                    <ArrowUpRightIcon className="ml-1 size-4" />
                  </Button>
                </TableCell>
              </TableRow>
            ))
          ) : (
            <TableRow>
              <TableCell colSpan={9} className="h-24 text-center text-muted-foreground">
                No rooms match these filters.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  )
}
