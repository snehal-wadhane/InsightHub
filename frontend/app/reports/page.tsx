import { AppShell } from "@/components/app-shell"
import { ReportList } from "@/components/report-list"

export default function ReportsPage() {
  return (
    <AppShell>
      <div className="space-y-6">
        <header className="space-y-1">
          <h1 className="text-2xl font-semibold">Pre-preprocessed Data Files</h1>
          <p className="text-muted-foreground">View, download, refresh, or delete generated reports.</p>
        </header>
        <ReportList />
      </div>
    </AppShell>
  )
}
