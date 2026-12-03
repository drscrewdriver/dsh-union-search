// 搜狗微信（0.36.0）：免 key HTML SERP，默认关、network=cn（入 NEVER_PROXY 硬闸）。
// 结果链是 /link?url=…&token=… 的**单次签名跳转**：解得出就用真链，解不出**保留原链**（不报错）。
import { fetchHtml, uniqueSources, WECHAT_URL } from "../common";
import { stripTags, decodeEntities } from "../../util/text";

const LINK_RE = /<h3[^>]*>[\s\S]*?<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?(?:<p[^>]*class="txt-info"[^>]*>([\s\S]*?)<\/p>)?/g;

/** 离线抽取：从搜狗微信结果页取 {href,title,snippet}（导出供 fixture 单测）。 */
export function extractWechat(html: string) {
  const out: any[] = [];
  const source = String(html ?? "");
  const seen = new Set<string>();
  let match: RegExpExecArray | null;
  LINK_RE.lastIndex = 0;
  while ((match = LINK_RE.exec(source))) {
    const href = decodeEntities(match[1] || "");
    if (!href || seen.has(href)) continue;
    const title = stripTags(match[2] || "");
    if (!title) continue;
    seen.add(href);
    out.push({ href, title, ...(match[3] ? { snippet: stripTags(match[3]) } : {}) });
  }
  return out;
}

/** 签名链 -> 真链：跟随一次重定向取 Location；解不出（403/签名失效/非 3xx）返回原绝对链。 */
export async function resolveWechatLink(href: string, signal?): Promise<string> {
  const absolute = href.startsWith("http") ? href : "https://wx.sogou.com" + (href.startsWith("/") ? href : "/" + href);
  if (!/\/link\?/.test(absolute)) return absolute;
  try {
    const response = await fetch(absolute, {
      method: "GET",
      redirect: "manual",
      headers: { "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)", accept: "text/html" },
      signal: AbortSignal.any([...(signal !== undefined ? [signal] : []), AbortSignal.timeout(8000)]),
    });
    const location = response.headers.get("location");
    if (location && /^https?:\/\//i.test(location)) return location;
  } catch {}
  return absolute;
}

export async function searchWechat(query, maxResults, options, signal?) {
  const url = WECHAT_URL + "?type=2&query=" + encodeURIComponent(query);
  const html = await fetchHtml(url, signal);
  const rows = extractWechat(html).slice(0, Math.max(maxResults ?? 10, 1) * 2);
  const sources: any[] = [];
  for (const row of rows) {
    const url = await resolveWechatLink(row.href, signal);
    sources.push({ url, title: row.title, ...(row.snippet ? { snippet: row.snippet } : {}) });
    if (sources.length >= (maxResults ?? 10)) break;
  }
  return { sources: uniqueSources(sources, maxResults ?? 10), truncated: false };
}
