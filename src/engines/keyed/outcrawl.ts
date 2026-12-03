// Outcrawl（0.28.0）：付费 API，POST + Bearer，无时间过滤参数。
import { uniqueSources, OUTCRAWL_URL } from "../common";

export async function searchOutcrawl(query, maxResults, apiKey, options, signal?) {
  if (!apiKey) throw new Error("Outcrawl requires OUTCRAWL_API_KEY (get one at https://outcrawl.ai)");
  const body: any = { query, max_results: Math.min(Math.max(maxResults ?? 10, 1), 20) };
  const response = await fetch(OUTCRAWL_URL, {
    method: "POST",
    redirect: "error",
    headers: {
      authorization: "Bearer " + apiKey,
      "content-type": "application/json",
      accept: "application/json",
      "user-agent": "deepseek-harness/union-search",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.any([...(signal !== undefined ? [signal] : []), AbortSignal.timeout(15000)]),
  });
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new Error("Outcrawl API key is invalid (HTTP " + response.status + ") - update it in Settings > Plugins > Union Search");
    }
    const detail = await response.text().catch(() => "");
    throw new Error("Outcrawl API error (HTTP " + response.status + "): " + detail.slice(0, 200));
  }
  const data = await response.json();
  const rows = Array.isArray(data?.results) ? data.results : Array.isArray(data?.data) ? data.data : [];
  const sources = rows
    .filter((row) => row && (row.url || row.link))
    .map((row) => ({
      url: String(row.url ?? row.link),
      ...(row.title ? { title: String(row.title) } : {}),
      ...(row.snippet || row.content || row.description ? { snippet: String(row.snippet ?? row.content ?? row.description) } : {}),
    }));
  return { sources: uniqueSources(sources, maxResults ?? 10), truncated: false };
}
