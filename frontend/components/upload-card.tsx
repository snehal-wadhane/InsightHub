"use client"

import { useState, useEffect } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { UploadCloud, BarChart3, ArrowLeft, ArrowRight, Settings } from "lucide-react"
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Progress } from "@/components/ui/progress"
import { useToast } from "@/hooks/use-toast"
import { useRouter } from "next/navigation"
import { Switch } from "@/components/ui/switch"
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select"

const ACCEPTED = ["text/csv"]

export function UploadCard({ kind }: { kind: "Structured" | "Semi-Structured" | "Unstructured" }) {
  const { toast } = useToast()
  const router = useRouter()

  const [file, setFile] = useState<File | null>(null)
  const [loading, setLoading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [analysis, setAnalysis] = useState<any>(null)
  const [step, setStep] = useState(1)
  const [direction, setDirection] = useState(0)
  const [columns, setColumns] = useState<{ numeric: string[]; categorical: string[] }>({
    numeric: [],
    categorical: [],
  })

  const [config, setConfig] = useState({
    file: null as File | null,
    uploader: "",
    strategy_numeric: "none",
    strategy_categorical: "none",
    use_knn: false,
    n_neighbors: 5,
    scaling_method: "none",
    apply_encoding: true,
    encoding_type: "none",
    ordinal_mappings: "",
    outlier_method: "none",
    variance_thresh: "",
    apply_pca: false,
    n_components: "",
    custom_fields_enabled: false,
    custom_fields: "",
  })

  function handleFile(f: File) {
    if (!ACCEPTED.includes(f.type) && !f.name.endsWith(".csv")) {
      toast({ title: "Invalid file type", description: "Only CSV files are supported", variant: "destructive" })
      return
    }
    setFile(f)
    handleConfigChange("file", f)
  }

  async function analyze() {
    if (!file) {
      toast({ title: "No file selected", description: "Please upload your dataset first" })
      return
    }
    if (!config.uploader.trim()) {
      toast({ title: "Missing uploader", description: "Enter your name before analysis" })
      return
    }

    setLoading(true)
    setProgress(30)

    try {
      const fd = new FormData()
      fd.append("file", file)
      fd.append("uploader", config.uploader)

      const res = await fetch("http://127.0.0.1:8000/analyze/structured", {
        method: "POST",
        body: fd,
      })

      setProgress(70)
      const data = await res.json()
      if (!res.ok) throw new Error(data.message || "Analysis failed")

      setAnalysis(data)
      setProgress(100)
      toast({ title: "✅ Analysis complete", description: "Scroll down to review results and configure options" })
    } catch (e: any) {
      toast({ title: "Error", description: e.message || "Something went wrong", variant: "destructive" })
    } finally {
      setLoading(false)
    }
  }

  function handleConfigChange(key: string, value: any) {
    setConfig((prev) => ({ ...prev, [key]: value }))
  }

  useEffect(() => {
    if (analysis?.data_sample?.length) {
      const sample = analysis.data_sample[0]
      const numeric: string[] = []
      const categorical: string[] = []

      Object.entries(sample).forEach(([col, val]) => {
        const num = parseFloat(String(val))
        if (!isNaN(num) && String(val).trim() !== "") numeric.push(col)
        else categorical.push(col)
      })

      setColumns({ numeric, categorical })
    }
  }, [analysis])

  async function proceed() {
    if (!file) {
      toast({ title: "No file selected", description: "Please upload your dataset first" })
      return
    }

    // 🧩 Build per-column maps dynamically from config
    const perColImpute: Record<string, string> = {}
    const perColEncoding: Record<string, string> = {}
    const perColOutlier: Record<string, string> = {}
    const perColScaling: Record<string, string> = {}

    Object.entries(config).forEach(([key, value]) => {
      if (key.startsWith("strategy_")) {
        const col = key.replace("strategy_", "")
        perColImpute[col] = value as string
      }
      if (key.startsWith("encoding_")) {
        const col = key.replace("encoding_", "")
        perColEncoding[col] = value as string
      }
      if (key.startsWith("outlier_")) {
        const col = key.replace("outlier_", "")
        perColOutlier[col] = value as string
      }
      if (key.startsWith("scaling_")) {
        const col = key.replace("scaling_", "")
        perColScaling[col] = value as string
      }
    })

    // 🧩 Build main form data payload
    const payload = new FormData()
    payload.append("file", file)
    payload.append("uploader", config.uploader || "anonymous")
    payload.append("strategy_numeric", config.strategy_numeric || "none")
    payload.append("strategy_categorical", config.strategy_categorical || "none")
    payload.append("use_knn", String(config.use_knn))
    payload.append("n_neighbors", String(config.n_neighbors || 5))
    payload.append("apply_encoding", config.apply_encoding ? "true" : "false")
    payload.append("encoding_type", config.encoding_type || "none")
    payload.append("outlier_method", config.outlier_method || "none")
    payload.append("scaling_method", config.scaling_method || "none")
    payload.append("apply_pca", config.apply_pca ? "true" : "false")
    payload.append("n_components", config.n_components ? String(config.n_components) : "")
    payload.append("custom_fields_enabled", String(config.custom_fields_enabled))
    payload.append("custom_fields", config.custom_fields || "")

    // 🧩 Add the new per-column maps
    payload.append("per_col_impute_map", JSON.stringify(perColImpute))
    payload.append("per_col_encoding_map", JSON.stringify(perColEncoding))
    payload.append("per_col_outlier_map", JSON.stringify(perColOutlier))
    payload.append("per_col_scaling_map", JSON.stringify(perColScaling))

    try {
      const res = await fetch("http://127.0.0.1:8000/structured/custom", {
        method: "POST",
        body: payload,
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || data.message || "Ingestion failed")

      toast({ title: "✅ Ingestion complete", description: "Your dataset was successfully processed!" })
      router.push("/pipelines")
    } catch (e: any) {
      toast({ title: "Error", description: e.message || "Something went wrong", variant: "destructive" })
    }
  }


  function nextStep() {
    if (step < 5) {
      setDirection(1)
      setStep(step + 1)
    }
  }
  function prevStep() {
    if (step > 1) {
      setDirection(-1)
      setStep(step - 1)
    }
  }

  return (
    <Card className="rounded-2xl shadow-lg border border-border/60 overflow-hidden">
      <CardHeader className="flex flex-col gap-1">
        <CardTitle className="flex items-center gap-2 text-lg font-semibold">
          <UploadCloud className="h-5 w-5 text-primary" /> {kind} Data Upload
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Upload a structured dataset (.csv) for automated analysis and preprocessing.
        </p>
      </CardHeader>

      <CardContent className="space-y-6">
        {!analysis && (
          <>
            <div className="space-y-2">
              <Label>Uploader Name</Label>
              <Input
                placeholder="Enter your name"
                value={config.uploader}
                onChange={(e) => handleConfigChange("uploader", e.target.value)}
              />
            </div>

            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                const f = e.dataTransfer.files?.[0]
                if (f) handleFile(f)
              }}
              className="border-2 border-dashed rounded-xl p-6 text-center bg-muted/40 hover:bg-muted/60 transition-all"
            >
              <div className="flex flex-col items-center gap-2">
                <UploadCloud className="size-8 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">
                  Drag & drop a CSV file or choose manually
                </p>
                <Input
                  type="file"
                  accept=".csv"
                  onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
                  className="max-w-xs mt-2"
                />
                {file && <p className="text-xs mt-1 text-primary">Selected: {file.name}</p>}
              </div>
            </div>

            {progress > 0 && <Progress value={progress} />}
          </>
        )}

        {analysis && (
          <>
            <div className="rounded-lg bg-muted/40 p-4">
              <div className="flex items-center gap-2 mb-2">
                <BarChart3 className="w-4 h-4 text-primary" />
                <h3 className="font-semibold">Analysis Summary</h3>
              </div>
              <p className="text-sm text-muted-foreground">
                Rows: {analysis.info.rows} | Missing %: {(analysis.info.missing_percentage * 100).toFixed(2)}%
              </p>
              <p className="text-xs mt-1 break-words text-muted-foreground">
                <strong>Columns:</strong> {analysis.info.columns.join(", ")}
              </p>
            </div>

            <div className="relative overflow-hidden mt-4 h-[420px]">
              <AnimatePresence custom={direction} mode="wait">
                <motion.div
                  key={step}
                  custom={direction}
                  initial={{ x: direction > 0 ? 400 : -400, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  exit={{ x: direction > 0 ? -400 : 400, opacity: 0 }}
                  transition={{ duration: 0.6 }}
                  className="absolute w-full h-full px-2 overflow-y-auto"
                >

                  {/* Step 1 */}
                  {step === 1 && (
                    <div className="space-y-3 pb-6">
                      <h3 className="font-semibold text-center text-primary">Missing Values</h3>

                      <h4 className="font-medium mt-2 mb-1">Numerical Columns</h4>
                      {columns.numeric.length ? (
                        columns.numeric.map((col) => (
                          <div key={col} className="flex justify-between items-center border rounded-md px-3 py-2 mb-1">
                            <span>{col}</span>
                            <Select
                              value={config[`strategy_${col}`] || "none"}
                              onValueChange={(v) => handleConfigChange(`strategy_${col}`, v)}
                            >
                              <SelectTrigger className="w-32"><SelectValue placeholder="None" /></SelectTrigger>
                              <SelectContent>
                                <SelectItem value="none">None</SelectItem>
                                <SelectItem value="mean">Mean</SelectItem>
                                <SelectItem value="median">Median</SelectItem>
                                <SelectItem value="zero">Zero</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                        ))
                      ) : <p className="text-sm text-muted-foreground">No numerical columns detected</p>}

                      <h4 className="font-medium mt-4 mb-1">Categorical Columns</h4>
                      {columns.categorical.length ? (
                        columns.categorical.map((col) => (
                          <div key={col} className="flex justify-between items-center border rounded-md px-3 py-2 mb-1">
                            <span>{col}</span>
                            <Select
                              value={config[`strategy_${col}`] || "none"}
                              onValueChange={(v) => handleConfigChange(`strategy_${col}`, v)}
                            >
                              <SelectTrigger className="w-32"><SelectValue placeholder="None" /></SelectTrigger>
                              <SelectContent>
                                <SelectItem value="none">None</SelectItem>
                                <SelectItem value="mode">Mode</SelectItem>
                                <SelectItem value="unknown">Unknown</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                        ))
                      ) : <p className="text-sm text-muted-foreground">No categorical columns detected</p>}
                    </div>
                  )}

                  {/* Step 2 */}
                  {step === 2 && (
                    <div className="space-y-3 pb-6">
                      <h3 className="font-semibold text-center text-primary">Encoding</h3>
                      <div className="flex items-center justify-between border rounded-md px-3 py-2">
                        <Label htmlFor="encoding">Apply Encoding</Label>
                        <Switch
                          id="encoding"
                          checked={config.apply_encoding}
                          onCheckedChange={(v) => handleConfigChange("apply_encoding", v)}
                        />
                      </div>

                      {config.apply_encoding && (
                        <>
                          <h4 className="font-medium mt-2 mb-1">Categorical Columns</h4>
                          {columns.categorical.length ? (
                            columns.categorical.map((col) => (
                              <div key={col} className="flex justify-between items-center border rounded-md px-3 py-2 mb-1">
                                <span>{col}</span>
                                <Select
                                  value={config[`encoding_${col}`] || "none"}
                                  onValueChange={(v) => handleConfigChange(`encoding_${col}`, v)}
                                >
                                  <SelectTrigger className="w-32"><SelectValue placeholder="None" /></SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="none">None</SelectItem>
                                    <SelectItem value="one_hot">One-Hot</SelectItem>
                                    <SelectItem value="ordinal">Ordinal</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>
                            ))
                          ) : <p className="text-sm text-muted-foreground">No categorical columns found</p>}
                        </>
                      )}
                    </div>
                  )}

                  {/* Step 3 */}
                  {step === 3 && (
                    <div className="space-y-6 pb-6">
                      <h3 className="font-semibold text-center text-primary">Outlier Detection</h3>
                      <p className="text-sm text-muted-foreground text-center">
                        Choose appropriate outlier handling methods for numerical and categorical columns.
                      </p>

                      <div className="space-y-3">
                        <h4 className="font-semibold text-muted-foreground text-sm border-b pb-1">
                          Numerical Columns
                        </h4>

                        {columns.numeric.length ? (
                          columns.numeric.map((col) => (
                            <div key={col} className="flex justify-between items-center border rounded-md px-3 py-2 mb-1">
                              <span>{col}</span>
                              <Select
                                value={config[`outlier_${col}`] || "none"}
                                onValueChange={(v) => handleConfigChange(`outlier_${col}`, v)}
                              >
                                <SelectTrigger className="w-36">
                                  <SelectValue placeholder="None" />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="none">None</SelectItem>
                                  <SelectItem value="zscore">Z-Score</SelectItem>
                                  <SelectItem value="iqr">IQR</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                          ))
                        ) : <p className="text-sm text-muted-foreground">No numerical columns found</p>}
                      </div>

                      <div className="space-y-3 pt-3 border-t">
                        <h4 className="font-semibold text-muted-foreground text-sm border-b pb-1">
                          Categorical Columns
                        </h4>

                        {columns.categorical.length ? (
                          columns.categorical.map((col) => (
                            <div key={col} className="flex justify-between items-center border rounded-md px-3 py-2 mb-1">
                              <span>{col}</span>
                              <Select
                                value={config[`outlier_${col}`] || "none"}
                                onValueChange={(v) => handleConfigChange(`outlier_${col}`, v)}
                              >
                                <SelectTrigger className="w-40">
                                  <SelectValue placeholder="None" />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="none">None</SelectItem>
                                  <SelectItem value="mode">Mode Replacement</SelectItem>
                                  <SelectItem value="frequency">Frequency Encoding</SelectItem>
                                  <SelectItem value="rare_category">Rare Category Grouping</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                          ))
                        ) : <p className="text-sm text-muted-foreground">No categorical columns found</p>}
                      </div>
                    </div>
                  )}

                  {/* Step 4 */}
                  {step === 4 && (
                    <div className="space-y-6 pb-6">
                      <h3 className="font-semibold text-center text-primary">Scaling Methods</h3>
                      <p className="text-sm text-muted-foreground text-center">
                        Choose an appropriate scaling technique for each numerical column to standardize feature values.
                      </p>

                      <div className="space-y-3">
                        <h4 className="font-semibold text-muted-foreground text-sm border-b pb-1">
                          Numerical Columns
                        </h4>

                        {columns.numeric.length ? (
                          columns.numeric.map((col) => (
                            <div key={col} className="flex justify-between items-center border rounded-md px-3 py-2 mb-1">
                              <span>{col}</span>
                              <Select
                                value={config[`scaling_${col}`] || "none"}
                                onValueChange={(v) => handleConfigChange(`scaling_${col}`, v)}
                              >
                                <SelectTrigger className="w-40">
                                  <SelectValue placeholder="None" />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="none">None</SelectItem>
                                  <SelectItem value="standard">Standard Scaler</SelectItem>
                                  <SelectItem value="minmax">Min-Max Scaler</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                          ))
                        ) : <p className="text-sm text-muted-foreground">No numerical columns found</p>}
                      </div>

                      <div className="text-xs text-muted-foreground mt-3 bg-muted/40 rounded-md p-3 border">
                        <p><strong>ℹ️ Note:</strong> Scaling helps normalize feature ranges to improve model performance.
                          - <em>Standard Scaler</em> centers data around mean = 0, std = 1.
                          - <em>Min-Max Scaler</em> normalizes values between 0 and 1.</p>
                      </div>
                    </div>
                  )}

                  {/* Step 5 */}
                  {step === 5 && (
                    <div className="space-y-3 pb-6">
                      <h3 className="font-semibold text-center text-primary">Miscellaneous</h3>
                      <div className="flex items-center justify-between border rounded-md px-3 py-2">
                        <Label htmlFor="knn">Use KNN Imputation</Label>
                        <Switch
                          id="knn"
                          checked={config.use_knn}
                          onCheckedChange={(v) => handleConfigChange("use_knn", v)}
                        />
                      </div>
                      {config.use_knn && (
                        <Input
                          placeholder="n_neighbors"
                          type="number"
                          value={config.n_neighbors}
                          onChange={(e) => handleConfigChange("n_neighbors", e.target.value)}
                        />
                      )}

                      <div className="flex items-center justify-between border rounded-md px-3 py-2">
                        <Label htmlFor="pca">Apply PCA</Label>
                        <Switch
                          id="pca"
                          checked={config.apply_pca}
                          onCheckedChange={(v) => handleConfigChange("apply_pca", v)}
                        />
                      </div>
                      {config.apply_pca && (
                        <Input
                          placeholder="Number of components"
                          type="number"
                          value={config.n_components}
                          onChange={(e) => handleConfigChange("n_components", e.target.value)}
                        />
                      )}

                      <div className="flex items-center justify-between border rounded-md px-3 py-2">
                        <Label htmlFor="custom_fields">Enable Custom Fields</Label>
                        <Switch
                          id="custom_fields"
                          checked={config.custom_fields_enabled}
                          onCheckedChange={(v) => handleConfigChange("custom_fields_enabled", v)}
                        />
                      </div>
                      {config.custom_fields_enabled && (
                        <Input
                          placeholder="Enter custom field names (comma separated)"
                          value={config.custom_fields}
                          onChange={(e) => handleConfigChange("custom_fields", e.target.value)}
                        />
                      )}
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>

              <div className="absolute top-1/2 -translate-y-1/2 w-full flex justify-between px-2 pointer-events-none">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={prevStep}
                  disabled={step === 1}
                  className="pointer-events-auto -ml-8 bg-white border border-gray-300 hover:bg-gray-100 shadow-lg rounded-full"
                >
                  <ArrowLeft className="h-5 w-5 text-primary" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={nextStep}
                  disabled={step === 5}
                  className="pointer-events-auto -mr-8 bg-white border border-gray-300 hover:bg-gray-100 shadow-lg rounded-full"
                >
                  <ArrowRight className="h-5 w-5 text-primary" />
                </Button>
              </div>
              <div className="flex justify-center mt-4 absolute bottom-2 left-0 right-0">
                {[1, 2, 3, 4, 5].map((s) => (
                  <div
                    key={s}
                    className={`w-3 h-3 rounded-full mx-1 transition-all ${s === step ? "bg-primary" : "bg-gray-300"}`}
                  />
                ))}
              </div>
            </div>
          </>
        )}
      </CardContent>

      {analysis?.recommendations && (
        <div className="rounded-xl border bg-card p-5 shadow-md space-y-4 h-full overflow-auto">
          {/* Header */}
          <div className="flex items-center justify-between border-b pb-2">
            <h3 className="font-semibold flex items-center gap-2 text-lg text-primary">
              <Settings className="w-5 h-5" /> Recommendations
            </h3>
            <span className="text-xs text-muted-foreground">
              {Object.keys(analysis.recommendations).length} sections
            </span>
          </div>

          {/* Sections */}
          <div className="space-y-4">
            {Object.entries(analysis.recommendations).map(([section, values]: any) => (
              <div
                key={section}
                className="border rounded-lg bg-muted/30 p-4 hover:bg-muted/50 transition-colors"
              >
                {/* Section Title */}
                <h4 className="font-semibold text-primary text-sm uppercase tracking-wide border-b pb-1 mb-3">
                  {section.replace(/_/g, " ")}
                </h4>

                {/* Section Content */}
                {typeof values === "object" && values !== null ? (
                  <div className="space-y-3">
                    {Object.entries(values).map(([sub, v]: any) => (
                      <div key={sub} className="rounded-md bg-background border p-3">
                        {/* Sub-section title */}
                        <div className="flex items-center justify-between mb-1">
                          <p className="font-medium text-foreground text-sm">{sub}</p>
                          {typeof v === "object" && v !== null && (
                            <span className="text-xs text-muted-foreground">
                              {Object.keys(v).length} fields
                            </span>
                          )}
                        </div>

                        {/* Sub-section content */}
                        {typeof v === "object" && v !== null ? (
                          <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm text-muted-foreground">
                            {Object.entries(v).map(([col, method]: any) => (
                              <div
                                key={col}
                                className="flex justify-between border-b border-border/40 py-1"
                              >
                                <span className="font-medium text-foreground">{col}</span>
                                <span className="italic">{String(method)}</span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-muted-foreground text-sm italic mt-1">
                            {String(v)}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground italic">{String(values)}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}



      {analysis?.reasoning && (
        <div className="rounded-lg bg-muted/40 p-4 h-full overflow-auto">
          <h3 className="font-semibold mb-2">Reasoning</h3>
          {Object.entries(analysis.reasoning).map(([col, reason]: any) => (
            <p key={col} className="text-sm mb-1">
              <strong>{col}:</strong> {String(reason)}
            </p>
          ))}
        </div>
      )}

      {analysis?.data_sample && (
        <div className="rounded-lg bg-muted/40 p-4 h-full overflow-auto">
          <h3 className="font-semibold mb-2">
            Data Sample (first {analysis.data_sample.length} rows)
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm border border-border/40 rounded-md">
              <thead className="bg-muted/50">
                <tr>
                  {Object.keys(analysis.data_sample[0]).map((col) => (
                    <th key={col} className="border px-2 py-1 text-left">{col}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {analysis.data_sample.map((row: any, idx: number) => (
                  <tr key={idx} className={idx % 2 === 0 ? "bg-muted/20" : ""}>
                    {Object.values(row).map((val, i) => (
                      <td key={i} className="border px-2 py-1">{String(val)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <CardFooter className="flex justify-end">
        {!analysis ? (
          <Button onClick={analyze} disabled={loading}>
            {loading ? "Analyzing..." : "Analyze Dataset"}
          </Button>
        ) : (
          <Button onClick={proceed}>Proceed →</Button>
        )}
      </CardFooter>
    </Card>
  )
}
