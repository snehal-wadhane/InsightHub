export const dynamic = "force-static"

export async function GET() {
  const data = [
    { name: "customers.csv", date: "2025-10-01", status: "Processed" },
    { name: "events.json", date: "2025-10-06", status: "Queued" },
    { name: "logs.zip", date: "2025-10-10", status: "Uploaded" },
  ]
  return Response.json(data)
}
