// 360 网页搜索（段 1 · rc.1）：直连稳定（实测 findings 段 1：www.so.com/s 10/10、9-11 条 li.res-list）。
// 关键事实：落地 URL 在 data-mdurl，a[href] 是 so.com/link?m=… 跳转壳，绝不可直给。
// 结果容器 <li class="res-list">（非 div），标题 h3.res-title>a，摘要 p.res-desc 或 span.res-list-summary，<cite> 内含日期。
import { SO360_WEB_URL, SO360_BAIKE_URL, SO360_IMAGE_URL, SO360_NEWS_URL, uniqueSources, fetchHtmlWithRetry } from "../common";
import { stripTags, decodeEntities } from "../../util/text";
import { guardRelevance } from "../../util/relevance";

// 按 <li class="res-list"> 开标签切块：对嵌套 <li>（软件宝/聚合卡）稳健，不用脆弱的非贪婪 </li>。
function resListBlocks(html: string): string[] {
  const re = /<li\b[^>]*class="[^"]*\bres-list\b[^"]*"/g;
  const starts: number[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) starts.push(m.index);
  const out: string[] = [];
  for (let i = 0; i < starts.length; i++) {
    out.push(html.slice(starts[i], i + 1 < starts.length ? starts[i + 1] : html.length));
  }
  return out;
}

// 落地 URL：优先 data-mdurl（真域名），拒绝 so.com/link 跳转壳；百科无 mdurl，直取 h3 a href。
function pickUrl(block: string, baike = false): string | null {
  const md = block.match(/data-mdurl="(https?:\/\/[^"]+)"/);
  if (md && !/so\.com\/link/.test(md[1])) return decodeEntities(md[1]);
  const href = block.match(/<h3[^>]*class="[^"]*res-title[\s\S]*?<a[^>]*href="(https?:\/\/[^"]+)"/);
  if (href && !/so\.com\/link/.test(href[1])) return decodeEntities(href[1]);
  if (baike) {
    const any = block.match(/<a[^>]*href="(https?:\/\/baike\.so\.com\/doc\/[^"]+)"/);
    if (any) return decodeEntities(any[1]);
  }
  return null;
}

function pickTitle(block: string): string {
  const t = block.match(/<h3[^>]*class="[^"]*res-title[\s\S]*?<a[^>]*>([\s\S]*?)<\/a>/);
  return t ? stripTags(t[1]) : "";
}

// 摘要：p.res-desc（截到 <br>/<cite> 前）优先，退化到 richsum 卡的 span.res-list-summary。
function pickSnippet(block: string): string {
  const desc = block.match(/<p[^>]*class="[^"]*\bres-desc\b[^>]*>([\s\S]*?)(?:<br|<\/p>)/);
  if (desc && stripTags(desc[1])) return stripTags(desc[1]);
  const sum = block.match(/<span[^>]*class="[^"]*res-list-summary[\s\S]*?<\/span>/);
  if (sum) return stripTags(sum[0]);
  return "";
}

function pickDate(block: string): string | undefined {
  const d = block.match(/(\d{4}-\d{2}-\d{2})/);
  return d ? d[1] : undefined;
}

// 导出的纯抽取器（供离线 fixture 单测，无网络）：baike=true 时链接取 h3 a href。
export function extractSo360Web(html: string, baike = false): any[] {
  const sources: any[] = [];
  for (const block of resListBlocks(html)) {
    const url = pickUrl(block, baike);
    if (!url) continue;
    const title = pickTitle(block);
    const snippet = pickSnippet(block);
    const publishedAt = pickDate(block);
    sources.push({
      url,
      ...(title ? { title } : {}),
      ...(snippet ? { snippet } : {}),
      ...(publishedAt ? { publishedAt } : {}),
    });
  }
  return sources;
}

// so360 是全仓**唯一**经真机证据确认可翻页的 HTTP 档（2026-12-05 实测：pn=1/2/3 各回 9~12 条
// res-list，真链 URL 集合两两交叠仅 3~5 条）。其余 HTTP 档不做翻页的理由见 bing.ts 顶部注释。
// page 放末位：既有调用方（provider 链、设置页测试、video_search）全部零改动。
//
// URL 拼装抽成纯函数：翻页是「参数有没有拼对」的问题，不需要真网络也能钉住（见 test/so360.test.mjs）。
export function so360SearchUrl(query, page?) {
  const params = new URLSearchParams({ q: query, ie: "utf-8" });
  const p = Math.max(1, Math.floor(Number(page) || 1));
  if (p > 1) params.set("pn", String(p));
  return `${SO360_WEB_URL}?${params}`;
}

export async function searchSo360(query, maxResults, options, signal?, page?) {
  const html = await fetchHtmlWithRetry(so360SearchUrl(query, page), signal);
  const sources = extractSo360Web(html);
  return guardRelevance(query, { sources: uniqueSources(sources, maxResults ?? 10), truncated: false });
}

// so360-baike（段 1 · rc.2）：360 百科，链接是 baike.so.com/doc/<id>.html 直链（无需解跳转）。
export async function searchSo360Baike(query, maxResults, options, signal?) {
  const params = new URLSearchParams({ q: query });
  const html = await fetchHtmlWithRetry(`${SO360_BAIKE_URL}?${params}`, signal);
  const sources = extractSo360Web(html, true).filter((s) => /baike\.so\.com\/doc\//.test(s.url));
  return { sources: uniqueSources(sources, maxResults ?? 10), truncated: false };
}

// 导出的纯图片 JSON 抽取器（供离线 fixture 单测）：image.so.com/j 直返 {list:[{title,thumb,width,height,imgsize,imgtype,site,link}]}。
export function extractSo360Image(jsonText: string): any[] {
  let data: any;
  try {
    data = JSON.parse(jsonText);
  } catch {
    throw new Error("360 image returned invalid json");
  }
  const list = Array.isArray(data?.list) ? data.list : [];
  return list
    .map((it) => {
      const url = it?.link || it?.img || it?.thumb;
      if (!url) return null;
      const dims = [it.width && it.height ? `${it.width}x${it.height}` : "", it.imgsize, it.imgtype].filter(Boolean).join(" · ");
      return { url, ...(it.title ? { title: stripTags(it.title) } : {}), ...(dims ? { snippet: dims } : {}) };
    })
    .filter(Boolean);
}

/**
 * so360-image 的 JSON 请求 URL（纯函数，供离线回归断言）。
 *
 * 真机 2026-12-21 复验：`image.so.com/j?…&pn=0&rn=N` 现在只回 1 条（`total=699,end=false`），
 * 而**不带 `pn`、改带 `sn=0`** 返回 18 条真实结果。旧代码把 `pn=0` 当首屏参数，导致
 * 本引擎在 profile 里永远只有 1 条（< minRows 8 的 degraded）。故首屏不再发 `pn`：
 * 只发 `sn=0&rn=N`（`sn` 是已加载条数，下一页会以它续）。
 */
export function so360ImageUrl(query: string, maxResults?: number): string {
  const rn = String(Math.min(Math.max(maxResults ?? 10, 1), 30));
  const params = new URLSearchParams({ q: query, sn: "0", rn });
  return `${SO360_IMAGE_URL}?${params}`;
}

// so360-image（段 1 · rc.3）：360 图片走 JSON 通道，最省事。
export async function searchSo360Image(query, maxResults, options, signal?) {
  const raw = await fetchHtmlWithRetry(so360ImageUrl(query, maxResults), signal);
  const sources = extractSo360Image(raw);
  return { sources: uniqueSources(sources, maxResults ?? 10), truncated: false };
}

// so360-news（段 1 · rc.4）：360 新闻专用 DOM（与 web 不同）：`li.res-list.full-txtnews` / `.pure-txt` 块，
// 直链在 li 的 data-url / 包裹标题的 <a href>（源站直链，非 so.com 壳），标题 h3.g-title .g-txt-inner。
// 实测 news.so.com 返回 ~20 个 res-list 块，换选择器后达标 ≥5（旧版误用 web 的 res-title/data-mdurl 只抽到 2）。
export function extractSo360News(html: string): any[] {
  const sources: any[] = [];
  for (const block of resListBlocks(html)) {
    let url = block.match(/data-url="(https?:\/\/[^"]+)"/)?.[1];
    if (!url) {
      const cands = [...block.matchAll(/href="(https?:\/\/[^"]+)"/g)].map((x) => x[1]);
      url = cands.find((h) => !/so\.com|so\.360|360\.(cn|com)|qhimg|qhimgs|360tres|qihoo/i.test(h));
    }
    if (!url) continue;
    const title = stripTags(
      block.match(/<div[^>]*class="[^"]*g-txt-inner[^"]*"[^>]*>([\s\S]*?)<\/div>/)?.[1] ??
      block.match(/<h3[^>]*g-title[\s\S]*?<\/h3>/)?.[0] ??
      block.match(/\btitle="([^"]{4,})"/)?.[1] ?? "",
    );
    if (!title) continue;
    const snippet = stripTags(block.match(/<(?:p|span|div)[^>]*class="[^"]*summary[^"]*"[^>]*>([\s\S]*?)<\/(?:p|span|div)>/)?.[1] ?? "");
    const publishedAt = block.match(/(\d{4}-\d{2}-\d{2})/)?.[1];
    sources.push({ url: decodeEntities(url), title, ...(snippet ? { snippet } : {}), ...(publishedAt ? { publishedAt } : {}) });
  }
  return sources;
}

// 抽取后条数 <5 判为不可用（抛 invalid-response，交回退链），≥5 才返回。
export async function searchSo360News(query, maxResults, options, signal?) {
  const params = new URLSearchParams({ q: query, pn: "0", num: "20" });
  const html = await fetchHtmlWithRetry(`${SO360_NEWS_URL}?${params}`, signal);
  const sources = extractSo360News(html);
  if (sources.length < 5) {
    throw new Error(`360 news returned 0 results (only ${sources.length}, below 5 threshold - invalid response)`);
  }
  return { sources: uniqueSources(sources, maxResults ?? 10), truncated: false };
}
