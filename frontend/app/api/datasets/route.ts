export const dynamic = "force-static"

export async function GET() {
  const datasets = [
    { id: "1", name: "customers.csv", uploadedAt: "2025-10-01", status: "Processed" },
    { id: "2", name: "events.json", uploadedAt: "2025-10-06", status: "Queued" },
    { id: "3", name: "logs.zip", uploadedAt: "2025-10-10", status: "Uploaded" },
  ]
  return Response.json(datasets)
}
