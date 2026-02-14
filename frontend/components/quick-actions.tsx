import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Upload, BarChart3, FileText } from "lucide-react"

export function QuickActions() {
  return (
    <div className="flex flex-wrap gap-3">
      <Button asChild>
        <Link href="/ingest" aria-label="Upload Data">
          <Upload className="size-4 mr-2" />
          Upload Data
        </Link>
      </Button>
      <Button variant="secondary" asChild>
        <Link href="/analyze" aria-label="Run Analysis">
          <BarChart3 className="size-4 mr-2" />
          Run Analysis
        </Link>
      </Button>
      <Button variant="outline" asChild>
        <Link href="/reports" aria-label="View Reports">
          <FileText className="size-4 mr-2" />
          View Reports
        </Link>
      </Button>
    </div>
  )
}
