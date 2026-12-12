// Bing 免费引擎（mkt 本地化 + 缓存页相关性守卫，rc.4 逐字搬移）
// AUTO-EXTRACT rc.4：正文自 src/index.js 逐字搬移，除加 export/尾部 setter 外未改动。
//
// ⚠️ 本引擎**不做翻页**（0.41.0 定论，勿重做）。2026-12-05 真机四组实测，全部无效：
//   1. count=10/20/30/50 → 每次仍只回 10 条 `<li class="b_algo">`，count 被忽略；
//   2. first=1/11/21/31/41（无会话 cookie）→ 结果集与第 1 页**完全一致**；
//   3. first=11&FORM=PERE + cookie jar（先请求第 1 页建立会话）→ 仍与第 1 页 10/10 重合；
//   4. first=11&FPIG=<从第 1 页 sb_pagN 抄来的令牌>&FORM=PORE + Referer → 依旧 10/10 重合；
//      另测 format=rss&first=11：RSS 全程只有 1 个 <item>，first 同样不生效。
// 结论：服务端按会话/IP 锁定了结果集，页面里的「下一页」链接（sb_pagN）带上也拿不到新数据。
// 因此 maxResults>10 时 bing 只能给 10 条，provider 层会追加「请求 N 实得 M」的 note。
// 注意 www.bing.com 会 302 到 cn.bing.com，且同一 UA 偶发返回 0 字节（约 1/5），
// 由 fetchHtmlWithRetry 兜住 —— 这也是上面实测要多次重试的原因。
import { ACCEPT_LANG, LANG_PROFILES, MARKET_TO_LANG, BING_URL, uniqueSources, fetchHtmlWithRetry } from "../common";
import { stripTags } from "../../util/text";
import { looksRelevant } from "../../util/relevance";

export async function searchBing(query, maxResults, options, signal?) {
  // mkt：显式 bingMarket 优先；否则按 lang 映射（zh→zh-CN, ru→ru-RU ...）
  const profile = LANG_PROFILES[options?.lang] ?? LANG_PROFILES.zh;
  const market = options?.bingMarket ?? profile.market;
  const params = new URLSearchParams({ q: query, mkt: market });
  // Accept-Language：显式 bingMarket 时按 market 反推（避免中文 header 污染），否则用 lang 档案
  const acceptLang = options?.bingMarket
    ? (MARKET_TO_LANG[market] ?? ACCEPT_LANG)
    : (profile.acceptLang ?? ACCEPT_LANG);
  const adlt = options?.safeSearch ?? "off";
  if (adlt === "off") params.set("adlt", "off");
  else if (adlt === "moderate") params.set("adlt", "moderate");
  else if (adlt === "strict") params.set("adlt", "strict");
  const html = await fetchHtmlWithRetry(`${BING_URL}?${params}`, signal, acceptLang);
  const blocks = html.match(/<li class="b_algo"[\s\S]*?<\/li>/g) ?? [];
  const sources = [];
  for (const block of blocks) {
    const hrefMatch = block.match(/<a[^>]*href="(https?:\/\/[^"]+)"/);
    const titleMatch = block.match(/<h2[^>]*>[\s\S]*?<a[^>]*>(.*?)<\/a>[\s\S]*?<\/h2>/);
    const snippetMatch = block.match(/<p[^>]*>([\s\S]*?)<\/p>/);
    if (!hrefMatch) continue;
    sources.push({
      url: hrefMatch[1],
      ...(titleMatch ? { title: stripTags(titleMatch[1]) } : {}),
      ...(snippetMatch ? { snippet: stripTags(snippetMatch[1]) } : {}),
    });
  }
  // Bing 无结果时会返回无关的缓存页：**抛 low-relevance**，不要洗成空结果。
  //
  // 0.41.4（改动 3a）：这里原本 `return { sources: [] }`，于是 provider 层把它记成
  // "returned 0 results" → 归到 invalid-response → 排障方向跑偏（看起来像解析失败）。
  // 真机形态是 b_algo 块数照常 10、内容被服务端换成只按首个 token 出的无关页
  // （`exit code 0xE0000008 …` → 10 条 exit 词典页），这是**降级**，不是空、不是解析坏。
  // 抛新失败类让冷却/回退/报错三条通道都能区分它，也才能在 provider 层定向接续浏览器档。
  if (sources.length > 0 && !looksRelevant(query, sources)) {
    throw new Error(
      `engine "bing" returned a low-relevance SERP (degraded/no-JS response): ${sources.length} rows but only the leading token matched`,
    );
  }
  return { sources: uniqueSources(sources, maxResults ?? 10), truncated: false };
}
