// 腾讯元宝 WSA 搜索（0.31.0）：付费，显式专用，network=cn（入 NEVER_PROXY 硬闸）。
// POST + Bearer；时间参数是 start/end 时间窗（不是枚举档）。
import { uniqueSources, YUANBAO_URL } from "../common";

const RANGE_MS: Record<string, number> = { day: 86400000, week: 7 * 86400000, month: 30 * 86400000, year: 365 * 86400000 };

export async function searchYuanbao(query, maxResults, apiKey, options, signal?) {
  if (!apiKey) throw new Error("Yuanbao requires YUANBAO_API_KEY (Tencent WSA console)");
  const body: any = { query, cnt: Math.min(Math.max(maxResults ?? 10, 1), 20) };
  const span = RANGE_MS[options?.timeRange];
  if (span) {
    const end = Date.now();
    body.startTime = new Date(end - span).toISOString();
    body.endTime = new Date(end).toISOString();
  }
  const response = await fetch(YUANBAO_URL, {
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
      throw new Error("Yuanbao API key is invalid (HTTP " + response.status + ") - update it in Settings > Plugins > Union Search");
    }
    const detail = await response.text().catch(() => "");
    throw new Error("Yuanbao API error (HTTP " + response.status + "): " + detail.slice(0, 200));
  }
  const data = await response.json();
  const rows = Array.isArray(data?.documents) ? data.documents
    : Array.isArray(data?.results) ? data.results
    : Array.isArray(data?.data?.documents) ? data.data.documents
    : [];
  const sources = rows
    .filter((row) => row && (row.url || row.link))
    .map((row) => ({
      url: String(row.url ?? row.link),
      ...(row.title ? { title: String(row.title) } : {}),
      ...(row.content || row.snippet || row.summary ? { snippet: String(row.content ?? row.snippet ?? row.summary) } : {}),
      ...(row.publishTime || row.date ? { publishedAt: String(row.publishTime ?? row.date) } : {}),
    }));
  return { sources: uniqueSources(sources, maxResults ?? 10), truncated: false };
}
