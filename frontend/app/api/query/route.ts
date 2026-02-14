export const dynamic = "force-dynamic"

function hashCode(input: string) {
  let h = 0
  for (let i = 0; i < input.length; i++) {
    h = (h << 5) - h + input.charCodeAt(i)
    h |= 0
  }
  return Math.abs(h)
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const state = searchParams.get("state") || "any"
  const gender = searchParams.get("gender") || "any"
  const age = searchParams.get("age") || "any"

  const seed = hashCode(`${state}|${gender}|${age}`)
  const countBase = 100_000
  const incomeBase = 15_000
  const count = Math.floor(countBase + (seed % 80_000))
  const avg_income = Math.floor(incomeBase + (seed % 20_000))

  return Response.json({
    filters: { state, gender, age },
    count,
    avg_income,
  })
}
