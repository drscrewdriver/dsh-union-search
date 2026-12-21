// 0.40.0 · 垂直档：搜狗视频（v.sogou.com/v）——HTTP 直连免 key。
// 结构依据（2026-12-03 本机探针，findings 三轮补采）：
//   · 原始 HTML（非 JS 后）即含 `li class="cur short-video-item"` 卡片 ×20；
//   · 每卡的播放链接是 `/vc/np?type=play&link=<TOKEN>`，TOKEN 是**小写 RFC4648 base32**
//     （字母表恰为 a-z2-7），解码后是 `\t` 分隔四段：`<md5>\t<数字id>\tnormal_play\t<真链>`；
//   · 实测 20/20 唯一链接全部解出真链（bilibili 等源站），故本档直接给真链，无需降级站内 URL。
// 与 sogou_browser（浏览器档 web 搜索）是不同 id、不同传输，互不影响。
import { SOGOU_VIDEO_URL, uniqueSources, fetchHtmlWithRetry, resolveEgress } from "../common";
import { stripTags, decodeEntities } from "../../util/text";
import { guardRelevance } from "../../util/relevance";

const B32_ALPHABET = "abcdefghijklmnopqrstuvwxyz234567";

/** 小写 RFC4648 base32 → 字符串（忽略 padding / 非法字符）。解不出返回空串。 */
export function decodeSogouBase32(token: string): string {
  const s = String(token ?? "").toLowerCase();
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (const ch of s) {
    if (ch === "=") continue;
    const idx = B32_ALPHABET.indexOf(ch);
    if (idx < 0) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((value >> bits) & 0xff);
    }
  }
  try {
    return new TextDecoder("utf-8").decode(new Uint8Array(bytes));
  } catch {
    return "";
  }
}

/** 从 `/vc/np?…link=<b32>` token 解出真链；解不出或非 http 返回 null。 */
export function resolveSogouVideoLink(token: string): string | null {
  const decoded = decodeSogouBase32(token);
  if (!decoded) return null;
  for (const field of decoded.split("\t")) {
    const v = field.trim();
    if (/^https?:\/\//i.test(v)) return decodeEntities(v);
  }
  return null;
}

/** 按卡片标记切块（`short-video-item` 出现处），块内取到下一卡片起始。 */
function cardBlocks(html: string): string[] {
  const src = String(html ?? "");
  const re = /short-video-item/g;
  const starts: number[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    starts.push(m.index);
    if (m.index === re.lastIndex) re.lastIndex += 1;
  }
  return starts.map((s, i) => src.slice(s, i + 1 < starts.length ? starts[i + 1] : src.length));
}

export function extractSogouVideo(html: string): any[] {
  const sources: any[] = [];
  const seen = new Set<string>();
  // 真机 2026-12-21 复验：v.sogou.com/v 的卡片 href 现在把 `&` 序列化成 `&amp;`
  // （`/vc/np?type=play&amp;link=<token>`），旧正则只认 `?link=` / `&link=`，整页 20 张卡被判 0 行。
  // 先把 HTML 实体还原成裸 `&` 再切块/取 token；标题随后仍走 decodeEntities，不受影响。
  const normalized = String(html ?? "").replace(/&amp;/gi, "&");
  for (const block of cardBlocks(normalized)) {
    const token = block.match(/\/vc\/np\?[^"]*?[?&]link=([a-z2-7]+)/)?.[1];
    if (!token) continue;
    const url = resolveSogouVideoLink(token);
    if (!url || seen.has(url)) continue;
    const title = decodeEntities(stripTags(block.match(/sort_lst_tit2[^>]*>([\s\S]*?)<\/[a-z]/)?.[1] ?? "")).replace(/\s+/g, " ").trim();
    if (!title) continue;
    seen.add(url);
    const author = decodeEntities(stripTags(block.match(/short-video-author-name[^>]*>([\s\S]*?)<\/[a-z]/)?.[1] ?? "")).replace(/\s+/g, " ").trim();
    const date = decodeEntities(stripTags(block.match(/short-video-date[^>]*>([\s\S]*?)<\/[a-z]/)?.[1] ?? "")).replace(/\s+/g, " ").trim();
    const dm = date.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
    const publishedAt = dm ? `${dm[1]}-${dm[2].padStart(2, "0")}-${dm[3].padStart(2, "0")}` : undefined;
    sources.push({ url, title, ...(author ? { publisher: author } : {}), ...(publishedAt ? { publishedAt } : {}) });
  }
  return sources;
}

// 视频档 minRows 基线 = 8（G9）；不足 8 视为抽取失效，抛 invalid-response 让上层回退。
export async function searchSogouVideo(query, maxResults, options, signal?) {
  const params = new URLSearchParams({ query });
  const html = await fetchHtmlWithRetry(`${SOGOU_VIDEO_URL}?${params}`, signal, "zh-CN,zh;q=0.9", resolveEgress(options, "sogou-video"));
  const sources = uniqueSources(extractSogouVideo(html), maxResults ?? 10);
  if (sources.length < 8) throw new Error(`sogou-video returned ${sources.length} rows (below minRows 8)`);
  return guardRelevance(query, { sources, truncated: false });
}
