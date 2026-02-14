"use client"

import * as React from "react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select"
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, LineChart, Line, CartesianGrid, Legend } from "recharts"
import { toast } from "@/hooks/use-toast"

type Col = { name: string; dtype: string }

export function AnalysisTabs({ selectedFile }: { selectedFile?: string }) {
  const [columns, setColumns] = React.useState<Col[]>([])
  const [dists, setDists] = React.useState<any>({})
  const [missing, setMissing] = React.useState<Record<string, number>>({})
  const [outliers, setOutliers] = React.useState<Record<string, number>>({})
  const [percentiles, setPercentiles] = React.useState<any>({})
  const [stats, setStats] = React.useState<any>({})
  const [target, setTarget] = React.useState<string>("")
  const [automlRes, setAutomlRes] = React.useState<any>(null)
  const hasFile = !!selectedFile

  // Load columns for target selection
  React.useEffect(() => {
    if (!hasFile) return
    fetch(`http://127.0.0.1:8000/api/file-columns?file=${encodeURIComponent(selectedFile!)}`)
      .then(r => r.json())
      .then(j => setColumns(j.columns || []))
      .catch(() => setColumns([]))
  }, [selectedFile, hasFile])

  // Load distributions/outliers/missing
  React.useEffect(() => {
    if (!hasFile) return
    fetch(`http://127.0.0.1:8000/api/distributions?file=${encodeURIComponent(selectedFile!)}`)
      .then(r => r.json())
      .then(j => {
        setDists(j.distributions || {})
        setPercentiles(j.percentiles || {})
        setOutliers(j.outliers || {})
        setMissing(j.missing || {})
      })
      .catch(() => {
        toast({ title: "Failed to load distributions", variant: "destructive" })
      })
  }, [selectedFile, hasFile])

  // Load stats tests
  React.useEffect(() => {
    if (!hasFile) return
    fetch(`http://127.0.0.1:8000/api/stats?file=${encodeURIComponent(selectedFile!)}`)
      .then(r => r.json())
      .then(j => setStats(j.stats || {}))
      .catch(() => setStats({}))
  }, [selectedFile, hasFile])

  // Build data for Missing & Outliers bar charts
  const missingData = Object.entries(missing).map(([col, val]) => ({ col, value: val as number }))
  const outlierData = Object.entries(outliers).map(([col, val]) => ({ col, value: val as number }))

  // Build histogram data for first few numeric cols
  const histBlocks = Object.entries(dists).slice(0, 3).map(([col, obj]: [string, any]) => {
    const bins = obj?.bins || []
    const counts = obj?.counts || []
    const rows = bins.slice(0, -1).map((b: number, i: number) => ({
      bin: `${bins[i].toFixed(1)}–${bins[i + 1].toFixed(1)}`,
      count: counts[i] ?? 0,
    }))
    return { col, rows }
  })

  const onOpenProfile = () => {
    if (!hasFile) {
      toast({ title: "Select a dataset first", variant: "destructive" })
      return
    }
    window.open(`http://127.0.0.1:8000/api/profile?file=${encodeURIComponent(selectedFile!)}`, "_blank", "noopener")
  }

  const runAutoML = async () => {
    if (!hasFile || !target) {
      toast({ title: "Pick a target column", variant: "destructive" })
      return
    }
    try {
      const res = await fetch("http://127.0.0.1:8000/api/automl", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ file: selectedFile, target }),
      })
      const data = await res.json()
      if (data.detail) throw new Error(data.detail)
      setAutomlRes(data)
      toast({ title: "AutoML completed ✅" })
    } catch (e: any) {
      toast({ title: "AutoML failed", description: e?.message, variant: "destructive" })
    }
  }

  return (
    <Tabs defaultValue="summary" className="w-full">
      <TabsList className="mb-4">
        <TabsTrigger value="summary">Summary</TabsTrigger>
        <TabsTrigger value="distributions">Distributions</TabsTrigger>
        <TabsTrigger value="quality">Outliers & Missing</TabsTrigger>
        <TabsTrigger value="stats">Stat Tests</TabsTrigger>
        <TabsTrigger value="profile">Profiling</TabsTrigger>
        <TabsTrigger value="automl">AutoML</TabsTrigger>
      </TabsList>

      {/* Summary (quick glance) */}
      <TabsContent value="summary">
        <Card className="rounded-2xl">
          <CardHeader><CardTitle>Dataset Summary</CardTitle></CardHeader>
          <CardContent>
            {hasFile ? (
              <div className="text-sm text-muted-foreground">
                <p>File: <span className="font-medium text-foreground">{selectedFile}</span></p>
                <p>Columns: {columns.length}</p>
                <p>Numeric columns: {columns.filter(c => c.dtype.includes("int") || c.dtype.includes("float")).length}</p>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Select a dataset above.</p>
            )}
          </CardContent>
        </Card>
      </TabsContent>

      {/* Distributions */}
      <TabsContent value="distributions">
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {Object.keys(dists || {}).length === 0 && (
            <Card>
              <CardContent className="py-8 text-sm text-muted-foreground text-center">
                No numeric columns found or unable to compute distributions.
              </CardContent>
            </Card>
          )}

          {Object.entries(dists || {}).slice(0, 6).map(([col, dist]: [string, any]) => {
            if (!dist?.bins?.length || !dist?.counts?.length) return null;

            // Ensure equal array lengths
            const len = Math.min(dist.bins.length - 1, dist.counts.length);
            const rows = Array.from({ length: len }, (_, i) => ({
              bin: `${Number(dist.bins[i]).toFixed(1)}–${Number(dist.bins[i + 1]).toFixed(1)}`,
              count: dist.counts[i],
            }));

            return (
              <Card key={col} className="rounded-2xl border border-gray-200 dark:border-gray-700">
                <CardHeader>
                  <CardTitle className="text-sm">{col} — Histogram</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={rows} margin={{ top: 10, right: 10, left: 0, bottom: 20 }}>
                        <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                        <XAxis
                          dataKey="bin"
                          angle={-40}
                          textAnchor="end"
                          interval={Math.ceil(len / 6)} // show only a few labels
                          tick={{ fontSize: 10 }}
                        />
                        <YAxis tick={{ fontSize: 10 }} />
                        <Tooltip
                          contentStyle={{ fontSize: "12px", borderRadius: "8px" }}
                          labelFormatter={(l) => `Bin: ${l}`}
                        />
                        <Bar dataKey="count" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </TabsContent>


      {/* Outliers & Missing */}
      <TabsContent value="quality">
        <div className="space-y-6">

          {/* Summary Cards */}
          <div className="grid sm:grid-cols-2 gap-4">
            <Card className="rounded-2xl border border-gray-200 dark:border-gray-700">
              <CardContent className="p-4 text-center">
                <p className="text-xs text-gray-400 dark:text-gray-500 uppercase">Total Missing Cells</p>
                <p className="text-2xl font-semibold text-orange-400">
                  {Object.values(missing || {}).reduce((a, b) => a + b, 0).toLocaleString()}
                </p>
              </CardContent>
            </Card>

            <Card className="rounded-2xl border border-gray-200 dark:border-gray-700">
              <CardContent className="p-4 text-center">
                <p className="text-xs text-gray-400 dark:text-gray-500 uppercase">Detected Outliers (IQR)</p>
                <p className="text-2xl font-semibold text-red-400">
                  {Object.values(outliers || {}).reduce((a, b) => a + b, 0).toLocaleString()}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Charts */}
          <div className="grid md:grid-cols-2 gap-6">
            {/* Missing Values */}
            <Card className="rounded-2xl border border-gray-200 dark:border-gray-700">
              <CardHeader className="pb-0">
                <CardTitle className="text-sm flex items-center gap-2">
                  <span>🧩 Missing Values per Column</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-80 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={Object.entries(missing || {}).map(([col, val]) => ({ col, value: val }))}
                      layout="vertical"
                      margin={{ top: 10, right: 30, left: 70, bottom: 10 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                      <XAxis type="number" tick={{ fontSize: 11 }} />
                      <YAxis
                        dataKey="col"
                        type="category"
                        tick={{ fontSize: 11 }}
                        width={100}
                      />
                      <Tooltip
                        labelFormatter={(label) => `Column: ${label}`}
                        formatter={(val) => [`${val}`, "Missing Count"]}
                        contentStyle={{
                          fontSize: "12px",
                          borderRadius: "8px",
                          background: "#1f2937",
                          color: "#f9fafb",
                        }}
                      />
                      <Bar
                        dataKey="value"
                        fill="#f97316"
                        radius={[4, 4, 4, 4]}
                        isAnimationActive={false}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            {/* Outlier Counts */}
            <Card className="rounded-2xl border border-gray-200 dark:border-gray-700">
              <CardHeader className="pb-0">
                <CardTitle className="text-sm flex items-center gap-2">
                  <span>⚠️ Outlier Counts (IQR Method)</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-80 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={Object.entries(outliers || {}).map(([col, val]) => ({ col, value: val }))}
                      layout="vertical"
                      margin={{ top: 10, right: 30, left: 70, bottom: 10 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                      <XAxis type="number" tick={{ fontSize: 11 }} />
                      <YAxis
                        dataKey="col"
                        type="category"
                        tick={{ fontSize: 11 }}
                        width={100}
                      />
                      <Tooltip
                        labelFormatter={(label) => `Column: ${label}`}
                        formatter={(val) => [`${val}`, "Outlier Count"]}
                        contentStyle={{
                          fontSize: "12px",
                          borderRadius: "8px",
                          background: "#1f2937",
                          color: "#f9fafb",
                        }}
                      />
                      <Bar
                        dataKey="value"
                        fill="#ef4444"
                        radius={[4, 4, 4, 4]}
                        isAnimationActive={false}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </TabsContent>




      {/* Statistical tests */}
      <TabsContent value="stats">
        <Card className="rounded-2xl">
          <CardHeader><CardTitle>Statistical Tests</CardTitle></CardHeader>
          <CardContent className="overflow-x-auto">
            {Object.keys(stats).length === 0 ? (
              <p className="text-sm text-muted-foreground">No stats available.</p>
            ) : (
              <table className="min-w-full border text-sm">
                <thead className="bg-gray-100 dark:bg-gray-800">
                  <tr>
                    <th className="px-3 py-2 border text-left">Column</th>
                    <th className="px-3 py-2 border text-left">Count</th>
                    <th className="px-3 py-2 border text-left">Mean</th>
                    <th className="px-3 py-2 border text-left">Std</th>
                    <th className="px-3 py-2 border text-left">Skew</th>
                    <th className="px-3 py-2 border text-left">Kurtosis</th>
                    <th className="px-3 py-2 border text-left">Shapiro p</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(stats).map(([col, s]: [string, any]) => (
                    <tr key={col}>
                      <td className="px-3 py-1 border">{col}</td>
                      <td className="px-3 py-1 border">{s.count}</td>
                      <td className="px-3 py-1 border">{s.mean?.toFixed(3)}</td>
                      <td className="px-3 py-1 border">{s.std?.toFixed(3)}</td>
                      <td className="px-3 py-1 border">{s.skew?.toFixed(3)}</td>
                      <td className="px-3 py-1 border">{s.kurtosis?.toFixed(3)}</td>
                      <td className="px-3 py-1 border">{s.normality_p == null ? "—" : s.normality_p.toFixed(4)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>
      </TabsContent>

      {/* Profiling */}
      <TabsContent value="profile">
        <Card className="rounded-2xl">
          <CardHeader><CardTitle>Data Profiling</CardTitle></CardHeader>
          <CardContent className="flex items-center gap-3">
            <Button onClick={onOpenProfile} disabled={!hasFile}>Open HTML Profile</Button>
            <p className="text-sm text-muted-foreground">Generates a full exploratory report (ydata-profiling).</p>
          </CardContent>
        </Card>
      </TabsContent>

      {/* AutoML */}
      <TabsContent value="automl">
        <Card className="rounded-2xl">
          <CardHeader><CardTitle>AutoML (RandomForest)</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-3">
              <Select value={target} onValueChange={setTarget}>
                <SelectTrigger className="w-64">
                  <SelectValue placeholder="Select target column" />
                </SelectTrigger>
                <SelectContent>
                  {columns.map(c => (
                    <SelectItem key={c.name} value={c.name}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button onClick={runAutoML} disabled={!hasFile || !target}>Train</Button>
            </div>

            {automlRes && (
              <>
                <Card className="rounded-xl">
                  <CardHeader><CardTitle className="text-sm">Metrics</CardTitle></CardHeader>
                  <CardContent>
                    <pre className="text-xs p-3 bg-muted/40 rounded">{JSON.stringify(automlRes.metrics, null, 2)}</pre>
                    <p className="text-xs text-muted-foreground mt-2">
                      Train: {automlRes.n_train} • Test: {automlRes.n_test}
                    </p>
                  </CardContent>
                </Card>

                {Array.isArray(automlRes.feature_importances) && automlRes.feature_importances.length > 0 && (
                  <Card className="rounded-xl">
                    <CardHeader><CardTitle className="text-sm">Feature Importances (Top 20)</CardTitle></CardHeader>
                    <CardContent>
                      <div className="h-72">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={automlRes.feature_importances}>
                            <XAxis dataKey="feature" hide />
                            <YAxis />
                            <Tooltip />
                            <Bar dataKey="importance" />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </CardContent>
                  </Card>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </TabsContent>
    </Tabs >
  )
}
