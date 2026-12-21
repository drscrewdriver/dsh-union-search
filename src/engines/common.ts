// 引擎共用面（0.17.0-rc.4 自 index.js 逐字搬移）：端点常量 + 语言档案 + ALPN HTML 抓取链
// AUTO-EXTRACT rc.4：正文自 src/index.js 逐字搬移，除加 export/尾部 setter 外未改动。
import { httpsFetchText, httpsViaProxy, withProxyFallback, type ProxyTarget } from "../util/http";
import { parseProxyEndpoint, getActiveFollow } from "../proxy-follow";

export const DDG_HTML_URL = "https://html.duckduckgo.com/html/";
export const DDG_LITE_URL = "https://lite.duckduckgo.com/lite/";
export const BING_URL = "https://www.bing.com/search";
export const TAVILY_URL = "https://api.tavily.com/search";
export const FIRECRAWL_URL = "https://api.firecrawl.dev/v2/search";
export const PARALLEL_URL = "https://api.parallel.ai/v1/search";
export const PARALLEL_MCP_URL = "https://search.parallel.ai/mcp";
export const KEENABLE_URL = "https://api.keenable.ai/v1/search";
export const KEENABLE_MCP_URL = "https://api.keenable.ai/mcp";
export const SERPBASE_URL = "https://api.serpbase.dev/google/search";
export const SERPLY_URL = "https://api.serply.io/v1/search";
export const YOUCOM_URL = "https://ydc-index.io/v1/search";
export const DOUBAO_SEARCH_URL = "https://open.feedcoopapi.com/search_api/web_search";
export const ZHIHU_MCP_URL = "https://developer.zhihu.com/api/mcp/v1";
// 国产 LLM 专用 REST 搜索（均需各自 API Key，纯 fetch，仿 Tavily）
export const ZHIPU_SEARCH_URL = "https://open.bigmodel.cn/api/paas/v4/web_search";
export const BOCHA_SEARCH_URL = "https://api.bochaai.com/v1/web-search";
export const METASO_SEARCH_URL = "https://metaso.cn/api/v1/search";
// 0.25.0-0.38.0 引擎阶梯：新增端点常量（每条都带来源注释，避免半年后无人知道出处）
export const DegoogPath = "/api/search"; // degoog 实例统一路径（https://host 与 https://host/api 都归一到它）
export const BRAVE_API_URL = "https://api.search.brave.com/res/v1/web/search";
export const SERPER_URL = "https://google.serper.dev/search";
export const OUTCRAWL_URL = "https://api.outcrawl.ai/v1/search";
export const GOOGLE_CSE_URL = "https://www.googleapis.com/customsearch/v1";
export const YANDEX_API_URL = "https://searchapi.api.cloud.yandex.net/v2/web/search";
export const YUANBAO_URL = "https://api.wsa.cloud.tencent.com/SearchPro";
export const SPECSTREAM_URL = "https://api.specstream.ai/v1/web-search";
export const TAPLINE_URL = "https://api.tapline.sh/v1/brave-search/search";
export const TINYFISH_URL = "https://api.search.tinyfish.ai";
export const JINA_URL = "https://s.jina.ai/";
export const WECHAT_URL = "https://wx.sogou.com/weixin";
export const TOUTIAO_URL = "https://so.toutiao.com/search";
// 0.40.0：外源对齐（free-search-mcp engines-serp 的同名免 key 通道）。全部免 key，不带凭据。
export const YAHOO_URL = "https://search.yahoo.com/search";
export const YAHOOJP_URL = "https://search.yahoo.co.jp/search";
export const SEZNAM_URL = "https://search.seznam.cz/";
export const NAVER_URL = "https://search.naver.com/search.naver";
export const DAUM_URL = "https://search.daum.net/search";
export const BILIBILI_URL = "https://api.bilibili.com/x/web-interface/search/all/v2";
export const GOOGLENEWS_URL = "https://news.google.com/rss/search";
export const MWMBL_URL = "https://api.mwmbl.org/api/v1/search/";
// 0.40.0 · 垂直档：搜狗视频（v.sogou.com/v，原始 HTML 即含 short-video-item 卡，/vc/np 链接小写 base32 可解真链）
export const SOGOU_VIDEO_URL = "https://v.sogou.com/v";
// 360 网页（段 1 · rc.1 国内直连）
export const SO360_WEB_URL = "https://www.so.com/s";
export const SO360_BAIKE_URL = "https://baike.so.com/search/";
export const SO360_IMAGE_URL = "https://image.so.com/j";
export const SO360_NEWS_URL = "https://news.so.com/ns";
// Grok X 搜索：xAI Responses API（与 searchOpenai 同构），仅显式选中时使用
export const XAI_RESPONSES_URL = "https://api.x.ai/v1/responses";
export const GROK_DEFAULT_MODEL = "grok-4.2";
export const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";
export const ACCEPT_LANG = "zh-CN,zh;q=0.9,en;q=0.8";

// 语言 → Bing 本地化档案：{ market, acceptLang }。
// lang 字段（设置页可切换）驱动 Bing 的 mkt + Accept-Language，让非中文用户
// 也能拿到本地化结果（俄语搜俄文等）。bingMarket 显式设置时优先于映射。
export const LANG_PROFILES = {
  zh: { market: "zh-CN", acceptLang: "zh-CN,zh;q=0.9,en;q=0.8" },
  en: { market: "en-US", acceptLang: "en-US,en;q=0.9" },
  ru: { market: "ru-RU", acceptLang: "ru-RU,ru;q=0.9,en;q=0.8" },
  ja: { market: "ja-JP", acceptLang: "ja-JP,ja;q=0.9,en;q=0.8" },
  de: { market: "de-DE", acceptLang: "de-DE,de;q=0.9,en;q=0.8" },
  fr: { market: "fr-FR", acceptLang: "fr-FR,fr;q=0.9,en;q=0.8" },
  es: { market: "es-ES", acceptLang: "es-ES,es;q=0.9,en;q=0.8" },
  ko: { market: "ko-KR", acceptLang: "ko-KR,ko;q=0.9,en;q=0.8" },
};
// market → 语言（bingMarket 显式设置时反推 accept-language，避免中文优先 header 污染）
export const MARKET_TO_LANG = {
  "zh-CN": "zh-CN,zh;q=0.9,en;q=0.8",
  "zh-TW": "zh-TW,zh;q=0.9,en;q=0.8",
  "en-US": "en-US,en;q=0.9",
  "en-GB": "en-GB,en;q=0.9",
  "ru-RU": "ru-RU,ru;q=0.9,en;q=0.8",
  "ja-JP": "ja-JP,ja;q=0.9,en;q=0.8",
  "de-DE": "de-DE,de;q=0.9,en;q=0.8",
  "fr-FR": "fr-FR,fr;q=0.9,en;q=0.8",
  "es-ES": "es-ES,es;q=0.9,en;q=0.8",
  "ko-KR": "ko-KR,ko;q=0.9,en;q=0.8",
};
export function uniqueSources(sources, limit) {
  const seen = new Set();
  const out = [];
  for (const s of sources) {
    if (s.url && !seen.has(s.url)) {
      seen.add(s.url);
      out.push(s);
    }
    if (out.length >= limit) break;
  }
  return out;
}

// 段 1 rc.5 国内 bot-wall 判据（R1：按跳转目标域名判而非文案，服务端风控随时可能改文案）。
// 命中任一签名即视为风控墙，抛出的消息含 "captcha"，classifyFailure 归 bot-wall（60s 冷却）。
export const DOMESTIC_BOT_WALL_URL = /bioc-static\.cdn\.bcebos\.com|\/pages\/ds_svcp|\/captcha\/|wappass|seccaptcha|\/antip=|risk\/verify/i;
export const DOMESTIC_BOT_WALL_BODY = /ds_svcp|bioc-static\.cdn\.bcebos\.com|请完成安全验证|安全验证|人机验证|访问验证|百度安全验证|captcha/i;
// 段 5 rc.1（bcdp obscura 实测 run3）：百度安全验证中间页的**标题**是最后一道可判据。
// 落点是 bioc-static.cdn.bcebos.com/pages/ds_svcp.html 时 URL 已能命中，但
// 该中间页也可能挂在带 backurl 的其它域名下——那一档只有 <title>百度安全验证</title>
// 是稳定的（正文里没有常规关键词，findings §3 run3）。
export const DOMESTIC_BOT_WALL_TITLE = /百度安全验证|安全验证|人机验证|访问验证|验证码|captcha/i;

/** 抽 <title>…</title>（截断防超长 body 回溯）。空 = 没有标题。 */
function titleOf(html: string): string {
  const m = /<title[^>]*>([\s\S]{0,200}?)<\/title>/i.exec(html.slice(0, 20000));
  return (m?.[1] ?? "").replace(/\s+/g, " ").trim();
}
// 返回命中的引擎名（"baidu"/"sogou"/"generic"）用于错误文案；未命中返回 null。
// 主判据是落点 URL，正文签名仅在 baidu/sogou 宿主上作兵底，避免误伤 360 等其它引擎。
export function detectDomesticBotWall(finalUrl?: string, html?: string): string | null {
  const u = String(finalUrl ?? "");
  const host = (/^[a-z]+:\/\/([^/]+)/i.exec(u)?.[1] ?? u).toLowerCase();
  const isBaidu = /(^|\.)baidu\.com$|bcebos\.com|baidubce/i.test(host) || /baidu/i.test(u);
  const isSogou = /(^|\.)sogou\.com$/i.test(host) || /sogou/i.test(u);
  if (DOMESTIC_BOT_WALL_URL.test(u)) {
    if (/bioc-static\.cdn\.bcebos\.com|\/pages\/ds_svcp|seccaptcha|wappass/i.test(u) || isBaidu) return "baidu";
    if (/\/captcha\/|\/antip=|risk\/verify/i.test(u) || isSogou) return "sogou";
    return "generic";
  }
  const body = String(html ?? "");
  // 标题判据放在正文之前：中间页的正文是渲染脚本，标题才是那句「百度安全验证」。
  const title = titleOf(body);
  if (title !== "" && DOMESTIC_BOT_WALL_TITLE.test(title)) {
    if (isBaidu) return "baidu";
    if (isSogou) return "sogou";
    return "generic";
  }
  if ((isBaidu || isSogou) && DOMESTIC_BOT_WALL_BODY.test(body.slice(0, 6000))) {
    return isBaidu ? "baidu" : "sogou";
  }
  return null;
}

// 段 2 rc.2：解析 `host:port` 代理地址（可含 proto:// 前缀、user@ 段与 socks 协议），非法/空 → null。
// 0.24.8：解析本体搬进 proxy-follow.ts（要和「跟随 cdp」共用同一套协议识别），这里保留旧签名
// 给既有调用方（parseProxy 的返回只带 host/port，协议信息由 resolveEgress 另给）。
export function parseProxy(raw?: string): ProxyTarget | null {
  const entry = parseProxyEndpoint(raw);
  if (!entry) return null;
  return {
    host: entry.host,
    port: entry.port,
    ...(entry.scheme === "http" ? {} : { scheme: entry.scheme }),
    ...(entry.username === undefined ? {} : { username: entry.username }),
    ...(entry.password === undefined ? {} : { password: entry.password }),
  };
}

// 国内引擎硬闸：即便 engineEgress 被误标 proxy 也不走代理（防百度经代理 ECONNRESET 回归）。
export const NEVER_PROXY_ENGINES = ["baidu", "so360", "so360-baike", "so360-image", "so360-news",
  // 0.31.0/0.36.0/0.37.0：国产档一律直连（走代理反而更慢且易触发风控）
  "yuanbao", "wechat", "toutiao",
  // 0.40.0 · Phase 3b：csdn / so_51cto 是 cn 站，直连即可（代理反而触发风控）
  "csdn", "so_51cto"];
// 段 2 rc.4：出口默认表（保守值，用户 engineEgress 显式项优先）：直连不通、代理可用的免费引擎默认走 proxy。
// google/startpage 非 HTTP 档引擎（需浏览器，归段 4）；searxng 走自身实例路径，不列入。
export const DEFAULT_EGRESS = { ddg: "proxy", "ddg-lite": "proxy",
  // 0.40.0：外源对齐的外网档——有代理就默认走代理（国内直连这些站是硬超时，不是慢）
  yahoo: "proxy", yahoojp: "proxy", daum: "proxy", seznam: "proxy", naver: "proxy", googlenews: "proxy",
  // 0.40.0 · Phase 3b：维基 wiki 档直连被境（本机 000），有代理默认走代理（同 platform 族 wikipedia=proxy）
  wikipedia: "proxy" };
// 依 engineEgress（显式）→ DEFAULT_EGRESS（兜底）+ 代理候选决定某引擎出口。
// 0.24.8：不再只看 httpsProxy——候选由 proxy-follow 的跟随状态给出（cdp 优先、本插件兜底）。
// 返回 {proxy}（单条，兼容旧调用方）与 {proxies}（有序候选，供回退环用）；undefined = 直连。
// 0.41.85（R8 / task_8.2）：地区=出口。provider.search 在调用方显式给出 slot/network 时把
// regionEgress: "direct" | "proxy" 写进本次请求的配置副本：
//   · "direct"（network=cn）→ 一律直连（忽略 engineEgress 的 proxy 写入）；
//   · "proxy"（network=global）→ 一律走代理（NEVER_PROXY_ENGINES 的国内硬闸仍优先，但那些引擎都标 cn，
//     根本不会进 global 候选）；没有代理候选时返回 undefined，由调用方的 egress-unavailable 预检拦截，
//     不会落到直连。
export function regionEgressMode(cfg: any): "direct" | "proxy" | undefined {
  const r = cfg?.regionEgress;
  return r === "direct" || r === "proxy" ? r : undefined;
}

// 本次可用的代理候选（HTTP 隧道口径）：跟随状态里的 cdp 候选优先，旧 httpsProxy 兜底。
// 只供 R8 的 global 出口预检使用——返回空数组就是「没有外部出口可用」。
export function httpProxyCandidates(cfg: any, follow?: { proxies: { raw?: string }[] } | null): ProxyTarget[] {
  const live = follow ?? getActiveFollow();
  const out: ProxyTarget[] = [];
  for (const item of Array.isArray(live?.proxies) ? live!.proxies : []) {
    const parsed = parseProxy(item?.raw);
    if (parsed) out.push(parsed);
  }
  if (out.length === 0) {
    const legacy = parseProxy(cfg?.httpsProxy);
    if (legacy) out.push(legacy);
  }
  return out;
}

export function resolveEgress(
  cfg: any,
  engine: string,
  follow?: { proxies: { raw?: string }[] } | null,
): { proxy?: ProxyTarget; proxies?: ProxyTarget[] } | undefined {
  const table = cfg?.engineEgress;
  const explicit = table && typeof table === "object" && engine in table ? String(table[engine]) : undefined;
  // 与浏览器层同一条归一化规则（0.23.0-rc.10）：用户手填 " Proxy " / "PROXY" 也算 proxy。
  let mode = String(explicit ?? DEFAULT_EGRESS[engine] ?? "direct").trim().toLowerCase();
  // 0.41.85（R8）：地区=出口覆盖表内默认（硬闸优先）。
  const region = regionEgressMode(cfg);
  if (region === "direct") mode = "direct";
  else if (region === "proxy" && !NEVER_PROXY_ENGINES.includes(engine)) mode = "proxy";
  if (mode !== "proxy") return undefined;
  if (NEVER_PROXY_ENGINES.includes(engine)) return undefined;
  const live = follow ?? getActiveFollow();
  const candidates: ProxyTarget[] = [];
  for (const item of Array.isArray(live?.proxies) ? live!.proxies : []) {
    const parsed = parseProxy(item?.raw);
    if (parsed) candidates.push(parsed);
  }
  if (candidates.length === 0) {
    // 跟随状态缺席（老调用方/单测）时退回旧口径：读本插件 httpsProxy。
    const legacy = parseProxy(cfg?.httpsProxy);
    if (legacy) candidates.push(legacy);
  }
  if (candidates.length === 0) return undefined;
  // R8：regionEgress="proxy"（显式 network=global）→ strict：fetchRaw 代理全挂时不回落直连。
  return { proxy: candidates[0], proxies: candidates, ...(region === "proxy" ? { strict: true } : {}) };
}

// ---- 段 5 · rc.2（egress Phase 2 / task_2.2）：浏览器层出口 ----
//
// 为什么与上面的 resolveEgress 分开：那个返回 {host,port}，交给**本进程**的 CONNECT 隧道
// （改完即热生效）；这里返回要原样塞给 **Chrome 的 --proxy-server**（进程级、冷启动生效）。
// 两个合并不会报错，只会安静地走错出口——这是最难查的一类问题。
//
// 槽粒度锁死 'direct' | 'proxy'：--proxy-server 是进程级参数，同一出口的引擎复用同一个槽，
// 换出口就换槽（dsh-browser-cdp 1.20.0 的实例池按槽复用/杀旧建新）。
export const NEVER_PROXY_BROWSER_ENGINES = ["baidu_browser", "so360_browser", "sogou_browser",
  // 0.41.4（改动 3c）：bing_browser 落 cn.bing.com（国内直连可达）。
  // 与百度/360 同理：经海外代理反而更容易拿到降级页/被重定向，硬闸直连。
  "bing_browser",
  // 0.41.85（2026-12-21）：6 个国内垂直浏览器档 —— 一律直连（经海外代理更易撞百度/搜狗风控）。
  "baidu_news_browser", "baidu_baike_browser", "baidu_image_browser", "baidu_video_browser",
  "sogou_news_browser", "so360_video_browser"];
/**
 * 外网浏览器档：默认走代理，落 'proxy' 槽，且**恒有头**（无头下这些站是超时/挑战，看不到窗口就没法过）。
 *
 * ⚠️ 0.23.0-rc.10 审计：原来这里还有 `brave_browser`，但它在本插件里**不是一个已注册引擎**
 * （BROWSER_PROVIDER_IDS 里没有它、ALL_ENGINES 里也没有），只在外网档/默认表里出现——
 * 典型的幽灵 id：谁按这张表写 UI 都会渲染出一个点了就报 unknown-engine 的开关。
 * brave 的真实状态写在 serp.ts 的 UNSUPPORTED_SERP_ENGINES（/go/v1 跟踪壳，真链不在 DOM）。
 */
export const OFFSHORE_BROWSER_ENGINES = ["brave_browser", "ecosia_browser", "mojeek_browser", "yandex_browser",
  // 0.24.10：Google（udm=14）属外网档，窗口形态先沿用档位默认；按引擎的形态开关在 0.24.11 落地。
  "google_browser",
  // 2026-12-04：HK 域与 .com 同为外网档（同一套代理/窗口策略），只是落点不同。
  "google_hk_browser",
  // 0.41.88（task_4.11）：谷歌视频 / 短视频垂直档同属外网档（默认代理 + 有头，network=global）。
  // 0.41.89：+ 谷歌图片垂直档（udm=2，同属外网档）。
  // 0.41.90：+ 谷歌资讯垂直档（tbm=nws，同属外网档）。
  "google_video_browser", "google_shorts_browser", "google_image_browser", "google_news_browser"];

/**
 * 浏览器实例的窗口形态（与 dsh-browser-cdp ≥1.22.0 的 `QuickSearchWindowMode` 同义）。
 *
 * 本插件不 import 那个包（服务面是结构契约，见 serp.ts 的 BrowserFetchService），
 * 所以这里重声明一次；两边取值范围必须保持一致，改了要一起改。
 */
export type BrowserWindowMode = "auto" | "headless" | "headed";
/** 浏览器层出口默认表（用户 browserEgress 显式项优先）。 */
export const DEFAULT_BROWSER_EGRESS: Record<string, string> = {
  brave_browser: "proxy",
  ecosia_browser: "proxy",
  mojeek_browser: "proxy",
  yandex_browser: "proxy",
  // 0.24.10：Google 是外网引擎——直连必然被墙，默认跟外网档一起走代理。
  google_browser: "proxy",
  // 2026-12-04：HK 域同理。
  google_hk_browser: "proxy",
  // 0.41.88（task_4.11）：谷歌视频 / 短视频垂直档同属外网档，默认走代理。
  google_video_browser: "proxy",
  google_shorts_browser: "proxy",
  // 0.41.89：谷歌图片垂直档同属外网档，默认走代理。
  google_image_browser: "proxy",
  // 0.41.90：谷歌资讯垂直档同属外网档，默认走代理。
  google_news_browser: "proxy",
};
/**
 * 解析某引擎的浏览器出口：{slotKey, proxy, headless}。
 *
 * 优先级：硬闸（国内三家）> browserEgress 显式项 > DEFAULT_BROWSER_EGRESS > 直连。
 * headless 按**档位**给（1.20.0-rc.13 起；1.22.0 起改为三态字符串）：
 *   · 外网浏览器档（OFFSHORE_BROWSER_ENGINES）= **有头**。依据是真机复测：无头下 yandex
 *     直接超时（人机验证探测根本跑不到，所以"撞墙再升级"这条链没有触发点），有头才 200。
 *   · 其它（国内档/未知）= **auto**：无头起步，撞墙由 transport 升级成可见窗口
 *     （1.22.0 之前的等价行为是布尔 `true`；`auto` 把它说清楚，并让调用方能区分
 *     「无头起步可升级」与「钉死无头」）。
 * 硬闸高于显式配置：国内引擎被误标 proxy 也不会生效（与 NEVER_PROXY_ENGINES 同构）。
 */
export function resolveBrowserEgress(cfg: any, engine: string): { slotKey: string; proxy: string; headless: BrowserWindowMode; note?: string } {
  const id = String(engine ?? "").trim().toLowerCase();
  // ⚠️ headless 由**档位**决定，与出口无关（0.23.0-rc.10 修正）。
  // 早前它写在「走代理」分支里，于是 `browserEgress: { yandex_browser: 'direct' }` 会让
  // yandex 变成无头——而无头下 yandex 是**超时**而不是 humanCheck，人连窗口都看不到就收到失败。
  // 档位规则（task_3.5：外网档有头、其余无头）不能被出口选择覆盖。
  const tierDefault: BrowserWindowMode = OFFSHORE_BROWSER_ENGINES.includes(id) ? "headed" : "auto";
  // 0.24.11（task_C.2）：按引擎的显式形态优先于档位默认。认不出的值不推翻默认，但留 note。
  const winPicked = readWindowMode(cfg?.browserWindowMode, id);
  const headless: BrowserWindowMode = winPicked.mode ?? tierDefault;
  const picked = readEgressMode(cfg?.browserEgress, id);
  // note 合并：出口的 note 与形态的 note 都要能看见（两者都可能解释「为什么行为和配置不符」）。
  const mergedNote = [picked.note, winPicked.note].filter(Boolean).join("; ") || undefined;
  // 所有出口都从 finish() 出：note 一旦产生就必须跟着结果走（含「被忽略的 mode +
  // 默认表生效」这种看起来正常的路径），否则「用户写了配置但行为不是他想的」仍然不可见。
  const finish = (slotKey: string, proxy: string, overrideNote?: string) => {
    // ⚠️ 0.24.11 复核后**不做**按引擎槽隔离（原 task_C.3 的判断是错的）：
    // cdp 的池是「同槽键 = 同一实例 + 同一 profile，代理值变了才杀旧建新」。
    // 也就是说**共享槽正是 cookie 跨引擎复用的载体**——登录一次，同槽的引擎都带着走。
    // 按引擎拆槽会让每个引擎各背一份 profile：内存翻倍，且每份都要重新登录一次。
    const note = overrideNote ?? mergedNote;
    return { slotKey, proxy, headless, ...(note ? { note } : {}) };
  };
  if (NEVER_PROXY_BROWSER_ENGINES.includes(id)) return finish("direct", "");
  // 0.41.85（R8）：地区=出口。cn → 直连（国内浏览器档本来也全在硬闸里）；global → 强制 proxy，
  // 忽略 browserEgress 显式写的 direct。代理候选为空时下面返回 direct + 空 proxy，由
  // browserEgressVerdict(must-proxy) 判 proxy-required，不会静默直连。
  const region = regionEgressMode(cfg);
  let mode = picked.mode ?? String(DEFAULT_BROWSER_EGRESS[id] ?? "direct");
  if (region === "direct") mode = "direct";
  else if (region === "proxy") mode = "proxy";
  if (mode !== "proxy") return finish("direct", "");
  // 0.24.8：浏览器档优先跟随 cdp 的候选（取第一条合法项），本插件 browserProxy 退为后备。
  // 只剥 userinfo——Chromium 的 --proxy-server 不吃凭据，带 @ 的值会被整条扔掉（见 checkBrowserProxy）。
  const followed = getActiveFollow();
  const followedRaw = followed && followed.proxies.length > 0 ? followed.proxies[0].raw : "";
  const raw = followedRaw !== ""
    ? followedRaw.replace(/^([\w+.-]+:\/\/)?[^@/]*@/, "$1")
    : typeof cfg?.browserProxy === "string" ? cfg.browserProxy.trim() : "";
  if (raw === "") return finish("direct", "");
  const checked = checkBrowserProxy(raw);
  // 拒绝时**不静默直连了事**：带 note，让面板/doctor 能解释「为什么配了还是直连」。
  // 直连仍是安全回落（一次搜不出结果 < 一条把凭据写进 argv 的进程）。
  if (checked.ok === false) return finish("direct", "", checked.note);
  return finish("proxy", checked.value);
}

// ---- 0.39.0-rc.5（Phase H / task_H.1）：代理需求三分层 ----
//
// 在此之前，「哪个引擎必须代理、哪个必须直连」只隐含在三张表的成员关系里：
// 读代码能推出来，但**推错了没有任何断言拦得住**（rc.10 的幽灵 id 就是这类事故）。
// 这里把语义写成三张可断言的表 + 一个纯分类函数；运行期行为**不变**——
// 真正的执行闸仍是 resolveBrowserEgress（硬闸 > 显式 > 默认表 > 直连）。
export type BrowserEgressTier = "must-proxy" | "must-direct" | "prefer-direct" | "unclassified";

/** 必须走代理：直连必然失败（DNS 污染 / IP 级封锁）。与 OFFSHORE_BROWSER_ENGINES 同源。 */
export const MUST_PROXY_BROWSER_ENGINES: readonly string[] = [...OFFSHORE_BROWSER_ENGINES];
/** 必须直连：走代理反而触发风控（百度滑块 / 360 / 搜狗）。与 NEVER_PROXY_BROWSER_ENGINES 同源。 */
export const MUST_DIRECT_BROWSER_ENGINES: readonly string[] = [...NEVER_PROXY_BROWSER_ENGINES];
/**
 * 直连可用、代理只是备选。**当前是空集**，这是实测结论而非遗漏：
 * yandex 实测直连可用（带 lang），但它在 DEFAULT_BROWSER_EGRESS 里被钉成 proxy；
 * 把它迁进这一层会**改变**默认出口——那属于 0.40 的行为变更，不是 rc.6「不改行为」的范围。
 * 保留这一层是为了让那次迁移只改一张表，而不是再写一遍分类逻辑。
 */
export const PREFER_DIRECT_BROWSER_ENGINES: readonly string[] = [];

/** 某引擎的代理需求档位。`sets` 可注入（单测 / 未来迁移用），缺省取上面三张表。 */
export function browserEgressTier(
  engine: string,
  sets: { mustProxy?: readonly string[]; mustDirect?: readonly string[]; preferDirect?: readonly string[] } = {},
): BrowserEgressTier {
  const id = String(engine ?? "").trim().toLowerCase();
  if (id === "") return "unclassified";
  const mustProxy = sets.mustProxy ?? MUST_PROXY_BROWSER_ENGINES;
  const mustDirect = sets.mustDirect ?? MUST_DIRECT_BROWSER_ENGINES;
  const preferDirect = sets.preferDirect ?? PREFER_DIRECT_BROWSER_ENGINES;
  if (mustProxy.includes(id)) return "must-proxy";
  if (mustDirect.includes(id)) return "must-direct";
  if (preferDirect.includes(id)) return "prefer-direct";
  return "unclassified";
}

export interface BrowserEgressVerdict {
  ok: boolean;
  tier: BrowserEgressTier;
  code?: "proxy-required" | "proxy-forbidden" | "proxy-suggested";
  message?: string;
}

/**
 * 出口配置的「诊断结论」（0.39.0-rc.5 / task_H.2）。
 *
 * 与 resolveBrowserEgress 的分工：那个只负责**算出**出口、从不抱怨；这里负责
 * 「配置与需求矛盾时说人话」。矛盾必须说出来，否则用户看到的只是「搜不出结果」：
 *   · must-proxy 没代理 → 直连必失败，报 proxy-required（不再静默直连后干等超时）；
 *   · must-direct 显式配了代理 → 硬闸会忽略它，报 proxy-forbidden（配了不生效最坑）；
 *   · prefer-direct 且这次失败了 → 给 proxy-suggested 提示（只是提示，不拦）。
 */
export function browserEgressVerdict(
  cfg: any,
  engine: string,
  resolved?: { slotKey?: string; proxy?: string } | null,
  opts: {
    failed?: boolean;
    sets?: { mustProxy?: readonly string[]; mustDirect?: readonly string[]; preferDirect?: readonly string[] };
  } = {},
): BrowserEgressVerdict {
  const id = String(engine ?? "").trim().toLowerCase();
  const tier = browserEgressTier(id, opts.sets);
  const hasProxy = !!(resolved && typeof resolved.proxy === "string" && resolved.proxy.trim() !== "");
  if (tier === "must-proxy" && !hasProxy) {
    // 静默直连是这里最坏的选项：DNS 被污染时页面「加载失败」，用户会去查网络而不是查配置。
    return {
      ok: false,
      tier,
      code: "proxy-required",
      message: `engine "${id}" requires a proxy: browserProxy is empty and no dsh-browser-cdp candidate is readable; direct connection cannot work for this engine`,
    };
  }
  if (tier === "must-direct") {
    const picked = readEgressMode(cfg?.browserEgress, id);
    if (picked.mode !== undefined && picked.mode !== "direct") {
      return {
        ok: false,
        tier,
        code: "proxy-forbidden",
        message: `engine "${id}" must stay direct: routing it through a proxy triggers anti-bot checks; remove it from browserProxy/browserEgress (the hard gate ignores proxy mode anyway)`,
      };
    }
  }
  if (tier === "prefer-direct" && !hasProxy && opts.failed === true) {
    return {
      ok: true,
      tier,
      code: "proxy-suggested",
      message: `engine "${id}" failed on a direct connection; configuring a proxy may help (it is optional for this engine)`,
    };
  }
  return { ok: true, tier };
}

/**
 * 读某个引擎的显式出口档位（0.23.0-rc.10：键与值都归一化）。
 *
 * 为什么必须归一化：这张表是**用户手填**的。早前 `id in table` + `=== "proxy"` 都是精确匹配，
 * 于是 `" Proxy "` / `"PROXY"` / `"Yandex_Browser"` 全部静默退化成直连——用户以为配了代理，
 * 实际每个请求都直连，日志里一句提示都没有。归一化后只剩「拼错」这一种失败，且带 note。
 * 不做 `_browser` 后缀推断：那会让「引擎名写错」变成「静默作用到另一个引擎」。
 */
/**
 * 读某引擎的显式窗口形态（0.24.11 / task_C.2）。
 *
 * 与 readEgressMode 同一套宽容度：键与值都归一化（`" Headless "` / `"HEADLESS"` 都算）。
 * 认不出的值**不推翻档位默认**，但必须留 note——静默忽略会让面板显示"已设置"而行为没变。
 */
function readWindowMode(table: unknown, id: string): { mode?: BrowserWindowMode; note?: string } {
  if (!table || typeof table !== "object") return {};
  const bag = table as Record<string, unknown>;
  let raw: unknown;
  let found = false;
  for (const key of Object.keys(bag)) {
    if (key.trim().toLowerCase() !== id) continue;
    raw = bag[key];
    found = true;
    break;
  }
  if (!found) return {};
  const value = String(raw ?? "").trim().toLowerCase();
  if (!value) return {};
  if (value === "auto" || value === "headless" || value === "headed") return { mode: value };
  return { note: `browserWindowMode["${id}"] ignored: "${String(raw)}" is not auto/headless/headed` };
}

function readEgressMode(table: unknown, id: string): { mode?: string; note?: string } {
  if (!table || typeof table !== "object") return {};
  const bag = table as Record<string, unknown>;
  let raw: unknown;
  let found = false;
  for (const key of Object.keys(bag)) {
    if (key.trim().toLowerCase() !== id) continue;
    raw = bag[key];
    found = true;
    break;
  }
  if (!found) return {};
  const mode = String(raw ?? "").trim().toLowerCase();
  if (mode === "proxy" || mode === "direct") return { mode };
  return { note: `browserEgress["${id}"] ignored: ${JSON.stringify(String(raw ?? ""))} (expected "direct" | "proxy")` };
}

/**
 * 校验要交给 Chrome 的 `--proxy-server` 值。
 *
 * 为什么不直接透传（0.23.0-rc.10）：这个值会出现在**进程命令行**里（任何进程列表可见），
 * 而 settings 的注释早就写了「含 @（带认证）不支持」——但此前没有任何地方执行那条。
 * 用户贴一个 `http://user:pass@host:port` 进来，凭据就会明文进 argv。
 * 这里宁可回落到直连并给出 note，也不把一个带凭据的值交给 Chrome。
 */
function checkBrowserProxy(raw: string): { ok: true; value: string } | { ok: false; note: string } {
  if (raw.includes("@")) {
    return { ok: false, note: "proxy value rejected: contains credentials (@) — pass an unauthenticated host:port" };
  }
  if (/\s/.test(raw)) {
    return { ok: false, note: "proxy value rejected: contains whitespace" };
  }
  const bare = raw.replace(/^[\w+.-]+:\/\//i, "").replace(/\/.*$/, "");
  const m = /^([^:/\s]+):(\d{1,5})$/.exec(bare);
  if (!m) return { ok: false, note: `proxy value rejected: ${JSON.stringify(raw)} is not host:port` };
  const port = Number(m[2]);
  if (!Number.isFinite(port) || port < 1 || port > 65535) {
    return { ok: false, note: `proxy value rejected: port ${m[2]} out of range` };
  }
  // 认的协议头只有三个（Chrome 的 --proxy-server 语法）；socks5h 之类会安静失败。
  const scheme = /^([\w+.-]+):\/\//i.exec(raw)?.[1]?.toLowerCase();
  if (scheme && !["http", "https", "socks4", "socks5"].includes(scheme)) {
    return { ok: false, note: `proxy value rejected: scheme "${scheme}" is not one of http/https/socks4/socks5` };
  }
  return { ok: true, value: raw };
}

// 段 2 rc.3：代理健康三态判定。probes=[{url,directOk,proxyOk}] → 汇总哪些端点直连可达/代理可达。
// state：both / direct-only / proxy-only / none（都不达）。
export function proxyEgressVerdict(probes: { url: string; directOk: boolean; proxyOk: boolean }[]): { state: string; direct: string[]; proxy: string[] } {
  const list = Array.isArray(probes) ? probes : [];
  const direct = list.filter((p) => p && p.directOk).map((p) => p.url);
  const proxy = list.filter((p) => p && p.proxyOk).map((p) => p.url);
  const state = direct.length > 0 ? (proxy.length > 0 ? "both" : "direct-only") : proxy.length > 0 ? "proxy-only" : "none";
  return { state, direct, proxy };
}

// 0.40.0：底层抓取（原样返回 status/正文，**不跑风控启发式**）。
// 给「页面正文本来就会提到 captcha」的引擎用——Naver SERP 带 `h-captcha` 刷新链接，
// 走 fetchHtml 的 DOMESTIC_BOT_WALL_BODY 会被误判成国内风控墙（实测 1 处命中即抛）。
// extraHeaders 用于需要 Cookie/Referer 的免 key JSON 通道（Bilibili）。
export async function fetchRaw(
  url,
  signal,
  acceptLang?,
  egress?: { proxy?: ProxyTarget; proxies?: ProxyTarget[]; strict?: boolean },
  extraHeaders?: Record<string, string>,
) {
  // 单次请求超时 12s，避免挂起被当成 Connection error（0.11.5 起走 ALPN https 基元）
  let result;
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 12000);
    const onAbort = () => ctrl.abort();
    signal?.addEventListener("abort", onAbort);
    try {
      const headers = { "user-agent": USER_AGENT, "accept-language": acceptLang ?? ACCEPT_LANG, ...(extraHeaders ?? {}) };
      // 段 2 rc.2 / 0.24.8：候选存在则按序尝试（连接类失败换下一条），全失败回直连；否则维持 ALPN 直连。
      const candidates = Array.isArray(egress?.proxies) && egress.proxies.length > 0
        ? egress.proxies
        : egress?.proxy ? [egress.proxy] : [];
      if (candidates.length > 0) {
        try {
          // 0.41.85（P0 修复）：withProxyFallback 返回的是 { value, proxy, note } 外壳，必须取 .value。
          // 旧代码把外壳直接塞给下方 `const { status, ok, text } = result` → 四个字段全 undefined，
          // 代理成功也报 `HTTP undefined`（googlenews / naver / daum 等默认 proxy 的引擎经代理必现）。
          const proxied = await withProxyFallback(candidates, (proxy) =>
            httpsViaProxy(url, proxy, { headers, signal: ctrl.signal, timeoutMs: 14000 }));
          result = proxied.value;
        } catch (proxyError) {
          // R8：显式地区=global（egress.strict）时出口只能是代理，代理全挂就如实报错，绝不静默改道直连。
          if (egress?.strict) throw proxyError;
          // 代理全挂 ≠ 目标不可达：直连再试一次，成功能救回结果；仍失败则报代理链错误（更有诊断价值）。
          try {
            result = await httpsFetchText(url, { headers, signal: ctrl.signal, timeoutMs: 14000 });
          } catch {
            throw proxyError;
          }
        }
      } else if (egress?.strict) {
        // R8：strict 口径下没有候选就报错（预检之外的第二道防线，不落回直连）。
        throw new Error("no proxy candidate for strict egress");
      } else {
        result = await httpsFetchText(url, { headers, signal: ctrl.signal, timeoutMs: 14000 });
      }
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
    }
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new Error(`connection error: ${error?.message ?? String(error)}`);
  }
  const { status, ok, text: html, finalUrl } = result;
  if (!ok) {
    throw new Error(`HTTP ${status} from ${url.split("?")[0]}`);
  }
  return { status, html, finalUrl };
}

export async function fetchHtml(url, signal, acceptLang?, egress?: { proxy?: ProxyTarget; proxies?: ProxyTarget[] }, engine?: string) {
  const { status, html, finalUrl } = await fetchRaw(url, signal, acceptLang, egress);
  // 段 1 rc.5：国内引擎（百度/搜狗）风控墙——按跟随重定向后的落点域名判，命中即抛 bot-wall。
  const wall = detectDomesticBotWall(finalUrl ?? url, html);
  if (wall) {
    throw new Error(`${wall === "generic" ? "Domestic engine" : wall} is blocked by an anti-bot wall (captcha) - needs browser tier`);
  }
  // DuckDuckGo 反爬验证页检测（HTTP 202 或验证关键字）。
  // 0.40.0 · task_3.7b：该启发式**只对 ddg/ddg-lite 生效**——正文里出现 captcha/anomaly
  // 字样是 DDG 挑战页的特征，但 CSDN/Naver 这类带 WAF 埋点的站点必然假阳性，
  // 对它们应在各自引擎档用 fetchRaw（不跑风控启发式）或专用墙判定，不能在这一层误杀。
  if ((engine === "ddg" || engine === "ddg-lite") && (status === 202 || /anomaly|captcha|unusual traffic|robot check/i.test(html.slice(0, 4000)))) {
    throw new Error("DuckDuckGo is rate-limited right now (anti-bot challenge, usually temporary) - Bing works");
  }
  return html;
}

// 0.40.0：fetchRaw 的重试壳（语义同 fetchHtmlWithRetry：网络错误/空响应重试，最多 3 次）。
export async function fetchRawWithRetry(
  url,
  signal,
  acceptLang?,
  egress?: { proxy?: ProxyTarget; proxies?: ProxyTarget[] },
  extraHeaders?: Record<string, string>,
) {
  let lastError;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetchRaw(url, signal, acceptLang, egress, extraHeaders);
      if (res.html.length > 500) return res.html;
      lastError = new Error(`empty response (${res.html.length} bytes)`);
    } catch (error) {
      lastError = error;
    }
    if (attempt < 3) await new Promise((resolve) => setTimeout(resolve, 1500));
  }
  throw lastError ?? new Error("fetch failed");
}

// 带重试的抓取：网络错误/空结果时重试，间隔 1.5s，最多 3 次
export async function fetchHtmlWithRetry(url, signal, acceptLang?, egress?: { proxy?: ProxyTarget; proxies?: ProxyTarget[] }, engine?: string) {
  let lastError;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const html = await fetchHtml(url, signal, acceptLang, egress, engine);
      if (html.length > 500) return html;
      lastError = new Error(`empty response (${html.length} bytes)`);
    } catch (error) {
      lastError = error;
    }
    if (attempt < 3) await new Promise((resolve) => setTimeout(resolve, 1500));
  }
  throw lastError ?? new Error("fetch failed");
}

// (rc.5) snippetCap 随 keyed/doubao 依赖迁入本共用面
// 其余引擎维持 300。该上限同时用于 provider 成功后的清洗与 runEngineTest（喂 multi_search）。
const SNIPPET_MAX_BY_ENGINE = { doubao: 2000 };
export function snippetCap(engine) {
  return SNIPPET_MAX_BY_ENGINE[engine] ?? 300;
}
