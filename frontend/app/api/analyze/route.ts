export const dynamic = "force-dynamic"

export async function GET() {
  // Placeholder analysis result
  const stats = { mean: 42.1, median: 40.0, outliers: 3 }
  const series = Array.from({ length: 12 }).map((_, i) => ({
    name: `M${i + 1}`,
    value: Math.round(30 + Math.sin(i / 2) * 10 + i),
  }))
  return Response.json({ stats, series })
}
