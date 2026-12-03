// TinyFish（0.34.0）：付费，GET + X-API-Key，时间参数是 after_date（YYYY-MM-DD）。
import { uniqueSources, TINYFISH_URL } from "../common";

const RANGE_MS: Record<string, number> = { day: 86400000, week: 7 * 86400000, month: 30 * 86400000, year: 365 * 86400000 };

/** timeRange -> after_date（YYYY-MM-DD）；无 timeRange 时不发该字段（导出供离线单测）。 */
export function tinyfishAfterDate(timeRange: string, now = Date.now()): string | null {
  const span = RANGE_MS[timeRange];
  if (!span) return null;
  return new Date(now - span).toISOString().slice(0, 10);
}

export async function searchTinyfish(query, maxResults, apiKey, options, signal?) {
  if (!apiKey) throw new Error("TinyFish requires TINYFISH_API_KEY (get one at https://tinyfish.ai)");
  const params = new URLSearchParams({
    query,
    limit: String(Math.min(Math.max(maxResults ?? 10, 1), 20)),
  });
  const after = tinyfishAfterDate(options?.timeRange);
  if (after) params.set("after_date", after);
  const response = await fetch(TINYFISH_URL + "?" + params, {
    method: "GET",
    redirect: "error",
    headers: {
      "X-API-Key": apiKey,
      accept: "application/json",
      "user-agent": "deepseek-harness/union-search",
    },
    signal: AbortSignal.any([...(signal !== undefined ? [signal] : []), AbortSignal.timeout(15000)]),
  });
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new Error("TinyFish API key is invalid (HTTP " + response.status + ") - update it in Settings > Plugins > Union Search");
    }
    const detail = await response.text().catch(() => "");
    throw new Error("TinyFish API error (HTTP " + response.status + "): " + detail.slice(0, 200));
  }
  const data = await response.json();
  const rows = Array.isArray(data?.results) ? data.results : Array.isArray(data?.data) ? data.data : [];
  const sources = rows
    .filter((row) => row && (row.url || row.link))
    .map((row) => ({
      url: String(row.url ?? row.link),
      ...(row.title ? { title: String(row.title) } : {}),
      ...(row.snippet || row.description || row.content ? { snippet: String(row.snippet ?? row.description ?? row.content) } : {}),
    }));
  return { sources: uniqueSources(sources, maxResults ?? 10), truncated: false };
}
