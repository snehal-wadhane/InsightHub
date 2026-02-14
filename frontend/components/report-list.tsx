
"use client"

import useSWR from "swr"
import { fetcher } from "@/lib/swr-fetcher"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useToast } from "@/hooks/use-toast"

type Report = { id: string; name: string; date: string }

export function ReportList() {
  const { toast } = useToast()
  const { data, mutate } = useSWR<Report[]>("http://localhost:8000/api/reports1", fetcher)



  async function download(id: string) {
    const res = await fetch(`http://localhost:8000/api/report?id=${id}`)
    if (!res.ok) {
      toast({ title: "Download failed", variant: "destructive" })
      return
    }

    const blob = await res.blob()
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = id // file name for saving
    document.body.appendChild(a)
    a.click()
    a.remove()
    window.URL.revokeObjectURL(url)

    toast({ title: "Report downloaded successfully" })
  }


  async function remove(id: string) {
    await fetch(`http://localhost:8000/api/reports?id=${id}`, { method: "DELETE" })
    mutate()
  }

  return (
    <div className="overflow-hidden rounded-2xl border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Report</TableHead>
            <TableHead>Date</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {(data ?? []).map((r) => (
            <TableRow key={r.id}>
              <TableCell className="font-medium">{r.name}</TableCell>
              <TableCell>{r.date}</TableCell>
              <TableCell className="text-right space-x-2">
                <Button size="sm" variant="secondary" onClick={() => download(r.id)}>
                  Download
                </Button>
                <Button size="sm" variant="outline" onClick={() => remove(r.id)}>
                  Delete
                </Button>
              </TableCell>
            </TableRow>
          ))}
          {!data?.length && (
            <TableRow>
              <TableCell colSpan={3} className="text-muted-foreground">
                No reports generated
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  )
}

