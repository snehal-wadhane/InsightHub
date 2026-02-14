export async function fetcher(input: string | URL | Request, init?: RequestInit) {
  const res = await fetch(input, init)
  if (!res.ok) throw new Error("Request failed")
  return res.json()
}
