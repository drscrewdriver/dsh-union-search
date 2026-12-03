// Brave Search API（0.26.0）：官方付费 API，freemium（$5/1000 次）。
// 与浏览器档 brave_browser 不同 id：REQUIRES_BROWSER_ENGINES 里的 "brave" 是 HTTP 拒发表成员，
// 同名会在 HTTP 路径被拒发（unsupported-http），故取 brave_api。
import { uniqueSources, BRAVE_API_URL } from "../common";

// freshness 四档：pd/pw/pm/py（Brave 官方枚举）
const FRESHNESS: Record<string, string> = { day: "pd", week: "pw", month: "pm", year: "py" };

export async function searchBraveApi(query, maxResults, apiKey, options, signal?) {
  if (!apiKey) throw new Error("Brave Search API requires BRAVE_API_KEY (get one at https://api.search.brave.com)");
  const params = new URLSearchParams({
    q: query,
    count: String(Math.min(Math.max(maxResults ?? 10, 1), 20)),
    text_decorations: "false",
  });
  const freshness = FRESHNESS[options?.timeRange];
  if (freshness) params.set("freshness", freshness);
  const response = await fetch(BRAVE_API_URL + "?" + params, {
    method: "GET",
    redirect: "error",
    headers: {
      "x-subscription-token": apiKey,
      accept: "application/json",
      "user-agent": "deepseek-harness/union-search",
    },
    signal: AbortSignal.any([...(signal !== undefined ? [signal] : []), AbortSignal.timeout(15000)]),
  });
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new Error("Brave Search API key is invalid (HTTP " + response.status + ") - update it in Settings > Plugins > Union Search");
    }
    const detail = await response.text().catch(() => "");
    throw new Error("Brave Search API error (HTTP " + response.status + "): " + detail.slice(0, 200));
  }
  const data = await response.json();
  const rows = data?.web?.results ?? [];
  const sources = rows
    .filter((row) => row?.url)
    .map((row) => ({
      url: String(row.url),
      ...(row.title ? { title: String(row.title) } : {}),
      ...(row.description ? { snippet: String(row.description) } : {}),
      ...(row.age ? { publishedAt: String(row.age) } : {}),
    }));
  return { sources: uniqueSources(sources, maxResults ?? 10), truncated: false };
}
