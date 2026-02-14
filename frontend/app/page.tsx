import { AppShell } from "@/components/app-shell"
import { StatsCard } from "@/components/stats-card"
import { QuickActions } from "@/components/quick-actions"
import { RecentActivityTable } from "@/components/recent-activity-table"

export default function Page() {
  return (
    <AppShell>
      <div className="space-y-6">
        <header className="space-y-1">
          <h1 className="text-2xl font-semibold text-balance">Welcome to InsightHub</h1>
          <p className="text-muted-foreground text-pretty">Ingest data, run automated analysis, and export reports.</p>
        </header>

        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <StatsCard title="Datasets Uploaded" value="12" hint="+2 this week" />
          <StatsCard title="Analyses Run" value="34" hint="Last 30 days" />
          <StatsCard title="Reports Generated" value="9" hint="All time" />
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Quick actions</h2>
          <QuickActions />
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Recent Activity</h2>
          <RecentActivityTable />
        </section>
      </div>
    </AppShell>
  )
}
