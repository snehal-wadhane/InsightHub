export async function GET() {
  const reports = [
    { id: "r1", name: "Customers — Summary.pdf", date: "2025-10-01" },
    { id: "r2", name: "Events — Q3.pdf", date: "2025-10-06" },
  ]
  return Response.json(reports)
}

export async function DELETE(req: Request) {
  // Placeholder: accept id, noop
  const { searchParams } = new URL(req.url)
  const _id = searchParams.get("id")
  return Response.json({ ok: true })
}
