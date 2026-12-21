// 浏览器垂直档的自定义行抽取（0.41.85 · 2026-12-21 真机证据）。
//
// 为什么单独一个文件：RowSpec 只能「选一个子节点取文本 / 取属性」，而百度图片的新 DOM
// （2026-12-21 真机，30 个 `div[class*="img-cell-"]` cell）把真链藏在详情链接的查询参数里：
//   href = https://image.baidu.com/search/detail?…&fromurl=<源页>&objurl=<真图 URL>
// 两个参数都是**二次编码**（URLSearchParams 解一次后还要 decodeURIComponent 一次）。
// 这里按 cell 循环：title = 缩略图 alt，url = fromurl（源页，和 so360-image 的 url 语义一致），
// fromurl 缺失时退 objurl。没有 alt 的空白占位 cell 不进结果（真机 30 cell / 20 张有 alt 的图）。
import * as cheerio from "cheerio";
import type { RowResult } from "./row-extract";

function decodeParamTwice(u: URL, name: string): string {
  const raw = u.searchParams.get(name);
  if (!raw) return "";
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

/** 百度图片浏览器垂直档的行抽取器（真机 fixture：test/fixtures/engines/vertical-baidu-image.html）。 */
export function extractBaiduImageRows(html: string): RowResult[] {
  if (!html) return [];
  const $ = cheerio.load(html);
  $("script, style, noscript, template").remove();
  const out: RowResult[] = [];
  const seen = new Set<string>();
  $('div[class*="img-cell-"]').each((_, el) => {
    const $cell = $(el);
    const $a = $cell.find('a[class*="img-container-"]').first();
    if ($a.length === 0) return;
    const $img = $cell.find("img[alt]").first();
    const alt = String($img.attr("alt") ?? "").replace(/\s+/g, " ").trim();
    if (!alt) return;
    const href = String($a.attr("href") ?? "").trim();
    let source = "";
    let image = "";
    try {
      const u = new URL(href, "https://image.baidu.com/");
      source = decodeParamTwice(u, "fromurl");
      image = decodeParamTwice(u, "objurl");
    } catch {
      /* href 不是可解析 URL → 走兜底 */
    }
    const url = /^https?:\/\//i.test(source)
      ? source
      : /^https?:\/\//i.test(image)
        ? image
        : /^https?:\/\//i.test(href)
          ? href
          : "";
    if (!url || seen.has(url)) return;
    seen.add(url);
    out.push({ url, kind: "web", title: alt.slice(0, 200) });
  });
  return out;
}

// ───────────────────── 谷歌垂直档（0.41.88 · task_4.11 · video / shorts） ─────────────────────
// DOM 依据：findings / evidence REPORT 2026-12-21 二轮（ego 浏览器经外部代理出口实测，G8 解除）：
//   · video  udm=vids：标题卡 div.PmEWq.wHYlTd 带 data-curl / data-surl / data-pubr；h3 标题；
//            a[href] 是 /goto?url=… 壳 → 真链直取卡片属性，**不退回壳、不猜链**。
//   · shorts udm=39：div.WVV5ke[data-curl][data-surl][data-vid]；无 h3；innerText = 时长 + 标题 + 来源·作者；
//            真链 = https://www.youtube.com/shorts/<data-vid>（有 data-vid 才拼，缺失时只收卡片上的绝对 http(s) 属性）。
// 注意：本轮（五轮）没有重新抓真实 DOM 落盘，fixture 是按上述 findings 记录的 DOM 事实构造的形态样本
// （test/fixtures/engines/vertical-google-*.html 头部有说明）；真机复验仍以 ego 代理出口为准。
// ───────────────────── 谷歌图片（0.41.89 · 2026-12-21 真机落盘 udm=2） ─────────────────────
// 真机证据（evidence/2026-12-21/img-probe/udm2.html，headless Edge 经本地 HTTP 代理 30987 抓
// google.com/search?q=DeepSeek+Harness&udm=2&hl=en，2,078,207 字节）：100 张 `div.vEWxFf` 卡，
// 每张都带 `data-docid` 与 `data-lpage`（100/100 为绝对 http(s)、0 个 google 域）——data-lpage 就是
// 源页地址；标题在 `img.HsbbGb[alt]`（100/100 非空）。`a[href]` 是 /goto?url=… 不透明壳，不取。
// 缩略图 img[src] 只有 12/100 是 https（encrypted-tbn0.gstatic.com），其余是 data: 懒加载占位——
// 不是真图 URL，不拿来当结果。所以行 = 唯一源页（同页多图只留首条）+ alt 文案；不点预览、不猜链。
export function extractGoogleImageRows(html: string): RowResult[] {
  if (!html) return [];
  const $ = cheerio.load(html);
  $("script, style, noscript, template").remove();
  const out: RowResult[] = [];
  const seen = new Set<string>();
  $("div.vEWxFf").each((_, el) => {
    const $card = $(el);
    const url = isUsableGoogleTarget(String($card.attr("data-lpage") ?? ""), "https://www.google.com/");
    if (!url || seen.has(url)) return;
    const $img = $card.find("img.HsbbGb").first();
    const altSrc = $img.length > 0 ? $img.attr("alt") : $card.find("img[alt]").first().attr("alt");
    const title = String(altSrc ?? "").replace(/\s+/g, " ").trim();
    if (!title) return;
    seen.add(url);
    out.push({ url, kind: "web", title: title.slice(0, 200) });
  });
  return out;
}


function isUsableGoogleTarget(raw: string, base: string): string {
  const value = String(raw ?? "").trim();
  if (!/^https?:\/\//i.test(value)) return "";
  try {
    const u = new URL(value, base);
    const host = u.hostname.toLowerCase();
    // 跳转壳 / 谷歌自有聚合页不收：真链必须在卡片属性里就已经是目标站。
    if (/(^|\.)google\.(com|com\.[a-z]{2}|[a-z]{2})$/i.test(host)) return "";
    return u.toString();
  } catch {
    return "";
  }
}

function googleCardPublisher($: any, card: any): string {
  return String($(card).attr("data-pubr") ?? "").replace(/\s+/g, " ").trim();
}

/** 谷歌视频（udm=vids）行抽取：真链取卡片 data-curl → data-surl（都必须是绝对 http(s) 且非 google 域）。 */
export function extractGoogleVideoRows(html: string): RowResult[] {
  if (!html) return [];
  const $ = cheerio.load(html);
  $("script, style, noscript, template").remove();
  const out: RowResult[] = [];
  const seen = new Set<string>();
  let cards = $("div.PmEWq.wHYlTd[data-curl], div.PmEWq.wHYlTd[data-surl]");
  if (cards.length === 0) cards = $("div[data-pubr][data-curl], div[data-pubr][data-surl]");
  if (cards.length === 0) cards = $("[data-curl]:has(h3), [data-surl]:has(h3)");
  cards.each((_, el) => {
    const $card = $(el);
    const title = String($card.find("h3").first().text() ?? "").replace(/\s+/g, " ").trim();
    if (!title) return;
    const publisher = googleCardPublisher($, el);
    const url =
      isUsableGoogleTarget(String($card.attr("data-curl") ?? ""), "https://www.google.com/") ||
      isUsableGoogleTarget(String($card.attr("data-surl") ?? ""), "https://www.google.com/");
    if (!url || seen.has(url)) return;
    seen.add(url);
    out.push({ url, kind: "web", title: title.slice(0, 200), ...(publisher ? { snippet: publisher.slice(0, 120) } : {}) });
  });
  return out;
}

/** 谷歌短视频（udm=39）行抽取：真链 = https://www.youtube.com/shorts/<data-vid>；标题去掉开头时长与结尾「来源 · 作者」。 */
export function extractGoogleShortsRows(html: string): RowResult[] {
  if (!html) return [];
  const $ = cheerio.load(html);
  $("script, style, noscript, template").remove();
  const out: RowResult[] = [];
  const seen = new Set<string>();
  $("div.WVV5ke[data-vid], div[data-vid][data-curl], div[data-vid][data-surl]").each((_, el) => {
    const $card = $(el);
    const vid = String($card.attr("data-vid") ?? "").trim();
    const url = /^[A-Za-z0-9_-]{6,}$/.test(vid)
      ? `https://www.youtube.com/shorts/${vid}`
      : isUsableGoogleTarget(String($card.attr("data-curl") ?? ""), "https://www.google.com/") ||
        isUsableGoogleTarget(String($card.attr("data-surl") ?? ""), "https://www.google.com/");
    if (!url || seen.has(url)) return;
    seen.add(url);
    // 2026-12-21 三十轮真机 DOM 校准（headless Edge 经 http 代理 30987 抓 udm=39，8 卡）：
    //   标题在卡片内 `[role="heading"] span.Yt787`（aria-level=3），干净独立；
    //   发布信息在 `span.E51IV`，文本为「YouTube · 作者名」；卡片 aria-label 为「<标题> by <作者> on YouTube. Play on Google. <时长>」。
    //   整卡 innerText 把时长/标题/来源/作者/日期全粘在一起（"0:57DeepSeek …YouTube · Mehedi Hasa"），所以优先取标题节点。
    const heading = $card.find('[role="heading"] span.Yt787').first();
    let title = String((heading.length > 0 ? heading : $card.find('[role="heading"]').first()).text() ?? "").replace(/\s+/g, " ").trim();
    let publisher = String($card.find("span.E51IV").first().text() ?? "").replace(/\s+/g, " ").trim();
    if (!title) {
      // 旧版/降级 DOM（无 heading 节点）：整卡文本兜底。时长与标题之间可能没有空格（真机即如此），用 \s* 并锚定开头。
      title = String($card.text() ?? "").replace(/\s+/g, " ").trim();
      title = title.replace(/^\d{1,2}:\d{2}(?::\d{2})?\s*/, "");
      title = title.replace(/\s+[·•]\s+[^·•]+$/, "").trim();
    }
    if (!title) return;
    if (!publisher) {
      // 真机 data-pubr 只有来源（YouTube），作者在 aria-label 的「 by <作者> on YouTube.」里。
      const aria = String($card.find("[aria-label]").first().attr("aria-label") ?? "").trim();
      const m = /^[\s\S]+?\s+by\s+(.+?)\s+on\s+[A-Za-z0-9 .&-]+?\.\s/.exec(aria);
      const by = googleCardPublisher($, el);
      publisher = [by || "YouTube", m ? m[1].trim() : ""].filter(Boolean).join(" · ");
    }
    out.push({ url, kind: "web", title: title.slice(0, 200), ...(publisher ? { snippet: publisher.slice(0, 120) } : {}) });
  });
  return out;
}

