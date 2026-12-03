// Yandex Search API v2（0.30.0）：付费，显式专用（不进 auto 链）。
// 鉴权头是 `Authorization: Api-Key <key>`（不是 Bearer），另需 folderId。
// v2 返回 rawData（base64 编码的 XML），这里解出来再抽 <url>/<title>/<passage>。
import { uniqueSources, YANDEX_API_URL } from "../common";

// period 四档（Yandex v2 的 period 枚举）
const PERIOD: Record<string, string> = { day: "PERIOD_1D", week: "PERIOD_1W", month: "PERIOD_1M", year: "PERIOD_1Y" };

function decodeXml(raw: any): string {
  if (typeof raw !== "string" || !raw) return "";
  try {
    return Buffer.from(raw, "base64").toString("utf8");
  } catch {
    return "";
  }
}

/** 从 Yandex v2 XML 里抽结果（导出供离线 fixture 单测）。 */
export function extractYandexXml(xml: string, limit: number) {
  const sources: any[] = [];
  const blocks = String(xml).split(/<doc\b/).slice(1);
  for (const block of blocks) {
    const url = block.match(/<url>([\s\S]*?)<\/url>/);
    if (!url) continue;
    const title = block.match(/<title>([\s\S]*?)<\/title>/);
    const passage = block.match(/<passage>([\s\S]*?)<\/passage>/);
    const modtime = block.match(/<modtime>([\s\S]*?)<\/modtime>/);
    sources.push({
      url: url[1].trim(),
      ...(title ? { title: title[1].trim() } : {}),
      ...(passage ? { snippet: passage[1].replace(/<\/?(hlword|b)>/g, "").trim() } : {}),
      ...(modtime ? { publishedAt: modtime[1].trim() } : {}),
    });
    if (sources.length >= limit) break;
  }
  return sources;
}

export async function searchYandexApi(query, maxResults, apiKey, options, signal?) {
  if (!apiKey) throw new Error("Yandex API requires YANDEX_API_KEY (get one at https://cloud.yandex.com)");
  const folderId = options?.yandexFolderId;
  if (!folderId) throw new Error("Yandex API requires yandexFolderId - set it in Settings > Plugins > Union Search");
  const body: any = {
    query: { searchType: options?.yandexSearchType || "SEARCH_TYPE_RU", queryText: query },
    folderId: String(folderId),
    responseFormat: "FORMAT_XML",
  };
  const period = PERIOD[options?.timeRange];
  if (period) body.period = period;
  const response = await fetch(YANDEX_API_URL, {
    method: "POST",
    redirect: "error",
    headers: {
      authorization: "Api-Key " + apiKey,
      "content-type": "application/json",
      accept: "application/json",
      "user-agent": "deepseek-harness/union-search",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.any([...(signal !== undefined ? [signal] : []), AbortSignal.timeout(15000)]),
  });
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new Error("Yandex API key is invalid (HTTP " + response.status + ") - update it in Settings > Plugins > Union Search");
    }
    const detail = await response.text().catch(() => "");
    throw new Error("Yandex API error (HTTP " + response.status + "): " + detail.slice(0, 200));
  }
  const data = await response.json();
  const limit = maxResults ?? 10;
  let sources = Array.isArray(data?.results) ? data.results : [];
  if (!sources.length && data?.rawData) sources = extractYandexXml(decodeXml(data.rawData), limit);
  const normalized = sources
    .filter((row) => row && (row.url || row.link))
    .map((row) => ({
      url: String(row.url ?? row.link),
      ...(row.title ? { title: String(row.title) } : {}),
      ...(row.snippet || row.passage ? { snippet: String(row.snippet ?? row.passage) } : {}),
    }));
  return { sources: uniqueSources(normalized, limit), truncated: false };
}
