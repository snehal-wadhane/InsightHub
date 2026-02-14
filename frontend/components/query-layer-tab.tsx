"use client"
import Papa from "papaparse";
import * as XLSX from "xlsx";
import React from "react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { Download, Upload, Filter, BarChart3 } from "lucide-react";
import { toast } from "@/hooks/use-toast";

export default function QueryBuilder() {
  const [columns, setColumns] = React.useState<any[]>([]);
  const [filters, setFilters] = React.useState<Record<string, { op: string; val: string }>>({});
  const [queryResult, setQueryResult] = React.useState<any[]>([]);
  const [apiUrl, setApiUrl] = React.useState("");
  const [fileMeta, setFileMeta] = React.useState<{ file_id?: string; filename?: string }>({});
  const [debugVisible, setDebugVisible] = React.useState(false);
  const [numericSummary, setNumericSummary] = React.useState<any>({});
  const [categoricalSummary, setCategoricalSummary] = React.useState<any>({});
  const [rowCount, setRowCount] = React.useState<number>(0);

  // 🧩 Upload CSV/JSON
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append("file", file);

    try {
      const uploadRes = await fetch("http://127.0.0.1:8000/api/upload", {
        method: "POST",
        body: formData,
      });
      if (!uploadRes.ok) throw new Error("Upload failed");

      const uploadData = await uploadRes.json();
      const { file_id, filename } = uploadData;
      setFileMeta({ file_id, filename });
      localStorage.setItem("fileMeta", JSON.stringify({ file_id, filename }));

      const colRes = await fetch(`http://127.0.0.1:8000/api/columns?file_id=${file_id}`);
      const colData = await colRes.json();

      if (colData.columns) {
        setColumns(colData.columns);
        setFilters({});
        const initFilters: Record<string, { op: string; val: string }> = {};
        colData.columns.forEach((col: any) => {
          initFilters[col.name] = { op: ">", val: "" };
        });
        setFilters(initFilters);

        toast({
          title: "✅ Dataset Loaded",
          description: "Columns detected successfully.",
        });
      } else {
        toast({
          title: "Error",
          description: "No columns found.",
          variant: "destructive",
        });
      }
    } catch {
      toast({ title: "Upload failed", variant: "destructive" });
    }
  };

  const isNumericColumn = (dtype: string) =>
    dtype.includes("int") || dtype.includes("float") || dtype.includes("number");

  const handleRunQuery = async () => {
    const stored = localStorage.getItem("fileMeta");
    const { file_id } = fileMeta.file_id ? fileMeta : stored ? JSON.parse(stored) : {};
    if (!file_id) {
      toast({ title: "Upload a file first", variant: "destructive" });
      return;
    }

    const queryParams = new URLSearchParams({ file_id });
    Object.entries(filters).forEach(([key, filter]) => {
      if (filter && filter.val?.trim() !== "") {
        queryParams.append(key, filter.op === "=" ? `==${filter.val}` : `${filter.op}${filter.val}`);
      }
    });

    const url = `http://127.0.0.1:8000/api/query?${queryParams}`;
    setApiUrl(url);

    try {
      const res = await fetch(url);
      const data = await res.json();

      if (!res.ok || data.error) throw new Error(data.error || "Query failed");
      if (data.row_count === 0 || !data.rows?.length) {
        setQueryResult([]);
        toast({ title: "No rows found" });
        return;
      }

      if (Array.isArray(data.rows)) {
        setQueryResult(data.rows);
        setNumericSummary(data.numeric_summary || {});
        setCategoricalSummary(data.categorical_summary || {});
        setRowCount(data.row_count || 0);
      } else if (Array.isArray(data)) {
        setQueryResult(data);
      } else {
        console.error("Unexpected response format:", data);
        setQueryResult([]);
        toast({ title: "Unexpected response", variant: "destructive" });
      }
    } catch (err) {
      console.error(err);
      toast({ title: "Query failed", variant: "destructive" });
    }
  };

  const handleDownload = () => {
    if (!queryResult || queryResult.length === 0) {
      toast({ title: "No data to export", variant: "destructive" });
      return;
    }

    try {
      const worksheet = XLSX.utils.json_to_sheet(queryResult);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Results");
      XLSX.writeFile(workbook, "query_results.xlsx");
      toast({ title: "✅ Excel file downloaded successfully!" });
    } catch (err) {
      console.error("Excel download error:", err);
      toast({
        title: "Export failed",
        description: "An error occurred while exporting to Excel",
        variant: "destructive",
      });
    }
  };

  const handleDownloadCSV = () => {
    if (!queryResult || queryResult.length === 0) {
      toast({ title: "No data to export", variant: "destructive" });
      return;
    }

    try {
      const csv = Papa.unparse(queryResult);
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = "query_results.csv";
      link.click();
      toast({ title: "✅ CSV file downloaded successfully!" });
    } catch (err) {
      console.error("CSV download error:", err);
      toast({
        title: "Export failed",
        description: "An error occurred while exporting to CSV",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-10">
      {/* Upload Section */}
      <Card className="shadow-md border border-gray-200 dark:border-gray-700">
        <CardHeader className="flex items-center justify-between">
          <CardTitle className="text-xl flex items-center gap-2">
            <Upload className="h-5 w-5 text-primary" /> Upload Dataset
          </CardTitle>
        </CardHeader>
        <CardContent className="flex items-center gap-4">
          <Input type="file" accept=".csv,.json" onChange={handleFileUpload} className="cursor-pointer" />
          {fileMeta.filename && (
            <span className="text-sm text-gray-600 dark:text-gray-300 italic">
              {fileMeta.filename}
            </span>
          )}
        </CardContent>
      </Card>

      {/* Query Builder */}
      {columns.length > 0 && (
        <Card className="shadow-md border border-gray-200 dark:border-gray-700">
          <CardHeader className="flex justify-between items-center">
            <CardTitle className="text-xl flex items-center gap-2">
              <Filter className="h-5 w-5 text-primary" /> Build Query
            </CardTitle>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setDebugVisible((d) => !d)}
            >
              {debugVisible ? "Hide Debug" : "Show Debug"}
            </Button>
          </CardHeader>

          <CardContent className="grid gap-4">
            {columns.map((col, i) => (
              <div key={i} className="grid gap-1.5">
                <label className="text-sm font-semibold text-gray-700 dark:text-gray-200 capitalize">
                  {col.name}
                </label>
                {isNumericColumn(col.dtype) ? (
                  <div className="flex gap-2">
                    <Select
                      value={filters[col.name]?.op || ">"}
                      onValueChange={(op) =>
                        setFilters((f) => ({ ...f, [col.name]: { ...f[col.name], op } }))
                      }
                    >
                      <SelectTrigger className="w-24">
                        <SelectValue placeholder="Op" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value=">">&gt;</SelectItem>
                        <SelectItem value="<">&lt;</SelectItem>
                        <SelectItem value="=">=</SelectItem>
                      </SelectContent>
                    </Select>

                    <Input
                      type="number"
                      placeholder="Value"
                      value={filters[col.name]?.val || ""}
                      onChange={(e) =>
                        setFilters((f) => ({ ...f, [col.name]: { ...f[col.name], val: e.target.value } }))
                      }
                      className="flex-1"
                    />
                  </div>
                ) : (
                  <Select
                    value={filters[col.name]?.val || ""}
                    onValueChange={(v) =>
                      setFilters((f) => ({ ...f, [col.name]: { op: "=", val: v } }))
                    }
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder={`Select ${col.name}`} />
                    </SelectTrigger>
                    <SelectContent>
                      {(col.unique_values || []).map((v: string) => (
                        <SelectItem key={v} value={v}>
                          {v}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
            ))}

            {/* Action buttons */}
            <div className="flex justify-between items-center mt-6">
              <Button size="lg" onClick={handleRunQuery}>
                Run Query
              </Button>
              {queryResult.length > 0 && (
                <div className="flex gap-3">
                  <Button onClick={handleDownload} variant="outline">
                    <Download className="mr-2 h-4 w-4" /> Excel
                  </Button>
                  <Button onClick={handleDownloadCSV} variant="secondary">
                    <Download className="mr-2 h-4 w-4" /> CSV
                  </Button>
                </div>
              )}
            </div>

            {/* API Preview */}
            {apiUrl && (
              <div className="mt-4 text-sm text-gray-600 dark:text-gray-400 bg-muted/40 p-3 rounded-lg border border-gray-200 dark:border-gray-700">
                <strong>API Preview:</strong> <span className="font-mono">{apiUrl}</span>
              </div>
            )}

            {debugVisible && (
              <pre className="bg-gray-100 dark:bg-gray-900 rounded-lg p-3 text-xs overflow-x-auto mt-4 border border-gray-300 dark:border-gray-700 text-gray-800 dark:text-gray-100">
                <strong>Debug Info:</strong>
                {"\n\n"}
                <strong>Filters:</strong> {JSON.stringify(filters, null, 2)}
                {"\n\n"}
                <strong>API URL:</strong> {apiUrl || "(not built yet)"}
              </pre>
            )}
          </CardContent>
        </Card>
      )}

      {/* Results Table */}
      {Array.isArray(queryResult) && queryResult.length > 0 && (
        <Card className="shadow-md border border-gray-200 dark:border-gray-700">
          <CardHeader className="flex justify-between items-center">
            <CardTitle className="flex items-center gap-2 text-lg">
              <BarChart3 className="h-5 w-5 text-primary" /> Query Results
            </CardTitle>
            <span className="text-sm text-gray-600 dark:text-gray-400">
              Showing {Math.min(queryResult.length, 50)} of {queryResult.length} rows
            </span>
          </CardHeader>
          <CardContent className="overflow-auto">
            <table className="min-w-full border border-gray-300 dark:border-gray-700 text-sm rounded-lg">
              <thead className="bg-gray-100 dark:bg-gray-800">
                <tr>
                  {Object.keys(queryResult[0] || {}).map((col) => (
                    <th key={col} className="border px-3 py-2 text-left font-semibold text-gray-900 dark:text-gray-100">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {queryResult.slice(0, 50).map((row, i) => (
                  <tr key={i} className="hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
                    {Object.keys(row).map((col) => (
                      <td key={col} className="border px-3 py-1 text-gray-800 dark:text-gray-100">
                        {String(row[col] ?? "")}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
      {/* 📊 Summary Panel */}
      {(Object.keys(numericSummary).length > 0 || Object.keys(categoricalSummary).length > 0) && (
        <Card className="shadow-md border border-gray-200 dark:border-gray-700 mt-8">
          <CardHeader>
            <CardTitle className="text-xl flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-primary" /> Summary Statistics
            </CardTitle>
            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
              Quick overview of numeric and categorical data from your filtered results.
            </p>
          </CardHeader>

          <CardContent className="space-y-6">
            {/* Row Count */}
            <div className="text-base font-medium text-gray-700 dark:text-gray-200">
              <strong>Row Count:</strong> {rowCount}
            </div>

            {/* Numeric Summary */}
            {Object.keys(numericSummary).length > 0 && (
              <div className="overflow-x-auto">
                <h4 className="text-md font-semibold mb-3 text-gray-800 dark:text-gray-100">
                  Numeric Columns
                </h4>
                <table className="min-w-full border border-gray-300 dark:border-gray-700 text-sm rounded-lg">
                  <thead className="bg-gray-100 dark:bg-gray-800">
                    <tr>
                      <th className="border px-3 py-2 text-left font-semibold text-gray-900 dark:text-gray-100">
                        Column
                      </th>
                      <th className="border px-3 py-2 text-left font-semibold text-gray-900 dark:text-gray-100">
                        Mean
                      </th>
                      <th className="border px-3 py-2 text-left font-semibold text-gray-900 dark:text-gray-100">
                        Median
                      </th>
                      <th className="border px-3 py-2 text-left font-semibold text-gray-900 dark:text-gray-100">
                        Min
                      </th>
                      <th className="border px-3 py-2 text-left font-semibold text-gray-900 dark:text-gray-100">
                        Max
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(numericSummary).map(([col, stats]: [string, any]) => (
                      <tr
                        key={col}
                        className="hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                      >
                        <td className="border px-3 py-1 text-gray-800 dark:text-gray-100">{col}</td>
                        <td className="border px-3 py-1 text-gray-800 dark:text-gray-100">
                          {stats.mean?.toFixed(2)}
                        </td>
                        <td className="border px-3 py-1 text-gray-800 dark:text-gray-100">
                          {stats.median?.toFixed(2)}
                        </td>
                        <td className="border px-3 py-1 text-gray-800 dark:text-gray-100">
                          {stats.min}
                        </td>
                        <td className="border px-3 py-1 text-gray-800 dark:text-gray-100">
                          {stats.max}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Categorical Summary */}
            {Object.keys(categoricalSummary).length > 0 && (
              <div className="mt-6">
                <h4 className="text-md font-semibold mb-3 text-gray-800 dark:text-gray-100">
                  Categorical Columns
                </h4>
                <div className="grid sm:grid-cols-2 gap-4">
                  {Object.entries(categoricalSummary).map(([col, info]: [string, any]) => (
                    <div
                      key={col}
                      className="rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 p-4 hover:shadow-md transition-all"
                    >
                      <p className="font-medium text-gray-900 dark:text-gray-100 mb-1">
                        {col} <span className="text-gray-500">({info.unique_count} unique)</span>
                      </p>
                      <p className="text-xs text-gray-700 dark:text-gray-300">
                        Top values:{" "}
                        {Object.entries(info.top_values)
                          .map(([k, v]) => `${k} (${v})`)
                          .join(", ")}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

    </div>
  );
}
