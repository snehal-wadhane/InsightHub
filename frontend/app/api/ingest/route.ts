export async function POST(req: Request) {
  // Placeholder: accept file + metadata, return success
  // In real app, forward to FastAPI /ingest
  await req.formData()
  return Response.json({ ok: true, message: "Ingest accepted" })
}
