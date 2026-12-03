// 0.40.0 · 外源对齐：free-search-mcp（sweetcornna）engines-serp 里我们缺的 8 个免 key 通道。
// 每个函数的抽取规则按外源 Rust 实现逐条移植（注释里标对端文件），不是凭猜测。
//
// 真机验证状态（2026-12-05，本机直连，无代理）：
//   · naver / seznam / bilibili / mwmbl —— ✅ 已实测（选择器/JSON 结构按实测抓回来的页面校准）
//   · yahoo / yahoojp / daum / googlenews —— ⚠️ 本机直连不可达（DNS/TLS 层 000），
//     仅按外源实现移植，**未真机验证**；对端支持 network=global，配好代理后再判死。
//     这些档的 tags captcha 记 "low"、evidence 里写明未验证，避免被当成已实测档。
import {
  YAHOO_URL,
  YAHOOJP_URL,
  SEZNAM_URL,
  NAVER_URL,
  DAUM_URL,
  BILIBILI_URL,
  GOOGLENEWS_URL,
  MWMBL_URL,
  uniqueSources,
  fetchHtmlWithRetry,
  fetchRawWithRetry,
  resolveEgress,
} from "../common";
import { stripTags, decodeEntities } from "../../util/text";
import { guardRelevance } from "../../util/relevance";
import { approximateTimeRange } from "../../util/time";

// ---- 共用小工具（外源用 dom_query 的地方，这里用「标记切块 + 正则」保持同口径） ----

/** 按开标签标记把整页切成「从该标记到下一个标记」的块（对嵌套稳健，不依赖闭合标签）。 */
function markerBlocks(html: string, marker: RegExp): string[] {
  const flags = marker.flags.includes("g") ? marker.flags : marker.flags + "g";
  const re = new RegExp(marker.source, flags);
  const starts: number[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    starts.push(m.index);
    if (m.index === re.lastIndex) re.lastIndex += 1;
  }
  return starts.map((s, i) => html.slice(s, i + 1 < starts.length ? starts[i + 1] : html.length));
}

/** 标签内纯文本：去标签 + 解实体 + 折叠空白（对应外源 inline_text / plain_html_fragment）。 */
function plainText(fragment: string | undefined | null): string {
  return decodeEntities(stripTags(String(fragment ?? ""))).replace(/\s+/g, " ").trim();
}

/** 块内第一个非内部域名的 http(s) 链接。 */
function firstExternalHref(block: string, internal: RegExp): string | null {
  for (const m of block.matchAll(/<a\b[^>]*href="(https?:\/\/[^"]+)"/g)) {
    const href = decodeEntities(m[1]);
    let host = "";
    try {
      host = new URL(href).hostname.toLowerCase();
    } catch {
      continue;
    }
    if (internal.test(host)) continue;
    return href;
  }
  return null;
}

/** 摘要里的日期提示（YYYY-MM-DD / YYYY.MM.DD / YYYY年M月D日），对应外源 extract_date_hint_now 的简化版。 */
function dateHint(text: string): string | undefined {
  const iso = text.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/);
  if (iso) {
    const [, y, mo, d] = iso;
    return `${y}-${String(Number(mo)).padStart(2, "0")}-${String(Number(d)).padStart(2, "0")}`;
  }
  const dot = text.match(/\b(\d{4})\.(\d{1,2})\.(\d{1,2})\./);
  if (dot) {
    const [, y, mo, d] = dot;
    return `${y}-${String(Number(mo)).padStart(2, "0")}-${String(Number(d)).padStart(2, "0")}`;
  }
  const cjk = text.match(/(\d{4})年(\d{1,2})月(\d{1,2})日/);
  if (cjk) {
    const [, y, mo, d] = cjk;
    return `${y}-${String(Number(mo)).padStart(2, "0")}-${String(Number(d)).padStart(2, "0")}`;
  }
  return undefined;
}

/** unix 秒 → UTC YYYY-MM-DD（对应外源 unix_seconds_to_iso_date）。 */
export function unixSecondsToIsoDate(value: unknown): string | undefined {
  const n = typeof value === "number" ? value : Number(String(value ?? "").trim());
  if (!Number.isFinite(n) || n <= 0) return undefined;
  const d = new Date(n * 1000);
  if (Number.isNaN(d.getTime())) return undefined;
  return d.toISOString().slice(0, 10);
}

// ---------------------------------------------------------------------------
// 1. Yahoo（engines-serp/src/engines/yahoo.rs）：div.algo 行；标题 div.compTitle a → h3 a；
//    摘要 div.compText；href 可能是 r.search.yahoo.com 的 `/RU=<urlencoded>` 跳转壳，必须解出真链。
// ---------------------------------------------------------------------------
const YAHOO_INTERNAL = /(^|\.)(yahoo\.com|yahoo\.co\.jp|yimg\.com)$/i;
const YAHOO_AD_MARKERS = ["/rdclks/", "/cbclk"];

/** 解 Yahoo 跳转壳：`…/RU=<encoded>/RK=…` → 真链；直链原样返回。 */
export function resolveYahooUrl(href: string): string | null {
  const raw = String(href ?? "").trim();
  if (!raw) return null;
  const m = raw.match(/[?&/]RU=([^&/]+)/);
  if (m) {
    try {
      const decoded = decodeURIComponent(m[1]);
      return /^https?:\/\//.test(decoded) ? decoded : null;
    } catch {
      return null;
    }
  }
  return /^https?:\/\//.test(raw) ? raw : null;
}

export function extractYahoo(html: string): any[] {
  const sources: any[] = [];
  const seen = new Set<string>();
  for (const block of markerBlocks(String(html ?? ""), /<div\b[^>]*class="[^"]*\balgo\b[^"]*"/g)) {
    const anchor =
      block.match(/<div\b[^>]*class="[^"]*compTitle[^"]*"[^>]*>[\s\S]*?<a\b[^>]*href="([^"]+)"/)?.[1] ??
      block.match(/<h3\b[^>]*>[\s\S]*?<a\b[^>]*href="([^"]+)"/)?.[1];
    if (!anchor || YAHOO_AD_MARKERS.some((mm) => anchor.includes(mm))) continue;
    const url = resolveYahooUrl(decodeEntities(anchor));
    if (!url) continue;
    let host = "";
    try {
      host = new URL(url).hostname.toLowerCase();
    } catch {
      continue;
    }
    if (YAHOO_INTERNAL.test(host)) continue;
    const title = plainText(block.match(/<h3\b[^>]*>([\s\S]*?)<\/h3>/)?.[1]);
    if (!title || seen.has(url)) continue;
    seen.add(url);
    const snippet = plainText(block.match(/<div\b[^>]*class="[^"]*compText[^"]*"[^>]*>([\s\S]*?)<\/div>/)?.[1]);
    const publishedAt = dateHint(snippet);
    sources.push({ url, title, ...(snippet ? { snippet } : {}), ...(publishedAt ? { publishedAt } : {}) });
  }
  return sources;
}

export async function searchYahoo(query, maxResults, options, signal?) {
  const params = new URLSearchParams({ p: query, ei: "UTF-8" });
  if (options?.timeRange) {
    const btf = { day: "d", week: "w", month: "m", year: "y" }[approximateTimeRange(options.timeRange.days ?? 7)];
    if (btf) params.set("btf", btf);
  }
  const html = await fetchHtmlWithRetry(`${YAHOO_URL}?${params}`, signal, undefined, resolveEgress(options, "yahoo"));
  return guardRelevance(query, { sources: uniqueSources(extractYahoo(html), maxResults ?? 10), truncated: false });
}

// ---------------------------------------------------------------------------
// 2. Yahoo! JAPAN（engines-serp/src/engines/yahoojp.rs）：Google 索引的 HTML 前台；
//    卡片 div.sw-Card.Algo，标题 a.sw-Card__titleInner > h3，摘要 p.sw-Card__summary；
//    时间档 `vd=d|w|m1|y`（裸 `m` 会被忽略，必须 `m1`）。
// ---------------------------------------------------------------------------
const YAHOOJP_INTERNAL = /(^|\.)(yahoo\.co\.jp|yahoo\.com|yimg\.com)$/i;

export function extractYahooJp(html: string): any[] {
  const sources: any[] = [];
  const seen = new Set<string>();
  for (const block of markerBlocks(String(html ?? ""), /<div\b[^>]*class="[^"]*sw-Card[^"]*Algo[^"]*"/g)) {
    const url = firstExternalHref(block, YAHOOJP_INTERNAL);
    if (!url) continue;
    const title = plainText(block.match(/<h3\b[^>]*>([\s\S]*?)<\/h3>/)?.[1]) || plainText(block.match(/class="[^"]*sw-Card__titleInner[^"]*"[^>]*>([\s\S]*?)<\/a>/)?.[1]);
    if (!title || seen.has(url)) continue;
    seen.add(url);
    const snippet = plainText(block.match(/<p\b[^>]*class="[^"]*sw-Card__summary[^"]*"[^>]*>([\s\S]*?)<\/p>/)?.[1]);
    const publishedAt = dateHint(snippet);
    sources.push({ url, title, ...(snippet ? { snippet } : {}), ...(publishedAt ? { publishedAt } : {}) });
  }
  return sources;
}

export async function searchYahooJp(query, maxResults, options, signal?) {
  const params = new URLSearchParams({ p: query, ei: "UTF-8" });
  if (options?.timeRange) {
    const vd = { day: "d", week: "w", month: "m1", year: "y" }[approximateTimeRange(options.timeRange.days ?? 7)];
    if (vd) params.set("vd", vd);
  }
  const html = await fetchHtmlWithRetry(`${YAHOOJP_URL}?${params}`, signal, "ja,en;q=0.8", resolveEgress(options, "yahoojp"));
  return guardRelevance(query, { sources: uniqueSources(extractYahooJp(html), maxResults ?? 10), truncated: false });
}

// ---------------------------------------------------------------------------
// 3. Naver（engines-serp/src/engines/naver.rs）：只取 `div.fds-web-doc-root` 的 web 文档，
//    跳过 UGC/广告；标题 `.sds-comps-text-type-headline1`，摘要 `.sds-comps-text-type-body1`，
//    日期来自 `.sds-comps-profile-info-subtext`（`2026.05.24.` 形态）。
//    ⚠️ 该页正文含 `h-captcha` 链接，必须走 fetchRaw（绕过 fetchHtml 的 captcha 启发式）。
// ---------------------------------------------------------------------------
const NAVER_INTERNAL = /(^|\.)(naver\.com|naver\.net)$/i;

export function extractNaver(html: string): any[] {
  const sources: any[] = [];
  const seen = new Set<string>();
  for (const block of markerBlocks(String(html ?? ""), /<div\b[^>]*class="[^"]*fds-web-doc-root[^"]*"/g)) {
    const title = plainText(block.match(/class="[^"]*sds-comps-text-type-headline1[^"]*"[^>]*>([\s\S]*?)<\//)?.[1]);
    if (!title) continue;
    const url = firstExternalHref(block, NAVER_INTERNAL);
    if (!url || seen.has(url)) continue;
    seen.add(url);
    const snippet = plainText(block.match(/class="[^"]*sds-comps-text-type-body1[^"]*"[^>]*>([\s\S]*?)<\//)?.[1]);
    const profile = plainText(block.match(/class="[^"]*sds-comps-profile-info-subtext[^"]*"[^>]*>([\s\S]*?)<\//)?.[1]);
    const publishedAt = dateHint(profile) ?? dateHint(snippet);
    sources.push({ url, title, ...(snippet ? { snippet } : {}), ...(publishedAt ? { publishedAt } : {}) });
  }
  return sources;
}

export async function searchNaver(query, maxResults, options, signal?) {
  const params = new URLSearchParams({ where: "nexearch", query });
  if (options?.timeRange) {
    const nso = { day: "p:1d", week: "p:1w", month: "p:1m", year: "p:1y" }[approximateTimeRange(options.timeRange.days ?? 7)];
    if (nso) {
      params.set("sm", "tab_opt");
      params.set("nso", nso);
    }
  }
  const html = await fetchRawWithRetry(`${NAVER_URL}?${params}`, signal, "ko,en;q=0.8", resolveEgress(options, "naver"));
  return guardRelevance(query, { sources: uniqueSources(extractNaver(html), maxResults ?? 10), truncated: false });
}

// ---------------------------------------------------------------------------
// 4. Seznam（engines-serp/src/engines/seznam.rs）：结果不在 DOM 里，而在
//    `<script id="renderer-state-data" data-state="…">` 的 JSON 里；
//    合法条目 = `id.service === "ftxt-organic" && id.type === "result"`，
//    真链/标题/摘要在 `data.snippet.{url,title,description}`（title/description 是 HTML 片段）。
// ---------------------------------------------------------------------------
function collectOrganic(node: any, out: any[]): void {
  if (Array.isArray(node)) {
    for (const item of node) collectOrganic(item, out);
    return;
  }
  if (!node || typeof node !== "object") return;
  const ident = node.id;
  if (ident && typeof ident === "object" && ident.service === "ftxt-organic" && ident.type === "result") {
    out.push(node);
    return;
  }
  for (const value of Object.values(node)) collectOrganic(value, out);
}

export function extractSeznam(html: string): any[] {
  const source = String(html ?? "");
  const script = source.match(/<script\b[^>]*id="renderer-state-data"[^>]*>|data-state="/g);
  if (!script) return [];
  // data-state 是 HTML 转义过的 JSON（&quot; 等），先解实体再 parse。
  const raw = source.match(/data-state="([\s\S]*?)"\s*(?:>|\/>|data-)/)?.[1] ?? source.match(/data-state="([\s\S]*?)"\s*>/)?.[1];
  if (!raw) return [];
  let state: any;
  try {
    state = JSON.parse(decodeEntities(raw));
  } catch {
    return [];
  }
  const organic: any[] = [];
  collectOrganic(state?.data?.entities, organic);
  const sources: any[] = [];
  const seen = new Set<string>();
  for (const entity of organic) {
    const snip = entity?.data?.snippet;
    if (!snip || typeof snip !== "object") continue;
    const url = String(snip.url ?? "").trim();
    if (!/^https?:\/\//.test(url) || seen.has(url)) continue;
    const title = plainText(snip.title);
    if (!title) continue;
    seen.add(url);
    const snippet = plainText(snip.description);
    // 外源只在 video/forumPosting 命中时用 publicationDate（其余命中它反映首次抓取时间，会误标陈旧）
    const hasPub = entity.data && ("video" in entity.data || "forumPosting" in entity.data);
    const publishedAt = (hasPub ? unixSecondsToIsoDate(entity.data?.attributes?.publicationDate) : undefined) ?? dateHint(snippet);
    sources.push({ url, title, ...(snippet ? { snippet } : {}), ...(publishedAt ? { publishedAt } : {}) });
  }
  return sources;
}

export async function searchSeznam(query, maxResults, options, signal?) {
  const params = new URLSearchParams({ q: query });
  if ((maxResults ?? 10) > 10) params.set("count", "20");
  const html = await fetchHtmlWithRetry(`${SEZNAM_URL}?${params}`, signal, "cs,en;q=0.8", resolveEgress(options, "seznam"));
  return guardRelevance(query, { sources: uniqueSources(extractSeznam(html), maxResults ?? 10), truncated: false });
}

// ---------------------------------------------------------------------------
// 5. Daum（engines-serp/src/engines/daum.rs）：cubic 卡片 `<c-card><c-doc-web>`；
//    标题 `<c-title data-href>`（或内部 `<a href>`），摘要 `<c-contents-desc>`，
//    日期 `<c-card><c-footer-desc>`。卡片可能躺在 `<template>` 里，所以整页按 `<c-card` 切块即可。
// ---------------------------------------------------------------------------
const DAUM_INTERNAL = /(^|\.)(daum\.net|kakao\.com|kakaocdn\.net)$/i;

export function extractDaum(html: string): any[] {
  const sources: any[] = [];
  const seen = new Set<string>();
  for (const block of markerBlocks(String(html ?? ""), /<c-card\b/g)) {
    const titleTag = block.match(/<c-title\b[^>]*>([\s\S]*?)<\/c-title>/);
    if (!titleTag) continue;
    const dataHref = titleTag[0].match(/data-href="([^"]+)"/)?.[1];
    const innerHref = titleTag[0].match(/<a\b[^>]*href="([^"]+)"/)?.[1];
    const url = decodeEntities(String(dataHref ?? innerHref ?? "").trim());
    if (!/^https?:\/\//.test(url) || seen.has(url)) continue;
    try {
      if (DAUM_INTERNAL.test(new URL(url).hostname.toLowerCase())) continue;
    } catch {
      continue;
    }
    const title = plainText(titleTag[1]);
    if (!title) continue;
    seen.add(url);
    const snippet = plainText(block.match(/<c-contents-desc\b[^>]*>([\s\S]*?)<\/c-contents-desc>/)?.[1]);
    const footer = plainText(block.match(/<c-footer-desc\b[^>]*>([\s\S]*?)<\/c-footer-desc>/)?.[1]);
    const publishedAt = dateHint(footer) ?? dateHint(snippet);
    sources.push({ url, title, ...(snippet ? { snippet } : {}), ...(publishedAt ? { publishedAt } : {}) });
  }
  return sources;
}

export async function searchDaum(query, maxResults, options, signal?) {
  const params = new URLSearchParams({ w: "fusion", q: query });
  const html = await fetchHtmlWithRetry(`${DAUM_URL}?${params}`, signal, "ko,en;q=0.8", resolveEgress(options, "daum"));
  return guardRelevance(query, { sources: uniqueSources(extractDaum(html), maxResults ?? 10), truncated: false });
}

// ---------------------------------------------------------------------------
// 6. Bilibili（engines-serp/src/engines/bilibili.rs）：`search/all/v2` JSON，只取
//    `result_type === "video"` 组；`<em class="keyword">` 高亮要剥掉；`arcurl` 的
//    `//` / `http://` 一律升 https；`pubdate`（unix 秒）格式化成 UTC 日期。
//    对端每次请求铸造合成 buvid3 cookie——实测本机不带 cookie 也返回 code=0，故默认不带。
// ---------------------------------------------------------------------------
export function extractBilibili(jsonText: string): any[] {
  let data: any;
  try {
    data = JSON.parse(jsonText);
  } catch {
    throw new Error("bilibili returned invalid json");
  }
  if (data?.code !== 0) {
    throw new Error(`bilibili api error: code ${data?.code} ${data?.message ?? ""}`.trim());
  }
  const groups = Array.isArray(data?.data?.result) ? data.data.result : [];
  const sources: any[] = [];
  for (const group of groups) {
    if (group?.result_type !== "video" || !Array.isArray(group?.data)) continue;
    for (const item of group.data) {
      const title = plainText(item?.title);
      let url = String(item?.arcurl ?? "").trim();
      if (url.startsWith("//")) url = `https:${url}`;
      else if (url.startsWith("http://")) url = `https://${url.slice(7)}`;
      if (!title || !url) continue;
      const snippet = plainText(item?.description);
      const publishedAt = unixSecondsToIsoDate(item?.pubdate);
      sources.push({ url, title, ...(snippet ? { snippet } : {}), ...(publishedAt ? { publishedAt } : {}) });
    }
  }
  return sources;
}

// 名字带 Video 后缀：src/engines/free/platform.ts 已有同名的 platform_search 入口
// （工具面 bilibili，取全部分组）；引擎档只要 video 组，两者不能同名。
export async function searchBilibiliVideo(query, maxResults, options, signal?) {
  const params = new URLSearchParams({ keyword: query, page: "1" });
  const raw = await fetchRawWithRetry(`${BILIBILI_URL}?${params}`, signal, "zh-CN,zh;q=0.9", resolveEgress(options, "bilibili"), {
    referer: "https://www.bilibili.com",
    accept: "application/json",
  });
  return { sources: uniqueSources(extractBilibili(raw), maxResults ?? 10), truncated: false };
}

// ---------------------------------------------------------------------------
// 7. Google News（engines-serp/src/engines/googlenews.rs）：RSS 2.0，`q` + `hl/gl/ceid`；
//    时间档以 ` when:1d|7d|30d|1y` 拼进查询串（Google News 没有独立时间参数）。
//    标题带 " (来源)" 后缀是外源行为，这里保留 title 原样、来源另放 snippet 前缀（避免污染标题匹配）。
// ---------------------------------------------------------------------------
const GOOGLE_NEWS_REGION: { test: RegExp; hl: string; gl: string; ceid: string }[] = [
  { test: /[\uac00-\ud7af]/, hl: "ko", gl: "KR", ceid: "KR:ko" },
  { test: /[\u3040-\u30ff]/, hl: "ja", gl: "JP", ceid: "JP:ja" },
  { test: /[\u4e00-\u9fff]/, hl: "zh-CN", gl: "CN", ceid: "CN:zh-Hans" },
];

function googleNewsRegion(query: string) {
  for (const row of GOOGLE_NEWS_REGION) if (row.test.test(query)) return row;
  return { hl: "en-US", gl: "US", ceid: "US:en" };
}

function rssField(item: string, tag: string): string {
  const m = item.match(new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)</${tag}>`));
  if (!m) return "";
  return m[1].replace(/^<!\[CDATA\[([\s\S]*?)\]\]>$/, "$1").trim();
}

function decodeXmlEntities(text: string): string {
  return decodeEntities(
    String(text ?? "")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'"),
  );
}

export function extractGoogleNews(xml: string): any[] {
  const source = String(xml ?? "");
  // R3：拒绝声明实体的文档（XXE/实体膨胀），并限制条目数（对应外源 nodes_limit 的意图）。
  if (/<!entity/i.test(source)) return [];
  const items = source.match(/<item\b[\s\S]*?<\/item>/g)?.slice(0, 500) ?? [];
  const sources: any[] = [];
  const seen = new Set<string>();
  for (const item of items) {
    const url = decodeXmlEntities(rssField(item, "link"));
    if (!/^https?:\/\//.test(url) || seen.has(url)) continue;
    const title = decodeXmlEntities(rssField(item, "title"));
    if (!title) continue;
    seen.add(url);
    const outlet = decodeXmlEntities(rssField(item, "source"));
    const rawDate = rssField(item, "pubDate");
    const parsed = rawDate ? new Date(rawDate) : null;
    const publishedAt = parsed && !Number.isNaN(parsed.getTime()) ? parsed.toISOString().slice(0, 10) : undefined;
    const snippet = decodeXmlEntities(rssField(item, "description")).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    sources.push({
      url,
      title,
      ...(snippet ? { snippet: snippet.slice(0, 300) } : {}),
      ...(outlet ? { publisher: outlet } : {}),
      ...(publishedAt ? { publishedAt } : {}),
    });
  }
  return sources;
}

export async function searchGoogleNews(query, maxResults, options, signal?) {
  const region = googleNewsRegion(query);
  let q = query;
  if (options?.timeRange) {
    const when = { day: "1d", week: "7d", month: "30d", year: "1y" }[approximateTimeRange(options.timeRange.days ?? 7)];
    if (when) q = `${q} when:${when}`;
  }
  const params = new URLSearchParams({ q, hl: region.hl, gl: region.gl, ceid: region.ceid });
  const xml = await fetchRawWithRetry(`${GOOGLENEWS_URL}?${params}`, signal, undefined, resolveEgress(options, "googlenews"));
  return { sources: uniqueSources(extractGoogleNews(xml), maxResults ?? 10), truncated: false };
}

// ---------------------------------------------------------------------------
// 8. Mwmbl（crates/manifests/sources/seed/mwmbl.toml）：开源非营利「小网站」索引，
//    GET `api.mwmbl.org/api/v1/search/?s=<q>` → JSON 数组，每项
//    `{url, title:[{value}], extract:[{value}]}`（富文本分段，要拼成整句）。
//    对端 pool_role=reserve（兜底座），rps 1.0——这里同样只在被点名/兜底时使用。
// ---------------------------------------------------------------------------
function joinRichText(parts: unknown): string {
  if (!Array.isArray(parts)) return "";
  return parts
    .map((part) => {
      if (typeof part === "string") return part;
      if (part && typeof part === "object" && "value" in (part as any)) return String((part as any).value ?? "");
      return "";
    })
    .join("");
}

export function extractMwmbl(jsonText: string): any[] {
  let data: any;
  try {
    data = JSON.parse(jsonText);
  } catch {
    throw new Error("mwmbl returned invalid json");
  }
  const rows = Array.isArray(data) ? data : [];
  const sources: any[] = [];
  for (const row of rows) {
    const url = String(row?.url ?? "").trim();
    if (!/^https?:\/\//.test(url)) continue;
    const title = plainText(joinRichText(row?.title)) || url;
    const snippet = plainText(joinRichText(row?.extract));
    sources.push({ url, title, ...(snippet ? { snippet: snippet.slice(0, 300) } : {}) });
  }
  return sources;
}

export async function searchMwmbl(query, maxResults, options, signal?) {
  const params = new URLSearchParams({ s: query, limit: String(Math.min(Math.max(maxResults ?? 10, 1), 50)) });
  const raw = await fetchRawWithRetry(`${MWMBL_URL}?${params}`, signal, undefined, resolveEgress(options, "mwmbl"));
  return { sources: uniqueSources(extractMwmbl(raw), maxResults ?? 10), truncated: false };
}
