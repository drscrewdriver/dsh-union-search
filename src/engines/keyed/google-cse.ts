// Google Custom Search JSON API（0.29.0）：$5/1000 次，100 次/日免费额度。
// 两个凭据：key + cx（搜索引擎 ID）；缺任一个都要报明确错，不做静默单参请求。
import { uniqueSources, GOOGLE_CSE_URL } from "../common";

// dateRestrict 形如 d1/w1/m1/y1（数值按「1 个单位」处理，交给 Google 自己折算）
const DATE_RESTRICT: Record<string, string> = { day: "d1", week: "w1", month: "m1", year: "y1" };

export async function searchGoogleCse(query, maxResults, apiKey, options, signal?) {
  const cx = options?.googleCseId;
  if (!apiKey) throw new Error("Google CSE requires GOOGLE_CSE_API_KEY (get one at https://console.cloud.google.com/apis/credentials)");
  if (!cx) throw new Error("Google CSE requires googleCseId (the Custom Search Engine cx) - set it in Settings > Plugins > Union Search");
  const params = new URLSearchParams({
    key: apiKey,
    cx: String(cx),
    q: query,
    num: String(Math.min(Math.max(maxResults ?? 10, 1), 10)),
  });
  const restrict = DATE_RESTRICT[options?.timeRange];
  if (restrict) params.set("dateRestrict", restrict);
  const response = await fetch(GOOGLE_CSE_URL + "?" + params, {
    method: "GET",
    redirect: "error",
    headers: { accept: "application/json", "user-agent": "deepseek-harness/union-search" },
    signal: AbortSignal.any([...(signal !== undefined ? [signal] : []), AbortSignal.timeout(15000)]),
  });
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new Error("Google CSE API key is invalid (HTTP " + response.status + ") - update it in Settings > Plugins > Union Search");
    }
    const detail = await response.text().catch(() => "");
    throw new Error("Google CSE API error (HTTP " + response.status + "): " + detail.slice(0, 200));
  }
  const data = await response.json();
  const rows = Array.isArray(data?.items) ? data.items : [];
  const sources = rows
    .filter((row) => row?.link)
    .map((row) => ({
      url: String(row.link),
      ...(row.title ? { title: String(row.title) } : {}),
      ...(row.snippet ? { snippet: String(row.snippet) } : {}),
    }));
  return { sources: uniqueSources(sources, maxResults ?? 10), truncated: false };
}
