"use client"

import useSWR from "swr"
import { fetcher } from "@/lib/swr-fetcher"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

export function RecentActivityTable() {
  const { data } = useSWR<{ name: string; date: string; status: string }[]>("/api/activity", fetcher, {
    dedupingInterval: 5000,
  })

  return (
    <div className="overflow-hidden rounded-2xl border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Dataset</TableHead>
            <TableHead>Uploaded</TableHead>
            <TableHead>Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {(data ?? []).map((row, i) => (
            <TableRow key={i}>
              <TableCell className="font-medium">{row.name}</TableCell>
              <TableCell>{row.date}</TableCell>
              <TableCell>{row.status}</TableCell>
            </TableRow>
          ))}
          {!data?.length && (
            <TableRow>
              <TableCell colSpan={3} className="text-muted-foreground">
                No recent activity
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  )
}
