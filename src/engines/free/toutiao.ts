// 头条搜索（0.37.0）：免 key HTML SERP，默认关、network=cn（入 NEVER_PROXY 硬闸）。
// 结果内嵌在 JSON island 里：title 与 article_url 的相对顺序**两种都有**（正序 / 反序），
// 所以用「每个 article_url 向前找最近 title」+「每个 title 向后找最近 article_url」双扫补齐。
import { fetchHtml, uniqueSources, TOUTIAO_URL } from "../common";

function unescapeJson(value: string): string {
  try {
    return JSON.parse('"' + value.replace(/"/g, '\\"') + '"');
  } catch {
    return value.replace(/\\"/g, '"').replace(/\\\\/g, "\\");
  }
}

const TITLE_RE = /"title"\s*:\s*"((?:[^"\\]|\\.)*)"/g;
const URL_RE = /"article_url"\s*:\s*"((?:[^"\\]|\\.)*)"/g;

export function extractToutiao(html: string) {
  const source = String(html ?? "");
  const pairs: { title: string; url: string }[] = [];
  const seen = new Set<string>();
  const titles: { index: number; value: string }[] = [];
  const urls: { index: number; value: string }[] = [];
  let match: RegExpExecArray | null;
  TITLE_RE.lastIndex = 0;
  while ((match = TITLE_RE.exec(source))) titles.push({ index: match.index, value: unescapeJson(match[1]) });
  URL_RE.lastIndex = 0;
  while ((match = URL_RE.exec(source))) urls.push({ index: match.index, value: unescapeJson(match[1]) });
  const nearestBefore = (list: { index: number; value: string }[], index: number) => {
    let best = null;
    for (const item of list) {
      if (item.index < index && (!best || item.index > best.index)) best = item;
    }
    return best;
  };
  const nearestAfter = (list: { index: number; value: string }[], index: number) => {
    let best = null;
    for (const item of list) {
      if (item.index > index && (!best || item.index < best.index)) best = item;
    }
    return best;
  };
  // 反序扫：article_url 在前，title 在后 / 正序扫：title 在前，article_url 在后
  for (const url of urls) {
    const title = nearestBefore(titles, url.index) ?? nearestAfter(titles, url.index);
    if (!title) continue;
    const key = url.value + "|" + title.value;
    if (seen.has(key)) continue;
    seen.add(key);
    pairs.push({ url: url.value, title: title.value });
  }
  return pairs.filter((pair) => /^https?:\/\//.test(pair.url));
}

export async function searchToutiao(query, maxResults, options, signal?) {
  const url = TOUTIAO_URL + "?keyword=" + encodeURIComponent(query);
  const html = await fetchHtml(url, signal);
  const pairs = extractToutiao(html);
  const sources = pairs.map((pair) => ({ url: pair.url, title: pair.title }));
  return { sources: uniqueSources(sources, maxResults ?? 10), truncated: false };
}
