// 平台搜索族（GitHub/V2EX/Bilibili/Reddit/HN/SO/Wikipedia/npm，rc.4 逐字搬移）
// AUTO-EXTRACT rc.4：正文自 src/index.js 逐字搬移，除加 export/尾部 setter 外未改动。
// 段 2 rc.6：海外平台（wikipedia/v2ex/reddit）直连被境，global fetch 不吃代理 → 改用 httpsViaProxy 隧道原语（按引擎出口）。
import { USER_AGENT, parseProxy } from "../common";
import { stripTags } from "../../util/text";
import { searchYoutube, searchVimeo } from "./video";
import { httpsViaProxy } from "../../util/http";

//#region platform search (GitHub / V2EX / Bilibili / Reddit / HN / StackOverflow / Wikipedia / npm)
export const PLATFORMS = {
  github: { name: "GitHub" },
  v2ex: { name: "V2EX" },
  bilibili: { name: "Bilibili" },
  reddit: { name: "Reddit" },
  hn: { name: "Hacker News" },
  stackoverflow: { name: "Stack Overflow" },
  wikipedia: { name: "Wikipedia" },
  npm: { name: "npm" },
  youtube: { name: "YouTube" },
  vimeo: { name: "Vimeo" },
};

// 段 2 rc.6：平台族默认出口表（11-30 实测，tmp/probe/platform-egress.tsv）。
// wikipedia/v2ex/reddit 直连 000（被境）→ proxy；github/hn/npm/stackoverflow 直连 200 → 保持 direct；
// bilibili 国内 412 是 cookie 门槛非境（段 4）→ direct。未列入的均默认 direct。
export const PLATFORM_DEFAULT_EGRESS: Record<string, string> = { wikipedia: "proxy", v2ex: "proxy", reddit: "proxy" };

// 按平台与 cfg 解析代理：cfg.platformEgress 显式项优先 → PLATFORM_DEFAULT_EGRESS 兜底 → 否则 direct；
// 只有判定为 proxy 且 httpsProxy 已配才返回 {host,port}，否则 null（走 global fetch）。
export function resolvePlatformEgress(cfg: any, platform: string): { host: string; port: number } | null {
  // 0.41.85（R8 / task_8.2）：地区=出口。cn（direct）→ 平台请求不走代理；global（proxy）→ 必须代理，
  // 候选只有 httpsProxy（平台层沿用原口径）；缺了由 platformFetch 抛 egress-unavailable，不落回直连。
  const region = cfg?.regionEgress === "proxy" ? "proxy" : cfg?.regionEgress === "direct" ? "direct" : "";
  if (region === "direct") return null;
  if (region === "proxy") return parseProxy(cfg?.httpsProxy);
  const table = cfg?.platformEgress;
  const explicit = table && typeof table === "object" && platform in table ? String(table[platform]) : "";
  const mode = explicit || PLATFORM_DEFAULT_EGRESS[platform] || "direct";
  if (mode !== "proxy") return null;
  return parseProxy(cfg?.httpsProxy);
}

// 平台取数封装：有代理→ httpsViaProxy（包装成 fetch-like 保留 .ok/.status/.json()/.text()）；无→ global fetch。
async function platformFetch(url: string, init: any, cfg: any, platform: string): Promise<any> {
  const proxy = resolvePlatformEgress(cfg, platform);
  if (cfg?.regionEgress === "proxy" && !proxy) {
    // R8：network=global 必须走外部出口；平台层拿不到代理就报错，绝不静默直连。
    throw new Error(`egress-unavailable: network=global requires a proxy for platform "${platform}" but httpsProxy is not configured`);
  }
  if (proxy) {
    const r = await httpsViaProxy(url, proxy, { headers: init?.headers, signal: init?.signal, timeoutMs: 14000 });
    return {
      ok: r.ok, status: r.status, url: r.finalUrl,
      async json() { return JSON.parse(r.text); },
      async text() { return r.text; },
    };
  }
  return fetch(url, init);
}

export async function searchGithub(query, maxResults, signal?, cfg?) {
  const response = await platformFetch(
    `https://api.github.com/search/repositories?q=${encodeURIComponent(query)}&per_page=${maxResults ?? 5}`,
    {
      headers: { "user-agent": USER_AGENT, accept: "application/vnd.github+json" },
      ...(signal !== undefined ? { signal } : {}),
    },
    cfg, "github",
  );
  if (!response.ok) throw new Error(`GitHub API error (HTTP ${response.status})`);
  const data = await response.json();
  return {
    sources: (data.items ?? []).map((item) => ({
      url: item.html_url,
      title: item.full_name ?? item.name,
      snippet: `${item.description ?? ""}${item.stargazers_count ? ` ⭐${item.stargazers_count}` : ""}`.trim(),
    })),
    truncated: false,
  };
}

export async function searchV2ex(query, maxResults, signal?, cfg?) {
  const response = await platformFetch("https://www.v2ex.com/api/topics/hot.json", {
    headers: { "user-agent": USER_AGENT },
    ...(signal !== undefined ? { signal } : {}),
  }, cfg, "v2ex");
  if (!response.ok) throw new Error(`V2EX API error (HTTP ${response.status})`);
  const topics = await response.json();
  const q = query.toLowerCase();
  const matched = Array.isArray(topics)
    ? topics.filter((t) => (t.title ?? "").toLowerCase().includes(q) || (t.content ?? "").toLowerCase().includes(q))
    : [];
  return {
    sources: matched.slice(0, maxResults ?? 5).map((t) => ({
      url: `https://www.v2ex.com/t/${t.id}`,
      title: t.title,
      ...(t.content ? { snippet: String(t.content).slice(0, 200) } : {}),
    })),
    truncated: false,
  };
}

export async function searchBilibili(query, maxResults, signal?, cfg?) {
  const response = await platformFetch(
    `https://api.bilibili.com/x/web-interface/search/all/v2?keyword=${encodeURIComponent(query)}`,
    {
      headers: { "user-agent": USER_AGENT, referer: "https://www.bilibili.com" },
      ...(signal !== undefined ? { signal } : {}),
    },
    cfg, "bilibili",
  );
  if (!response.ok) throw new Error(`Bilibili API error (HTTP ${response.status})`);
  const data = await response.json();
  if (data.code !== 0) throw new Error(`Bilibili API error: ${data.message ?? data.code}`);
  const sources = [];
  for (const section of data.data?.result ?? []) {
    for (const item of section.data ?? []) {
      if (!item.arcurl) continue;
      sources.push({
        url: item.arcurl,
        title: item.title ? String(item.title).replace(/<[^>]+>/g, "") : item.bvid,
        ...(item.desc ? { snippet: String(item.desc).slice(0, 200) } : {}),
      });
      if (sources.length >= (maxResults ?? 5)) break;
    }
    if (sources.length >= (maxResults ?? 5)) break;
  }
  return { sources, truncated: false };
}

export async function searchReddit(query, maxResults, signal?, cfg?) {
  const response = await platformFetch(
    `https://old.reddit.com/search.json?q=${encodeURIComponent(query)}&limit=${maxResults ?? 5}&sort=relevance`,
    {
      headers: {
        "user-agent": `${USER_AGENT} (dsh-union-search; contact: github.com/drscrewdriver)`,
        accept: "application/json",
      },
      ...(signal !== undefined ? { signal } : {}),
    },
    cfg, "reddit",
  );
  if (!response.ok) throw new Error(`Reddit API error (HTTP ${response.status})`);
  const data = await response.json();
  return {
    sources: (data.data?.children ?? [])
      .map((c) => c.data)
      .filter((p) => p && p.url)
      .map((p) => ({
        url: p.url,
        title: p.title ?? "",
        ...(p.selftext ? { snippet: String(p.selftext).slice(0, 200) } : {}),
      })),
    truncated: false,
  };
}

export async function searchHackerNews(query, maxResults, signal?, cfg?) {
  const response = await platformFetch(
    `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(query)}&hitsPerPage=${maxResults ?? 5}`,
    {
      headers: { "user-agent": USER_AGENT, accept: "application/json" },
      ...(signal !== undefined ? { signal } : {}),
    },
    cfg, "hn",
  );
  if (!response.ok) throw new Error(`Hacker News API error (HTTP ${response.status})`);
  const data = await response.json();
  return {
    sources: (data.hits ?? [])
      .filter((h) => h.title || h.story_title)
      .map((h) => ({
        // 有外链用外链，纯讨论帖用 HN 讨论页
        url: h.url ?? `https://news.ycombinator.com/item?id=${h.objectID}`,
        title: h.title ?? h.story_title,
        ...((h.points !== undefined && h.points !== null) || (h.num_comments !== undefined && h.num_comments !== null)
          ? { snippet: `HN discussion · ${h.points ?? 0} points · ${h.num_comments ?? 0} comments` }
          : {}),
      })),
    truncated: false,
  };
}

export async function searchStackOverflow(query, maxResults, signal?, cfg?) {
  const response = await platformFetch(
    `https://api.stackexchange.com/2.3/search/advanced?order=desc&sort=relevance&q=${encodeURIComponent(query)}&site=stackoverflow&pagesize=${maxResults ?? 5}&filter=!nNPvSNVZJS`,
    {
      headers: { "user-agent": USER_AGENT, accept: "application/json" },
      ...(signal !== undefined ? { signal } : {}),
    },
    cfg, "stackoverflow",
  );
  if (!response.ok) throw new Error(`Stack Exchange API error (HTTP ${response.status})`);
  const data = await response.json();
  if (data.error_message) throw new Error(`Stack Exchange API error: ${data.error_message}`);
  return {
    sources: (data.items ?? []).map((it) => ({
      url: it.link,
      title: it.title,
      ...(it.score !== undefined || it.answer_count !== undefined
        ? { snippet: `${it.is_answered ? "✓ answered" : "unanswered"} · score ${it.score ?? 0} · ${it.answer_count ?? 0} answers` }
        : {}),
    })),
    truncated: false,
  };
}

export async function searchWikipedia(query, maxResults, signal, lang, cfg?) {
  const host = lang === "en" ? "en.wikipedia.org" : "zh.wikipedia.org";
  const response = await platformFetch(
    `https://${host}/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&format=json&srlimit=${maxResults ?? 5}`,
    {
      headers: { "user-agent": USER_AGENT, accept: "application/json" },
      ...(signal !== undefined ? { signal } : {}),
    },
    cfg, "wikipedia",
  );
  if (!response.ok) throw new Error(`Wikipedia API error (HTTP ${response.status})`);
  const data = await response.json();
  return {
    sources: (data.query?.search ?? []).map((s) => ({
      url: `https://${host}/wiki/${encodeURIComponent(String(s.title).replace(/ /g, "_"))}`,
      title: s.title,
      // snippet 含 <span class="searchmatch"> 高亮标签，剥掉
      ...(s.snippet ? { snippet: stripTags(s.snippet).slice(0, 200) } : {}),
    })),
    truncated: false,
  };
}

export async function searchNpm(query, maxResults, signal?, cfg?) {
  const response = await platformFetch(
    `https://registry.npmjs.com/-/v1/search?text=${encodeURIComponent(query)}&size=${maxResults ?? 5}`,
    {
      headers: { "user-agent": USER_AGENT, accept: "application/json" },
      ...(signal !== undefined ? { signal } : {}),
    },
    cfg, "npm",
  );
  if (!response.ok) throw new Error(`npm registry API error (HTTP ${response.status})`);
  const data = await response.json();
  return {
    sources: (data.objects ?? [])
      .map((o) => o.package)
      .filter((p) => p && p.name)
      .map((p) => ({
        url: p.links?.npm ?? `https://www.npmjs.com/package/${p.name}`,
        title: p.name,
        ...((p.description || p.version)
          ? { snippet: `v${p.version ?? "?"}${p.description ? ` — ${String(p.description).slice(0, 160)}` : ""}` }
          : {}),
      })),
    truncated: false,
  };
}

export async function searchPlatform(platform, query, maxResults, signal, lang, cfg?) {
  switch (platform) {
    case "github":
      return searchGithub(query, maxResults, signal, cfg);
    case "v2ex":
      return searchV2ex(query, maxResults, signal, cfg);
    case "bilibili":
      return searchBilibili(query, maxResults, signal, cfg);
    case "reddit":
      return searchReddit(query, maxResults, signal, cfg);
    case "hn":
      return searchHackerNews(query, maxResults, signal, cfg);
    case "stackoverflow":
      return searchStackOverflow(query, maxResults, signal, cfg);
    case "wikipedia":
      return searchWikipedia(query, maxResults, signal, lang, cfg);
    case "npm":
      return searchNpm(query, maxResults, signal, cfg);
    case "youtube":
      return searchYoutube(query, maxResults, signal);
    case "vimeo":
      return searchVimeo(query, maxResults, signal);
    default:
      throw new Error(`unknown platform: ${platform}`);
  }
}
//#endregion
