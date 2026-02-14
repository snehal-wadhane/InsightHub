"use client"

import * as React from "react"
import { AppShell } from "@/components/app-shell"
import { DatasetTable, type Dataset } from "@/components/dataset-table"
import { AnalysisTabs } from "@/components/analysis-chart-card"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { useToast } from "@/hooks/use-toast"

type AnalysisResult = {
  stats: { mean: number; median: number; outliers: number }
  series: Array<{ name: string; value: number }>
}

export default function AnalyzePage() {
  const { toast } = useToast()
  const [selected, setSelected] = React.useState<Dataset | null>(null)
  const [result, setResult] = React.useState<AnalysisResult | null>(null)
  const [loading, setLoading] = React.useState(false)

  async function runAnalysis(ds: Dataset) {
    setSelected(ds)
    setLoading(true)
    setResult(null)
    const res = await fetch(`/api/analyze?id=${ds.id}`)
    if (!res.ok) {
      toast({ title: "Analysis failed", variant: "destructive" })
      setLoading(false)
      return
    }
    const json = (await res.json()) as AnalysisResult
    setResult(json)
    setLoading(false)
    toast({ title: "Analysis complete", description: `Dataset "${ds.name}" analyzed.` })
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <header className="space-y-1">
          <h1 className="text-2xl font-semibold">Data Analysis</h1>
          <p className="text-muted-foreground">Select a dataset to generate insights.</p>
        </header>

        <DatasetTable onAnalyze={runAnalysis} />

        {selected ? (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">
                Results for: <span className="text-primary">{selected.name}</span>
              </h2>
              <Button
                onClick={() => window.open(`/api/report?id=${selected.id}`, "_blank", "noopener")}
                disabled={!result || loading}
              >
                Download PDF Report
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Card className="rounded-2xl">
                <CardHeader>
                  <CardTitle className="text-sm text-muted-foreground">Mean</CardTitle>
                </CardHeader>
                <CardContent className="text-2xl font-semibold">
                  {result ? result.stats.mean : loading ? "..." : "-"}
                </CardContent>
              </Card>
              <Card className="rounded-2xl">
                <CardHeader>
                  <CardTitle className="text-sm text-muted-foreground">Median</CardTitle>
                </CardHeader>
                <CardContent className="text-2xl font-semibold">
                  {result ? result.stats.median : loading ? "..." : "-"}
                </CardContent>
              </Card>
              <Card className="rounded-2xl">
                <CardHeader>
                  <CardTitle className="text-sm text-muted-foreground">Outliers</CardTitle>
                </CardHeader>
                <CardContent className="text-2xl font-semibold">
                  {result ? result.stats.outliers : loading ? "..." : "-"}
                </CardContent>
              </Card>
            </div>


            <AnalysisTabs selectedFile={selected?.name} />

          </section>
        ) : null}
      </div>
    </AppShell>
  )
}
