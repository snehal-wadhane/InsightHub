import { AppShell } from "@/components/app-shell"
import QueryLayerTab from "@/components/query-layer-tab"


export default function QueryPage() {
  return (
    <AppShell>
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold text-pretty">Query & API Layer</h1>
        <p className="text-muted-foreground">No SQL needed — build filters to query aggregated data easily.</p>
      </div>
      <div className="mt-6">
        <QueryLayerTab />
      </div>
    </AppShell>
  )
}
