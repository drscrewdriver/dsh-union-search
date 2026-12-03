// Tapline（0.33.0）：Brave 结果的付费代理，显式专用。
// 时间过滤两种形态（`freshness` 与 `date_from/date_to`）**二选一不混用**：这里只用 freshness。
import { uniqueSources, TAPLINE_URL } from "../common";

const FRESHNESS: Record<string, string> = { day: "past_day", week: "past_week", month: "past_month", year: "past_year" };

export async function searchTapline(query, maxResults, apiKey, options, signal?) {
  if (!apiKey) throw new Error("Tapline requires TAPLINE_API_KEY (get one at https://tapline.sh)");
  const params = new URLSearchParams({
    q: query,
    count: String(Math.min(Math.max(maxResults ?? 10, 1), 20)),
  });
  const freshness = FRESHNESS[options?.timeRange];
  if (freshness) params.set("freshness", freshness);
  const response = await fetch(TAPLINE_URL + "?" + params, {
    method: "GET",
    redirect: "error",
    headers: {
      "x-api-key": apiKey,
      accept: "application/json",
      "user-agent": "deepseek-harness/union-search",
    },
    signal: AbortSignal.any([...(signal !== undefined ? [signal] : []), AbortSignal.timeout(15000)]),
  });
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new Error("Tapline API key is invalid (HTTP " + response.status + ") - update it in Settings > Plugins > Union Search");
    }
    const detail = await response.text().catch(() => "");
    throw new Error("Tapline API error (HTTP " + response.status + "): " + detail.slice(0, 200));
  }
  const data = await response.json();
  const rows = Array.isArray(data?.results) ? data.results : Array.isArray(data?.web?.results) ? data.web.results : [];
  const sources = rows
    .filter((row) => row && (row.url || row.link))
    .map((row) => ({
      url: String(row.url ?? row.link),
      ...(row.title ? { title: String(row.title) } : {}),
      ...(row.description || row.snippet ? { snippet: String(row.description ?? row.snippet) } : {}),
    }));
  return { sources: uniqueSources(sources, maxResults ?? 10), truncated: false };
}
