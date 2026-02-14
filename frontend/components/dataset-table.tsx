"use client"

import useSWR from "swr"
import { fetcher } from "@/lib/swr-fetcher"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

export type Dataset = {
  id: string
  name: string
  uploadedAt: string
  status: string
}

export function DatasetTable({ onAnalyze }: { onAnalyze?: (ds: Dataset) => void }) {
  const { data, error, isLoading } = useSWR<{ datasets: string[] }>(
    "http://127.0.0.1:8000/api/preprocessed-datasets",
    fetcher,
    { dedupingInterval: 5000 }
  )

  const datasets: Dataset[] =
    data?.datasets?.map((filename) => ({
      id: filename,
      name: filename,
      uploadedAt: new Date().toLocaleString(), // You can enhance this if backend sends timestamps
      status: "✅ Ready for Analysis",
    })) || []

  return (
    <div className="overflow-hidden rounded-2xl border border-gray-200 dark:border-gray-700">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Dataset</TableHead>
            <TableHead>Uploaded</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>

        <TableBody>
          {datasets.length > 0 ? (
            datasets.map((d) => (
              <TableRow key={d.id}>
                <TableCell className="font-medium">{d.name}</TableCell>
                <TableCell>{d.uploadedAt}</TableCell>
                <TableCell>{d.status}</TableCell>
                <TableCell className="text-right">
                  <Button size="sm" onClick={() => onAnalyze?.(d)}>
                    Analyze
                  </Button>
                </TableCell>
              </TableRow>
            ))
          ) : (
            <TableRow>
              <TableCell
                colSpan={4}
                className="text-center text-muted-foreground py-6"
              >
                {isLoading
                  ? "Loading datasets..."
                  : error
                  ? "Failed to fetch datasets"
                  : "No preprocessed datasets found"}
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  )
}
