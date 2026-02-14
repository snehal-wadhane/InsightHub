// Returns a tiny placeholder "pdf" as application/octet-stream for demo
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const id = searchParams.get("id") ?? "report"
  const content = `InsightHub Report (${id})\nThis is a placeholder file.`
  return new Response(content, {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `attachment; filename="${id}.txt"`,
    },
  })
}
