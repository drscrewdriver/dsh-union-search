// Serper（0.27.0）：Google SERP 代理 API，freemium。
// 鉴权头是 X-API-KEY（不是 Bearer）——free-search 侧明确标注过这个坑。
import { uniqueSources, SERPER_URL } from "../common";

// Google tbs 时间桶四档
const TBS: Record<string, string> = { day: "qdr:d", week: "qdr:w", month: "qdr:m", year: "qdr:y" };

export async function searchSerper(query, maxResults, apiKey, options, signal?) {
  if (!apiKey) throw new Error("Serper requires SERPER_API_KEY (get one at https://serper.dev)");
  const body: any = { q: query, num: Math.min(Math.max(maxResults ?? 10, 1), 20) };
  const tbs = TBS[options?.timeRange];
  if (tbs) body.tbs = tbs;
  const response = await fetch(SERPER_URL, {
    method: "POST",
    redirect: "error",
    headers: {
      "X-API-KEY": apiKey,
      "content-type": "application/json",
      accept: "application/json",
      "user-agent": "deepseek-harness/union-search",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.any([...(signal !== undefined ? [signal] : []), AbortSignal.timeout(15000)]),
  });
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new Error("Serper API key is invalid (HTTP " + response.status + ") - update it in Settings > Plugins > Union Search");
    }
    const detail = await response.text().catch(() => "");
    throw new Error("Serper API error (HTTP " + response.status + "): " + detail.slice(0, 200));
  }
  const data = await response.json();
  const rows = Array.isArray(data?.organic) ? data.organic : [];
  const sources = rows
    .filter((row) => row?.link)
    .map((row) => ({
      url: String(row.link),
      ...(row.title ? { title: String(row.title) } : {}),
      ...(row.snippet ? { snippet: String(row.snippet) } : {}),
      ...(row.date ? { publishedAt: String(row.date) } : {}),
    }));
  return { sources: uniqueSources(sources, maxResults ?? 10), truncated: false };
}
