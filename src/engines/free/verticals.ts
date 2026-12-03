// 0.40.0 · Phase 3b：HTTP 垂直槽档（wiki / dev）。
// 依据 spec §4/§6 与 findings §5.1/§5.2 的实测字段表；每格证据等级见 tags.ts evidence。
//   · wikipedia     —— wiki 槽，E1：同代理下 API 200（必须带自定义 UA，否则 429），复用 platform.ts searchWikipedia。
//   · stackoverflow —— dev 槽，E1：api.stackexchange.com 直连 200，复用 platform.ts searchStackOverflow，与 platform_search 同 URL 去重。
//   · csdn          —— dev 槽，E1：so.csdn.net/api/v3/search JSON 直连 200（页面 HTML 是 SPA 壳不可抽）；并发 ≤2，502/444 归 transient。
//   · so_51cto      —— dev 槽，E3 blocked：`_0x` 混淆 + `EO_Bot_Ssid` 反爬壳，仅登记不发请求（spec §6 门禁：无 E1 禁写选择器）。
import { uniqueSources, fetchRawWithRetry, resolveEgress } from "../common";
import { guardRelevance } from "../../util/relevance";
import { decodeEntities } from "../../util/text";
import { searchWikipedia, searchStackOverflow } from "./platform";

const CSDN_SEARCH_URL = "https://so.csdn.net/api/v3/search";
// 入库前剥掉的追踪参数 key（findings §5.1：ops_request_misc / utm_* / request_id / spm）。
const CSDN_TRACK_KEY_RE = /^(ops_request_misc|utm_[a-z0-9_]+|request_id|spm)$/i;

/** 剥 CSDN 链接里的追踪参数（含值），保留业务参数与 hash，语法正确。 */
export function cleanCsdnUrl(url: string): string {
  const s = String(url ?? "");
  const qi = s.indexOf("?");
  if (qi < 0) return s;
  const base = s.slice(0, qi);
  const hi = s.indexOf("#", qi);
  const queryStr = hi >= 0 ? s.slice(qi + 1, hi) : s.slice(qi + 1);
  const hash = hi >= 0 ? s.slice(hi) : "";
  const kept = queryStr.split("&").filter((pair) => pair && !CSDN_TRACK_KEY_RE.test(pair.split("=")[0]));
  return base + (kept.length ? "?" + kept.join("&") : "") + hash;
}

/** CSDN 字段里的 `<em>` 高亮标签是无损内联标记，剥离时不应注入空格（区别于块级 stripTags）。 */
function inlineText(raw: string): string {
  return decodeEntities(String(raw ?? "").replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim();
}

/** CSDN v3 JSON → sources[]：取 result_vos 里带 url+title 的条目（findings §5.1 字段表）。 */
export function extractCsdn(data: any): any[] {
  const list: any[] = Array.isArray(data?.result_vos) ? data.result_vos : [];
  const sources: any[] = [];
  const seen = new Set<string>();
  for (const it of list) {
    const rawUrl = it?.url || it?.app_url || "";
    if (!/^https?:\/\//i.test(rawUrl)) continue;
    const url = cleanCsdnUrl(decodeEntities(rawUrl));
    if (!url || seen.has(url)) continue;
    const title = inlineText(it?.title);
    if (!title) continue;
    seen.add(url);
    const snippet = inlineText(it?.digest || it?.description || "");
    const author = inlineText(it?.nickname || it?.author_v2?.name || it?.author || "");
    const dateStr = String(it?.create_time_str || it?.created_at || "");
    const dm = dateStr.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
    const publishedAt = dm ? `${dm[1]}-${dm[2].padStart(2, "0")}-${dm[3].padStart(2, "0")}` : undefined;
    sources.push({ url, title, ...(snippet ? { snippet: snippet.slice(0, 200) } : {}), ...(author ? { publisher: author } : {}), ...(publishedAt ? { publishedAt } : {}) });
  }
  return sources;
}

// dev 槽 minRows 基线 = 5（G9）。CSDN 走 fetchRawWithRetry（JSON，不跑 DDG/domestic 启发式，
// 避免 §5.10 记录的常驻 waf_captcha 埋点假阳性）；502/444/0 字节由 fetchRawWithRetry 归 transient 重试。
export async function searchCsdn(query, maxResults, options, signal?) {
  const params = new URLSearchParams({ q: query, t: "all", p: "1" });
  const egress = resolveEgress(options, "csdn");
  // fetchRawWithRetry 直接返回响应体字符串；502/444（0 字节）→ fetchRaw 抛错被重试，
  // 最终 444 归 unknown（非 bot-wall，不吃 60s 冷却），502 归 transient。
  const body = await fetchRawWithRetry(`${CSDN_SEARCH_URL}?${params}`, signal, "zh-CN,zh;q=0.9", egress);
  let data: any = null;
  try {
    data = JSON.parse(body);
  } catch {
    throw new Error("csdn returned non-JSON body (invalid-response)");
  }
  const sources = uniqueSources(extractCsdn(data), maxResults ?? 10);
  if (sources.length < 5) throw new Error(`csdn returned ${sources.length} rows (below minRows 5)`);
  return guardRelevance(query, { sources, truncated: false });
}

// so_51cto：E3 blocked —— 仅登记，绝不发请求（spec §6：无 E1 证据只许 blocked 文案，禁写选择器）。
export async function searchSo51Cto(_query, _maxResults, _options, _signal?) {
  throw new Error(
    "so_51cto is blocked: so.51cto.com serves an anti-bot shell (_0x obfuscation + EO_Bot_Ssid cookie gate). Registered as a named slot only; no HTTP request is made.",
  );
}

// wiki 槽垂直档：复用 platform.ts searchWikipedia（已带自定义 UA + httpsViaProxy 出口）。minRows 3。
export async function searchWikipediaVertical(query, maxResults, options, signal?, lang?) {
  const r: any = await searchWikipedia(query, maxResults ?? 5, signal, lang ?? options?.language, options);
  const sources = uniqueSources(r?.sources ?? [], maxResults ?? 5);
  if (sources.length < 3) throw new Error(`wikipedia returned ${sources.length} rows (below minRows 3)`);
  return guardRelevance(query, { sources, truncated: false });
}

// dev 槽垂直档：复用 platform.ts searchStackOverflow（api.stackexchange.com，配额在 body）。minRows 5。
export async function searchStackOverflowVertical(query, maxResults, options, signal?) {
  const r: any = await searchStackOverflow(query, maxResults ?? 5, signal, options);
  // 与 platform_search(stackoverflow) 同 URL 去重：uniqueSources 已按 url 折叠
  const sources = uniqueSources(r?.sources ?? [], maxResults ?? 5);
  if (sources.length < 5) throw new Error(`stackoverflow returned ${sources.length} rows (below minRows 5)`);
  return guardRelevance(query, { sources, truncated: false });
}
