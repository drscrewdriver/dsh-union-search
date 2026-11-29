// 360 网页搜索（段 1 · rc.1）：直连稳定（实测 findings 段 1：www.so.com/s 10/10、9-11 条 li.res-list）。
// 关键事实：落地 URL 在 data-mdurl，a[href] 是 so.com/link?m=… 跳转壳，绝不可直给。
// 结果容器 <li class="res-list">（非 div），标题 h3.res-title>a，摘要 p.res-desc 或 span.res-list-summary，<cite> 内含日期。
import { SO360_WEB_URL, SO360_BAIKE_URL, SO360_IMAGE_URL, uniqueSources, fetchHtmlWithRetry } from "../common";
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

export async function searchSo360(query, maxResults, options, signal?) {
  const params = new URLSearchParams({ q: query, ie: "utf-8" });
  const html = await fetchHtmlWithRetry(`${SO360_WEB_URL}?${params}`, signal);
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

// so360-image（段 1 · rc.3）：360 图片走 JSON 通道，最省事。
export async function searchSo360Image(query, maxResults, options, signal?) {
  const params = new URLSearchParams({ q: query, pn: "0", rn: String(Math.min(Math.max(maxResults ?? 10, 1), 30)) });
  const raw = await fetchHtmlWithRetry(`${SO360_IMAGE_URL}?${params}`, signal);
  const sources = extractSo360Image(raw);
  return { sources: uniqueSources(sources, maxResults ?? 10), truncated: false };
}
