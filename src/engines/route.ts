// 引擎注册/智能路由/失败感知回退与同计费去重（rc.6 逐字搬移）
// AUTO-EXTRACT rc.6：正文自 src/index.js 逐字搬移，除加 export 外未改动。

export const FREE_ENGINES = ["ddg", "ddg-lite", "bing", "searxng", "anysearch", "so360", "baidu_browser", "so360_browser", "sogou_browser", "yandex_browser", "mojeek_browser", "ecosia_browser", "brave_browser", "google_browser", "google_hk_browser",
  // 0.41.4（改动 3c）：bing 浏览器接续档（免 key，借浏览器登录态）
  "bing_browser",
  // 0.41.85（2026-12-21）：6 个国内浏览器垂直档（E1 解锁；免 key、仅显式点名）
  "baidu_news_browser", "baidu_baike_browser", "baidu_image_browser", "baidu_video_browser",
  "sogou_news_browser", "so360_video_browser",
  // 0.41.88（task_4.11）：谷歌视频 / 短视频垂直浏览器档（免 key、仅显式点名、network=global）
  // 0.41.89（2026-12-21 真机落盘 udm=2）：谷歌图片垂直浏览器档（同上）
  "google_video_browser", "google_shorts_browser", "google_image_browser", "google_news_browser",
  // 0.25.0/0.36.0/0.37.0/0.38.0：免 key 新增（degoog 需自建实例、wechat/toutiao 默认关、agy 需本机 CLI）
  "degoog", "wechat", "toutiao", "agy",
  // 0.40.0：外源对齐（free-search-mcp engines-serp）——8 个免 key 通道，全部不带凭据
  "yahoo", "yahoojp", "seznam", "naver", "daum", "bilibili", "googlenews", "mwmbl",
  // 0.40.0：垂直档（槽模型）——搜狗视频 HTTP 直连，/vc/np 小写 base32 解真链
  "sogou-video",
  // 0.40.0 · Phase 3b：wiki/dev 槽 HTTP 档（wikipedia 走代理、stackoverflow/csdn 直连、so_51cto 仅登记 blocked）
  "wikipedia", "stackoverflow", "csdn", "so_51cto"];
// 段 4 · rc.2（0.22.0）：`<engine>_browser` 族——借 dsh-browser-cdp 的已登录浏览器
// 访问搜索引擎再结构化（见 engines/browser/serp.ts）。与 req.engine="baidu"（keyed 官方 API）
// 并存不冲突：id 不同、免 key、走浏览器。
// 命名统一下划线后缀（与 zhihu_global/zhihu_site 同风格），不用计划里的 browser-baidu 连字符。
// 段 5 · rc.5（egress Phase 3 / task_3.3）：yandex_browser；rc.8/rc.9 追加 mojeek_browser / ecosia_browser
// （人工过一次验证码后 10/10 真链）。三个外网档都是**有头 + 代理**。
// 注意它同时也是 EXPLICIT_ONLY：注册进 ALL_ENGINES 只代表「可被点名」，
// 自动回退链由 EXPLICIT_ONLY 拦住（无头必撞 SmartCaptcha，弹窗比失败更糟）。
export const BROWSER_TIER_ENGINES = ["baidu_browser", "so360_browser", "sogou_browser", "yandex_browser", "mojeek_browser", "ecosia_browser", "brave_browser",
  // 0.24.10：Google（udm=14）。显式点名才跑，见 serp.ts 的 BROWSER_EXPLICIT_ONLY。
  // 2026-12-04：google_hk_browser 是 HK 域显式落点（与 google_browser 同档，只差落点）。
  "google_browser", "google_hk_browser",
  // 0.41.4（改动 3c）：Bing 接续档 —— 只在 bing HTTP 路径撞上 low-relevance 降级时
  // 由 provider 定向插入一次。它**不在** EXPLICIT_ONLY（允许被接续），也**不在**
  // BROWSER_FALLBACK_ENGINES / auto 链（不允许被普通回退带出来开窗）。
  "bing_browser",
  // 0.41.85（2026-12-21 真机复验解锁）：6 个国内垂直浏览器档（E1）。顺序须与 tags.ts 的
  // ENGINE_TAGS 插入顺序一致（engine-tags §3 逐字比对 browser-free 列表）。
  "baidu_news_browser", "baidu_baike_browser", "baidu_image_browser", "baidu_video_browser",
  "sogou_news_browser", "so360_video_browser",
  // 0.41.88（task_4.11）：谷歌视频 / 短视频垂直浏览器档（E1-ready，explicit-only）。顺序同 tags.ts 末尾两条。
  // 0.41.89：+ 谷歌图片（真机落盘 udm=2，E1），顺序同 tags.ts 末尾。
  // 0.41.90：+ 谷歌资讯（真机落盘 tbm=nws + resolveLinks，E1），顺序同 tags.ts 末尾。
  "google_video_browser", "google_shorts_browser", "google_image_browser", "google_news_browser"];
export const isBrowserTierEngine = (engine) => BROWSER_TIER_ENGINES.includes(engine);
export const ALL_ENGINES = ["ddg", "ddg-lite", "bing", "searxng", "anysearch", "exa", "tavily", "keenable", "firecrawl", "parallel", "perplexity", "serpbase", "serply", "deepseek-tools", "deepseek-image", "deepseek-official", "you", "baidu", "kimi", "aliyun", "doubao", "zhihu_global", "zhihu_site", "zhipu", "bocha", "metaso", "openai", "gemini", "claude", "grok", "so360", "so360-baike", "so360-image", "so360-news", ...BROWSER_TIER_ENGINES,
  // 0.25.0-0.38.0 阶梯：14 个新引擎（顺序 = 发布顺序，便于对照 tag）
  "degoog", "brave_api", "serper", "outcrawl", "google", "yandex_api", "yuanbao",
  "specstream", "tapline", "tinyfish", "jina", "wechat", "toutiao", "agy",
  // 0.40.0：外源对齐 8 档（顺序 = 外源 engines-serp 目录序）
  "yahoo", "yahoojp", "seznam", "naver", "daum", "bilibili", "googlenews", "mwmbl",
  // 0.40.0：垂直档——搜狗视频
  "sogou-video",
  // 0.40.0 · Phase 3b：wiki/dev 槽 HTTP 档
  "wikipedia", "stackoverflow", "csdn", "so_51cto"];
// 段 1 · rc.6 元数据：百度百科/图片（HTTP 侧实测空壳/403/antiFlag）标为仅浏览器档可救，段 4 承接。
// ⚠️ 名字骗人：这张表**实为 egress 分组**，不是「必须用浏览器」。
//   · 它的 id 是 **HTTP 档 id**（baike/bimage/brave/ecosia/mojeek/yandex），不是 <id>_browser；
//     真正的浏览器档注册表是上面的 BROWSER_TIER_ENGINES。
//   · 语义：HTTP 路径命中这些 id 就直接拒发（unsupported-http），**不浪费一次抓取**，
//     也不把它们误塞进代理 egress 表（见 resolveEgress 的 DEFAULT_EGRESS）。
//   · 名字保留是为了不破坏未知引用（bridge / 设置页 / 宿主侧可能按此名取）。
//
// 段 5 · rc.6 复测更新（2026-12-01，走代理 + 有头，用本仓 browser-fetch 抓）：
//   yandex 200/584 KB/10 真链 → 已由 yandex_browser 承接（本表里留 HTTP id 继续拦 HTTP 路径）；
//   brave  200/329 KB 真结果页，但**主结果**的 href 是 /go/v1#<密文> 跟踪壳（rc.10 复核：
//          片段 base64 解出来是高熵二进制，不是 URL；全页只有 2 个 result-cluster 卡带真 href，
//          10~18 条主结果里没有）→ 仍不进浏览器档；
//   mojeek / ecosia 已在 rc.8/rc.9 转正（早先的 403 是**冷 profile** 的结论，不是 IP 级封禁）；
//          本表里的 HTTP id 继续拦 HTTP 路径，浏览器档由 *_browser 承接。
export const REQUIRES_BROWSER_ENGINES = ["baike", "bimage", "brave", "ecosia", "mojeek", "yandex"];
export const requiresBrowser = (engine) => REQUIRES_BROWSER_ENGINES.includes(engine);
// 模型内置搜索（按次计费）：只在你显式选中该引擎时使用；自动回退链与 auto 路由都不会兜底到它们。
// 段 4 rc.2 追加：so360_browser / sogou_browser 同样显式专用——自动调用只会制造失败
// （搜狗 4/4 验证码、360 已有免 key HTTP 通路，浏览器通道属冗余），理由见 serp.ts BROWSER_EXPLICIT_ONLY。
export const EXPLICIT_ONLY_ENGINES = ["openai", "gemini", "claude", "grok", "so360_browser", "sogou_browser", "yandex_browser", "mojeek_browser", "ecosia_browser", "brave_browser",
  // 0.24.10：与 serp.ts 的 BROWSER_EXPLICIT_ONLY 必须逐字一致（审计 §4 守）。
  "google_browser", "google_hk_browser",
  // 0.25.0-0.38.0：显式专用 7 档——yandex_api 缺 folderId 必失败、yuanbao/specstream/tapline 按量付费、
  // agy 只在装了 CLI 的机器上有意义、wechat/toutiao 是抓取类 HTML SERP（进自动链等于每搜都撞验证码，默认关）
  "yandex_api", "yuanbao", "specstream", "tapline", "agy", "wechat", "toutiao",
  // 0.40.0：外源对齐 6 档——本机/国内直连不可达（或小语种区），进自动链等于每次多一次硬超时；
  // bilibili / mwmbl 是 JSON API（国内可达），不在此列。
  "yahoo", "yahoojp", "seznam", "naver", "daum", "googlenews",
  // 0.40.0：垂直档——视频档不进自动 web 回退链（会污染普通搜索结果），仅显式点名
  "sogou-video",
  // 0.40.0 · Phase 3b：wiki/dev 槽增强档不进自动链（站内维基/程序员站污染通用结果），仅显式点名
  "wikipedia", "stackoverflow", "csdn", "so_51cto",
  // 0.41.85：国内垂直浏览器档（新闻/百科/图片/视频）不进普通 web 自动链，仅显式点名。
  // 顺序/内容须与 serp.ts 的 BROWSER_EXPLICIT_ONLY 中属于 BROWSER_TIER_ENGINES 的子集一致。
  "baidu_news_browser", "baidu_baike_browser", "baidu_image_browser", "baidu_video_browser",
  "sogou_news_browser", "so360_video_browser",
  // 0.41.88（task_4.11）：谷歌视频 / 短视频垂直浏览器档——垂直结果不进普通 web 自动链，仅显式点名（或 slot+network 选择）。
  // 0.41.89：+ 谷歌图片垂直浏览器档（同上）。
  // 0.41.90：+ 谷歌资讯垂直浏览器档（同上）。
  "google_video_browser", "google_shorts_browser", "google_image_browser", "google_news_browser",
  // 0.41.94：DeepSeek 官方图片搜索（付费，按成功请求计费）不进普通 web 自动链，仅显式点名。
  "deepseek-image"];

// 0.41.4（改动 3c）：**接续档** —— 既不是「自动链成员」，也不是「显式专用档」。
//
// 为什么需要第三档：`bing_browser` 是「bing HTTP 路径降级后的自动接续」。
//   · 放进 EXPLICIT_ONLY → provider 的定向插入会被自己拦住，功能等于不存在；
//   · 完全不管 → auto 路由会把它当普通引擎带出来，用户什么都没点就开窗。
// 所以单独一张表：auto 路由排除它，但 provider 可以显式 splice 进链。
export const CONTINUATION_ONLY_ENGINES = ["bing_browser"];
// ---- Failure-aware fallback (issue #36) ----
// Not every failure means the same thing. quota/auth are terminal for the process (the
// engine cannot succeed again without user action), so they take a session-long cooldown;
// bot-wall backs off for a while; transient is retried once on the same engine before
// advancing; invalid-response is our own/upstream schema change and is surfaced as such.
export const COOLDOWN_SESSION_MS = Number.POSITIVE_INFINITY;
export const BOT_WALL_COOLDOWN_MS = 60_000;
export const engineCooldowns = new Map(); // engine -> expiresAt (ms, or Infinity)

// fallbackOn accepts every known failure class by default; a class absent from a
// configured list aborts the search instead of silently falling back. The lists now
// live in a shared pure module so settings/client cannot drift from the host.
export {
  FAILURE_CLASSES,
  DEFAULT_FALLBACK_ON,
  normalizeFallbackOn,
  migrateFallbackOn,
  FAILURE_CLASS_META,
  FALLBACK_ON_VERSION,
} from "./failure-classes";

export const isCoolingDown = (engine, now = Date.now()) => {
  const until = engineCooldowns.get(engine);
  if (until === undefined) return false;
  if (until > now) return true;
  engineCooldowns.delete(engine);
  return false;
};
export const clearCooldown = (engine) => engineCooldowns.delete(engine);
export const setCooldown = (engine, ms) => {
  engineCooldowns.set(engine, ms === COOLDOWN_SESSION_MS ? COOLDOWN_SESSION_MS : Date.now() + ms);
};
export const applyFailureCooldown = (engine, cls, rateLimited = false) => {
  if (cls === "quota" || cls === "auth") setCooldown(engine, COOLDOWN_SESSION_MS);
  else if (cls === "bot-wall") setCooldown(engine, BOT_WALL_COOLDOWN_MS);
  // 短窗限流（429/rate limit）：60 秒退避，避免下一次搜索立刻再撞（知乎 MCP 等实测存在 RPM 级限流）
  else if (rateLimited) setCooldown(engine, BOT_WALL_COOLDOWN_MS);
};

export const classifyFailure = (error) => {
  const message = error instanceof Error ? error.message : String(error);
  const m = message.toLowerCase();
  const rateLimited = /\b429\b|rate limit|too many requests|overloaded|slow down/.test(m);
  if (!rateLimited && /no_more_credits|quota\/billing|quota exceeded|out of quota|free quota exhausted|insufficient (credits|balance|quota)|\bbudget\b|\b402\b|payment required/.test(m)) {
    return { class: "quota", message };
  }
  if (/api key is invalid|invalid api key|key is invalid|invalid.*key.*\(http (401|403)\)|unauthorized|\b401\b|\b403\b|not configured|requires [a-z0-9_]+_api_key/.test(m)) {
    return { class: "auth", message };
  }
  if (/anti-bot|captcha|unusual traffic|robot check|rate-limited right now|bot wall|bot-wall/.test(m)) {
    return { class: "bot-wall", message };
  }
  // 0.41.4（改动 3b）：服务端降级 SERP —— 结果块数照常但内容被换成无关页。
  // 必须排在 invalid-response **之前**：它的原文里也含 "returned ... rows"，而
  // invalid-response 的语义是「引擎/上游 schema 变了」，用在这里会把排障方向带偏。
  if (/low-relevance|low relevance|degraded serp/.test(m)) {
    return { class: "low-relevance", message };
  }
  if (rateLimited || /http 5\d\d|timeout|timed out|aborted|abort|fetch failed|econn|network|socket/.test(m)) {
    return { class: "transient", message, rateLimited };
  }
  if (/invalid json|unexpected|parse|empty response|returned 0 results|schema|missing .*field|malformed/.test(m)) {
    return { class: "invalid-response", message };
  }
  return { class: "unknown", message };
};

export const FAILURE_CLASS_LABELS = {
  quota: "is out of quota",
  auth: "is misconfigured (API key rejected)",
  "bot-wall": "is rate-limited (anti-bot)",
  // 0.41.4（改动 3b）：新增类的 label。措辞要说清「降级」而不是「失败」——
  // 它通常换条通道（浏览器档）就能拿到真结果。
  "low-relevance": "returned a degraded (low-relevance) result set",
  transient: "failed (transient)",
  "invalid-response": "returned an invalid response",
  cooldown: "is cooling down",
  unknown: "unavailable or failed",
};
// 支持 time_range 过滤的引擎（zhihu_global：global_search 的 filter 支持 publish_time>=unix秒，已实测；zhihu_site 未验证，不加）
export const TIME_ENGINES = ["tavily", "exa", "keenable", "firecrawl", "parallel", "searxng", "ddg", "ddg-lite", "baidu", "doubao", "zhihu_global", "zhipu", "bocha",
  // 0.25.0-0.38.0：时间过滤档（outcrawl/specstream/jina/wechat/toutiao/agy 无时间参数，不进本表）
  "degoog", "brave_api", "serper", "google", "yandex_api", "yuanbao", "tapline", "tinyfish",
  // 0.40.0：外源对齐档里有时间参数的四家（seznam/daum/bilibili/mwmbl 无时间参数）
  "yahoo", "yahoojp", "naver", "googlenews"];

// 虚拟搜索模式：不是单个引擎，而是 provider.search 内部的路由/并发策略
export const SEARCH_MODES = ["auto", "multi"];

export const DEFAULT_FALLBACK_ORDER = ["exa", "tavily", "keenable", "firecrawl", "parallel", "perplexity", "serpbase", "serply", "deepseek-tools", "deepseek-official", "you", "baidu", "kimi", "aliyun", "doubao", "zhipu", "bocha", "metaso", "bing", "anysearch", "ddg", "ddg-lite", "searxng", "degoog", "baidu_browser"];

export function normalizeDisabledEngines(value) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((engine) => ALL_ENGINES.includes(engine)))];
}

// 同计费上游族（上游 #167）：同账号同 key 的引擎在 multi 模式同时点名会双计费，
// 保留先点名的一路，其余跳过并在 note 里列 dedupedSameBilling。
export const SAME_BILLING_FAMILY = { "deepseek-tools": "deepseek", "deepseek-official": "deepseek", "deepseek-image": "deepseek" };
export function dedupeSameBilling(engines) {
  const firsts = new Map(); // family -> 首个点名引擎
  const kept = [];
  const dedupedSameBilling = [];
  for (const engine of engines) {
    const family = SAME_BILLING_FAMILY[engine];
    if (!family) { kept.push(engine); continue; }
    if (!firsts.has(family)) { firsts.set(family, engine); kept.push(engine); continue; }
    dedupedSameBilling.push(`${engine} (skipped: same billing upstream as ${firsts.get(family)})`);
  }
  return { kept, dedupedSameBilling };
}
// blockSystemSearch 开关（0.10.0）：屏蔽系统自带搜索 = 把出厂的 deepseek-official 引擎
// 并入“已禁用”集合，路由/回退链/引擎测试/提示词全部生效。
// browserTierEnabled 门控（0.24.0-rc.2）：浏览器档总开关关闭（或 trip 写回 false）时，
// 整族 BROWSER_TIER_ENGINES 同点并入——auto 链、回退链、点名、测试、提示词个方向同时失效。
// 缺省 undefined（旧配置/历史调用方）= 开门，升级不静默降级；只有显式 false 才关。
export function effectiveDisabledEngines(cfg) {
  const list = normalizeDisabledEngines(cfg?.disabledEngines);
  if (cfg?.blockSystemSearch === true && !list.includes("deepseek-official")) {
    return [...list, "deepseek-official"];
  }
  if (cfg?.browserTierEnabled === false) {
    return [...new Set([...list, ...BROWSER_TIER_ENGINES])];
  }
  return list;
}

export function normalizeFallbackOrder(value) {
  const configured = Array.isArray(value)
    ? value.filter((engine) => ALL_ENGINES.includes(engine))
    : [];
  return [...new Set([...configured, ...DEFAULT_FALLBACK_ORDER, ...ALL_ENGINES])];
}

export function hasCustomFallbackOrder(value) {
  if (!Array.isArray(value) || value.length === 0) return false;
  const normalized = normalizeFallbackOrder(value);
  return normalized.length !== DEFAULT_FALLBACK_ORDER.length
    || normalized.some((engine, index) => engine !== DEFAULT_FALLBACK_ORDER[index]);
}

export function enabledEngines(disabledEngines, fallbackOrder = []) {
  const disabled = new Set(normalizeDisabledEngines(disabledEngines));
  return normalizeFallbackOrder(fallbackOrder).filter((engine) => !disabled.has(engine));
}

// Narrow English developer intent. Leave mixed scripts and ambiguous names on the existing route.
export function isEnglishTechnicalQuery(query: string) {
  if (/[^\x00-\x7f]/.test(query)) return false;
  const technology = /\b(?:api|cli|sdk|sql|http|tls|git|curl|ssh|npm|pnpm|pip|node\.js|python|javascript|typescript|java|golang|rust|react|vue|kubernetes|kubectl|docker|postgresql|mysql|redis|sqlite|linux|nginx|terraform|webpack|django|github)\b/i;
  const intent = /\b(?:docs?|documentation|reference|specification|release notes?|changelog|tutorial|example[s]?|syntax|config(?:uration)?|install(?:ation)?|migration|upgrade|error|exception|debug|operator|index|transaction|query|ownership|borrowing|dependency|dependencies|cache|command|parameters?|functions?|default (?:value|port)|option[s]?|flags?)\b/i;
  return /\bRFC \d{3,5}\b/i.test(query) || /\b(?:TypeError|ReferenceError|ModuleNotFoundError|SyntaxError):/.test(query)
    || (technology.test(query) && (intent.test(query) || /(?:^|\s)--[a-z]|\b[a-z]+[A-Z]\w+\b|\b\w+\.\w+\(/.test(query)));
}

// 智能路由（provider=auto 时启用）：语言/时间规则决定分组；配置了 fallbackOrder 后，分组内按全局优先级排序。
export function routeEngines(query, { timeRange, disabledEngines = [], fallbackOrder = [] }: any = {}) {
  const disabled = new Set(normalizeDisabledEngines(disabledEngines));
  const hasCustomOrder = hasCustomFallbackOrder(fallbackOrder);
  const enabled = hasCustomOrder
    ? enabledEngines(disabledEngines, fallbackOrder)
    : ALL_ENGINES.filter((engine) => !disabled.has(engine));
  const enabledSet = new Set(enabled);
  const isCjk = /[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]/.test(String(query ?? ""));
  const routeHead = isCjk
    ? ["bing", "baidu", "so360", "aliyun", "anysearch"]
    : ["bing", "exa", "tavily"];
  const head = hasCustomOrder
    ? enabled.filter((engine) => routeHead.includes(engine))
    : routeHead.filter((engine) => enabledSet.has(engine));

  let ordered;
  if (timeRange) {
    const timeHead = head.filter((engine) => TIME_ENGINES.includes(engine));
    const timeOthers = enabled.filter((engine) => TIME_ENGINES.includes(engine) && !head.includes(engine));
    const nonTimeHead = head.filter((engine) => !TIME_ENGINES.includes(engine));
    ordered = [...timeHead, ...timeOthers, ...nonTimeHead];
  } else {
    ordered = [...head];
  }

  const remaining = enabled.filter((engine) =>
    !ordered.includes(engine) &&
    !EXPLICIT_ONLY_ENGINES.includes(engine) &&
    // 0.41.4（改动 3c）：接续档（bing_browser）只能由 provider 定向插入，不许被 auto 路由带出来。
    // 它不在 EXPLICIT_ONLY 里（那样接续路径会被自己拦住），所以需要这张独立的表。
    !CONTINUATION_ONLY_ENGINES.includes(engine));
  return [...ordered, ...remaining];
}
