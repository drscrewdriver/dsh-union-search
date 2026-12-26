// 引擎标签矩阵（0.24.0 feature.1 · union-search-browser-free-tags 计划 task_1.1/1.2）
// 纯数据 + 纯函数：零依赖、无 node 内置 import——host（src/index.ts re-export）与
// client（src/client/ui.ts 直接 import）共用同一真源，tsdown 分别打进两个产物。
// 五轴闭集：browser / billing / network / captcha / slot（0.40.0 追加 slot）。矩阵依据见每条 evidence 短串
// （历史真机实测与 CHANGELOG 结论，findings R1：captcha 档位是人工判定不是自动探测）。

// 0.40.0 · 5th axis：结果槽（slot）——新闻 / 图片 / 百科 / wiki / 视频 / 短视频 / 程序员 这类「垂直档」
// 与普通 web 引擎分开。设计取舍：slot 是**可选**字段——没写 = web（占绝大多数），这样 60+ 条既有矩阵不用漂移；
// 真正需要拆的垂直档显式声明。baike（中文站内的词条百科，如 baike.so.com）与 wiki（维基类词条）刻意分列，不混。
export type Slot = "web" | "news" | "baike" | "wiki" | "image" | "video" | "shorts" | "dev";
export type BrowserTag = "browser-free" | "no-browser";
export type BillingTag = "free" | "freemium" | "paid";
export type NetworkTag = "cn" | "global";
export type CaptchaTag = "none" | "low" | "mid" | "high";
export type AxisId = "browser" | "billing" | "network" | "captcha" | "slot";

export interface EngineTags {
  browser: BrowserTag;
  billing: BillingTag;
  network: NetworkTag;
  captcha: CaptchaTag;
  /** 结果槽；缺省 = web（见 SLOT_DEFAULT） */
  slot?: Slot;
  /** 判定依据短串（真机实测/CHANGELOG 条目），防止半年后无人知道档位怎么来的 */
  evidence: string;
}

/** slot 闭集顺序（设置页 chip 顺序）；轴顺序 browser,billing,network,captcha,slot。 */
export const SLOT_ORDER: Slot[] = ["web", "news", "baike", "wiki", "image", "video", "shorts", "dev"];

/** 各槽的短标签（供 host 侧/日志用；UI 走 client 双语包 tag_slot_*）。 */
export const SLOT_LABELS: Record<Slot, string> = {
  web: "web", news: "news", baike: "baike", wiki: "wiki", image: "image", video: "video", shorts: "shorts", dev: "dev",
};

/** 5 条轴，顺序即设置页筛选条 UI 顺序（spec §1；slot 在 0.40.0 追加，排最后保持既有 4 轴顺序不漂）。 */
export const TAG_AXES: { id: AxisId; values: string[] }[] = [
  { id: "browser", values: ["browser-free", "no-browser"] },
  { id: "billing", values: ["free", "freemium", "paid"] },
  { id: "network", values: ["cn", "global"] },
  { id: "captcha", values: ["none", "low", "mid", "high"] },
  { id: "slot", values: SLOT_ORDER },
];

/** slot 的缺省值：矩阵里没写 slot 的引擎按 web 算（向量见 tagCounts/filterEnginesByTags）。 */
export const SLOT_DEFAULT: Slot = "web";

/** 取某条轴上的有效值；slot 走缺省 web，其余轴缺失返回 undefined（交给筛选判否）。 */
export function axisTagValue(tags: EngineTags | undefined, axis: AxisId): string | undefined {
  if (!tags) return undefined;
  if (axis === "slot") return tags.slot ?? SLOT_DEFAULT;
  return (tags as unknown as Record<string, string>)[axis];
}

/** 取某引擎的结果槽（缺省 web）；未知 id 返回 SLOT_DEFAULT。 */
export function slotOf(id: string): Slot {
  return ENGINE_TAGS[id]?.slot ?? SLOT_DEFAULT;
}

// 逐条矩阵（task_1.2）。browser=BrowserTag；billing：free=免key 公开可用 /
// freemium=注册送或送额度 / paid=必须 key 按量；network=egress 语义（与
// NEVER_PROXY* 两张硬闸表对拍，checklist 红线）；captcha=机器人验证强度。
export const ENGINE_TAGS: Record<string, EngineTags> = {
  ddg: { browser: "no-browser", billing: "free", network: "global", captcha: "mid", evidence: "HTML/Lite 端点偶发 anomaly 挑战（历史实测限流）" },
  "ddg-lite": { browser: "no-browser", billing: "free", network: "global", captcha: "mid", evidence: "同 ddg，Lite 端点挑战频率略低" },
  bing: { browser: "no-browser", billing: "free", network: "cn", captcha: "low", evidence: "国内直连可用；engineEgress 默认表按 cn" },
  searxng: { browser: "no-browser", billing: "free", network: "global", captcha: "low", evidence: "公网实例池部分实例有人机探测" },
  anysearch: { browser: "no-browser", billing: "free", network: "global", captcha: "none", evidence: "匿名公共额度，无验证" },
  exa: { browser: "no-browser", billing: "freemium", network: "global", captcha: "none", evidence: "MCP 匿名免费，key 约 $10/月额度" },
  tavily: { browser: "no-browser", billing: "freemium", network: "global", captcha: "none", evidence: "keyless 匿名 + 约 1k credits/月" },
  keenable: { browser: "no-browser", billing: "freemium", network: "global", captcha: "none", evidence: "公开 MCP 匿名，key 提额度" },
  firecrawl: { browser: "no-browser", billing: "freemium", network: "global", captcha: "none", evidence: "官方免 key 约 1000/月" },
  parallel: { browser: "no-browser", billing: "freemium", network: "global", captcha: "none", evidence: "官方 MCP 匿名额度" },
  perplexity: { browser: "no-browser", billing: "paid", network: "global", captcha: "none", evidence: "PERPLEXITY_API_KEY 必需，按 token 计费" },
  serpbase: { browser: "no-browser", billing: "freemium", network: "global", captcha: "none", evidence: "注册送 100 次" },
  serply: { browser: "no-browser", billing: "freemium", network: "global", captcha: "none", evidence: "新账户 30 天内 2500 次" },
  "deepseek-tools": { browser: "no-browser", billing: "paid", network: "cn", captcha: "none", evidence: "DEEPSEEK_API_KEY 按次计费" },
  "deepseek-image": { browser: "no-browser", billing: "paid", network: "cn", captcha: "none", slot: "image", evidence: "DEEPSEEK_API_KEY；DeepSeek Search API text_to_image/image_to_image，按成功请求计费" },
  "deepseek-official": { browser: "no-browser", billing: "paid", network: "cn", captcha: "none", evidence: "DEEPSEEK_API_KEY 按次计费" },
  you: { browser: "no-browser", billing: "freemium", network: "global", captcha: "none", evidence: "注册送额度" },
  baidu: { browser: "no-browser", billing: "freemium", network: "cn", captcha: "high", evidence: "千帆每日赠 50 次；控制台登录带高风险验证" },
  kimi: { browser: "no-browser", billing: "paid", network: "cn", captcha: "none", evidence: "MOONSHOT_API_KEY ~¥0.01/次" },
  aliyun: { browser: "no-browser", billing: "freemium", network: "cn", captcha: "none", evidence: "新用户 200 次免费包" },
  doubao: { browser: "no-browser", billing: "freemium", network: "cn", captcha: "none", evidence: "每月 500 次免费" },
  zhihu_global: { browser: "no-browser", billing: "paid", network: "cn", captcha: "none", evidence: "ZHIHU_API_KEY 按量" },
  zhihu_site: { browser: "no-browser", billing: "paid", network: "cn", captcha: "none", evidence: "ZHIHU_API_KEY 按量" },
  zhipu: { browser: "no-browser", billing: "paid", network: "cn", captcha: "none", evidence: "ZHIPU_API_KEY search_pro ~¥0.03/次" },
  bocha: { browser: "no-browser", billing: "freemium", network: "cn", captcha: "none", evidence: "注册送额度，约 ¥0.036/次" },
  metaso: { browser: "no-browser", billing: "freemium", network: "cn", captcha: "none", evidence: "注册送 5000 点" },
  openai: { browser: "no-browser", billing: "paid", network: "global", captcha: "none", evidence: "内置 web_search 按次计费" },
  gemini: { browser: "no-browser", billing: "paid", network: "global", captcha: "none", evidence: "Search grounding 按次计费" },
  claude: { browser: "no-browser", billing: "paid", network: "global", captcha: "none", evidence: "服务端 web_search 按次计费" },
  grok: { browser: "no-browser", billing: "paid", network: "global", captcha: "none", evidence: "XAI_API_KEY token+工具计费" },
  so360: { browser: "no-browser", billing: "free", network: "cn", captcha: "none", evidence: "免 key HTTP 直连实测 10/10" },
  "so360-baike": { browser: "no-browser", billing: "free", network: "cn", captcha: "none", slot: "baike", evidence: "baike.so.com/doc 直链免 key" },
  "so360-image": { browser: "no-browser", billing: "free", network: "cn", captcha: "none", slot: "image", evidence: "image.so.com JSON 通道免 key" },
  "so360-news": { browser: "no-browser", billing: "free", network: "cn", captcha: "low", slot: "news", evidence: "news.so.com 免 key，偶发反爬" },
  baidu_browser: { browser: "browser-free", billing: "free", network: "cn", captcha: "low", evidence: "0.22.0-rc.2 真机 10/11；cookie 复用" },
  so360_browser: { browser: "browser-free", billing: "free", network: "cn", captcha: "mid", evidence: "0.22.0-rc.2 冗余通道，仅显式点名" },
  sogou_browser: { browser: "browser-free", billing: "free", network: "cn", captcha: "high", evidence: "0.22.0-rc.2 真机 4/4 图片点选验证码，人工过一次 cookie 复用 2-3 次" },
  yandex_browser: { browser: "browser-free", billing: "free", network: "global", captcha: "high", evidence: "0.23.0-rc.5 有头+代理 200/10 真链；无头必撞 SmartCaptcha" },
  mojeek_browser: { browser: "browser-free", billing: "free", network: "global", captcha: "high", evidence: "0.23.0-rc.8 真机 10/10（人工过一次验证码）" },
  ecosia_browser: { browser: "browser-free", billing: "free", network: "global", captcha: "high", evidence: "0.23.0-rc.9 真机 10/10（人工过一次验证码）" },
  brave_browser: { browser: "browser-free", billing: "free", network: "global", captcha: "mid", evidence: "0.23.0-rc.11 主结果为 /go/v1 跟踪壳，仅 cluster 卡带真 href" },
  google_browser: { browser: "browser-free", billing: "free", network: "global", captcha: "high", evidence: "0.24.10 udm=14 Web 档；无头命中 reCAPTCHA 明确报 bot-wall，显式点名才跑" },
  google_hk_browser: { browser: "browser-free", billing: "free", network: "global", captcha: "high", evidence: "2026-12-04 有头实测 20 rows；HK 域显式落点，与 google_browser 的区别是「明确要 HK 结果」而非被重定向" },
  // 0.41.4（改动 3c）：bing 浏览器接续档 —— 必须与 BROWSER_TIER_ENGINES 的**顺序**一致
  // （test/engine-tags §3 要求逐字相等）。captcha 记 low：真机取证 10/10 行、零验证码。
  bing_browser: { browser: "browser-free", billing: "free", network: "cn", captcha: "low", evidence: "0.41.4 真机 10/10 行（h2/h2 a/.b_caption p 各 10/10）；接续档，仅 bing 降级时插入一次" },
  // 0.41.85（2026-12-21 真机复验解锁）：6 个国内垂直浏览器档（E1）。插入顺序必须与
  // route.ts 的 BROWSER_TIER_ENGINES 一致（engine-tags §3 逐字比对 browser-free 列表）。
  baidu_news_browser: { browser: "browser-free", billing: "free", network: "cn", captcha: "low", slot: "news", evidence: "2026-12-21 真机 10 卡（.result-op.c-container×9 + .result.old-pmd×1），标题 h3，href 直链，无滑块" },
  baidu_baike_browser: { browser: "browser-free", billing: "free", network: "cn", captcha: "low", slot: "baike", evidence: "2026-12-21 真机 10 卡（.search-list-item.J-search-list-item），标题 a.result-title，摘要 .result-content，item 直链" },
  baidu_image_browser: { browser: "browser-free", billing: "free", network: "cn", captcha: "low", slot: "image", evidence: "2026-12-21 真机 30 cell / 20 张带 alt 图；url=detail href 的 fromurl（源页）→ objurl 兜底" },
  baidu_video_browser: { browser: "browser-free", billing: "free", network: "cn", captcha: "low", slot: "video", evidence: "2026-12-21 真机 10 卡（div.video_list.video_short），标题 .video-title；href 是 baidu.com/link 壳 → resolveLinks 解析" },
  sogou_news_browser: { browser: "browser-free", billing: "free", network: "cn", captcha: "high", slot: "news", evidence: "2026-12-21 真机 ego-lite 9 张新闻卡（li.result-card-wrap，.news-title）；新 Chrome profile 仍会 302 /captcha → 需人工过验证" },
  so360_video_browser: { browser: "browser-free", billing: "free", network: "cn", captcha: "none", slot: "video", evidence: "2026-12-21 真机 tv.360kan.com/s?q= 20 张 a.v-item 视频卡（.v-item__title/.v-item__extra），来源+日期+时长" },
  // 0.41.88（task_4.11 · 2026-12-21 二轮 ego 代理出口实测，G8 解除）：谷歌视频 / 短视频浏览器垂直档。
  // 顺序须与 route.ts BROWSER_TIER_ENGINES 末尾两条一致（engine-tags §3 逐字比对 browser-free 列表）。
  google_video_browser: { browser: "browser-free", billing: "free", network: "global", captcha: "high", slot: "video", evidence: "2026-12-21 二轮 ego 代理出口实测 udm=vids：h3 ×10，卡片 div.PmEWq.wHYlTd 带 data-curl/data-surl/data-pubr（真链如 youtube.com/watch?v=…）；需外部代理出口，否则 /sorry" },
  google_shorts_browser: { browser: "browser-free", billing: "free", network: "global", captcha: "high", slot: "shorts", evidence: "2026-12-21 二轮 ego 代理出口实测 udm=39：9 张 Shorts 卡 div.WVV5ke[data-curl][data-surl][data-vid]（无 h3），真链 youtube.com/shorts/<vid>；三十轮 headless Edge 经本地代理真机落盘 8 卡（vertical-google-shorts-live.html）验证行抽取；需外部代理出口，否则 /sorry" },
  google_image_browser: { browser: "browser-free", billing: "free", network: "global", captcha: "high", slot: "image", evidence: "2026-12-21 真机落盘 udm=2（headless Edge 经代理 30987，2.0 MB）：100 张 div.vEWxFf，data-lpage 100/100 为绝对源页 URL（0 个 google 域），img.HsbbGb[alt] 100/100 非空；a[href] 是 /goto 壳不取；需外部代理出口，否则 /sorry" },
  google_news_browser: { browser: "browser-free", billing: "free", network: "global", captcha: "high", slot: "news", evidence: "2026-12-21 真机落盘 tbm=nws（headless Edge 经代理 30987，424,156 字节）：10 张 div[data-news-cluster-id][data-news-doc-id] 卡 + a.aJWbwf href=/goto?url=…&gsessionid=… 壳；同出口 curl 实测 302 → 发布方真链（resolveLinks 逐条跟随）；需代理出口" },
  // 0.25.0-0.38.0 阶梯：14 个新引擎四轴档位（evidence 记发布版本与判定依据）
  degoog: { browser: "no-browser", billing: "free", network: "global", captcha: "none", evidence: "0.25.0：自建实例池（需自己部署）；实例级冷却，无实例=不可用" },
  brave_api: { browser: "no-browser", billing: "freemium", network: "global", captcha: "none", evidence: "0.26.0：官方 API $5/1000 次；与 brave_browser 同名不同 id（避开 egress 拒发表）" },
  serper: { browser: "no-browser", billing: "freemium", network: "global", captcha: "none", evidence: "0.27.0：注册送额度；鉴权头 X-API-KEY（非 Bearer），tbs 时间桶" },
  outcrawl: { browser: "no-browser", billing: "paid", network: "global", captcha: "none", evidence: "0.28.0：按量付费，POST + Bearer，无时间参数" },
  google: { browser: "no-browser", billing: "freemium", network: "global", captcha: "none", evidence: "0.29.0：CSE v1，$5/1000 次且 100 次/日免费；key+cx 双凭据必备" },
  yandex_api: { browser: "no-browser", billing: "paid", network: "global", captcha: "none", evidence: "0.30.0：云 API 按量；Authorization: Api-Key + folderId，显式专用" },
  yuanbao: { browser: "no-browser", billing: "paid", network: "cn", captcha: "none", evidence: "0.31.0：腾讯 WSA 按量；显式专用 + 直连硬闸" },
  specstream: { browser: "no-browser", billing: "paid", network: "global", captcha: "none", evidence: "0.32.0：按量付费，GET + Bearer，无时间参数，显式专用" },
  tapline: { browser: "no-browser", billing: "paid", network: "global", captcha: "none", evidence: "0.33.0：Brave 结果代理，x-api-key，freshness 与 date_from 不混用" },
  tinyfish: { browser: "no-browser", billing: "paid", network: "global", captcha: "none", evidence: "0.34.0：按量付费；X-API-Key + after_date" },
  jina: { browser: "no-browser", billing: "freemium", network: "global", captcha: "none", evidence: "0.35.0：Reader 搜索，免费额度按 token 计；Bearer，无时间参数" },
  wechat: { browser: "no-browser", billing: "free", network: "cn", captcha: "high", evidence: "0.36.0：搜狗微信 SERP 免 key；/link 签名链单次有效，偶发验证码，默认关" },
  toutiao: { browser: "no-browser", billing: "free", network: "cn", captcha: "mid", evidence: "0.37.0：头条搜索免 key；JSON island 正反序双扫，默认关" },
  agy: { browser: "no-browser", billing: "free", network: "global", captcha: "none", evidence: "0.38.0：本地 CLI 免 key；commandOnPath 门控，无 CLI 跳过" },
  // 0.40.0 · 外源对齐 8 档（free-search-mcp engines-serp）。evidence 区分「本机真机」与「仅移植」。
  yahoo: { browser: "no-browser", billing: "free", network: "global", captcha: "low", evidence: "0.40.0：外源移植；本机直连 000 未验证，r.search.yahoo.com /RU= 跳转壳需解；外网档" },
  yahoojp: { browser: "no-browser", billing: "free", network: "global", captcha: "low", evidence: "0.40.0：外源移植；本机直连 000 未验证；div.sw-Card.Algo，时间档 vd=d|w|m1|y" },
  seznam: { browser: "no-browser", billing: "free", network: "global", captcha: "none", evidence: "0.40.0：本机实测 200/165KB，ftxt-organic 8 条；结果在 script#renderer-state-data 的 JSON 里" },
  naver: { browser: "no-browser", billing: "free", network: "global", captcha: "low", evidence: "0.40.0：本机实测 200/1.1MB，fds-web-doc-root 14 条；正文含 h-captcha 须走 fetchRaw" },
  daum: { browser: "no-browser", billing: "free", network: "global", captcha: "low", evidence: "0.40.0：外源移植；本机直连 000 未验证；c-card/c-doc-web 立方卡 + 经典列表兜底" },
  bilibili: { browser: "no-browser", billing: "free", network: "cn", captcha: "none", slot: "video", evidence: "0.40.0：本机实测 code=0，video 组 20 条；免 cookie（合成 buvid3 非必需），mp4 直链" },
  googlenews: { browser: "no-browser", billing: "free", network: "global", captcha: "none", slot: "news", evidence: "0.40.0：外源移植；本机 news.google.com 000 未验证；RSS 2.0，时间档走 q 的 when:" },
  mwmbl: { browser: "no-browser", billing: "free", network: "global", captcha: "none", evidence: "0.40.0：本机实测 200，JSON 数组；开源小网站索引，对端 pool_role=reserve，rps 1.0" },
  // 0.40.0 · 垂直档（槽模型）
  "sogou-video": { browser: "no-browser", billing: "free", network: "cn", captcha: "high", slot: "video", evidence: "0.40.0：2026-12-03 本机探针 v.sogou.com/v 直连 20/20 卡，/vc/np 小写 base32 解出真链（bilibili 等）；偶发反爬需 cookie 复用" },
   // 0.40.0 · Phase 3b：wiki/dev 槽 HTTP 档（证据等级见 spec §6）
   wikipedia: { browser: "no-browser", billing: "free", network: "global", captcha: "none", slot: "wiki", evidence: "0.40.0 E1：同代理下 zh|en.wikipedia API 200（需自定义 UA，无 UA 429）；list=search + utf8=1，复用 platform.ts" },
   stackoverflow: { browser: "no-browser", billing: "free", network: "global", captcha: "none", slot: "dev", evidence: "0.40.0 E1：api.stackexchange.com/2.3/search/advanced 直连 200/22KB，配额在 body(quota_remaining)；与 platform_search 同 URL 去重" },
   csdn: { browser: "no-browser", billing: "free", network: "cn", captcha: "none", slot: "dev", evidence: "0.40.0 E1：so.csdn.net/api/v3/search JSON 直连 200（顺序 30/30）；页面 HTML 是 SPA 壳不可抽；并发 ≤2，502/444 归 transient" },
   so_51cto: { browser: "no-browser", billing: "free", network: "cn", captcha: "high", slot: "dev", evidence: "0.40.0 E3 blocked：so.51cto.com `_0x` 混淆 + `EO_Bot_Ssid` 反爬壳，仅登记不发请求（spec §6：无 E1 禁写选择器）" },
};
/** 取标签；未知 id 返回全 no-browser/unknown 安全壳（不抛，UI 侧直接画）。 */
export function tagsForEngine(id: string): EngineTags {
  return ENGINE_TAGS[id] || { browser: "no-browser", billing: "free", network: "global", captcha: "none", evidence: "unknown engine id" };
}

/** 跨轴 AND、轴内 OR（spec R4）；filter 空/缺 = 不筛选原样返回。 */
export function filterEnginesByTags<T extends { id: string }>(list: T[], filter: Partial<Record<AxisId, string[]>>): T[] {
  if (!filter) return [...list];
  const axes = Object.keys(filter).filter((axis) => Array.isArray(filter[axis as AxisId]) && filter[axis as AxisId]!.length > 0);
  if (!axes.length) return [...list];
  return list.filter((item) => {
    const tags = ENGINE_TAGS[item.id];
    if (!tags) return false;
    return axes.every((axis) => {
      const values = filter[axis as AxisId]!;
      const value = axisTagValue(tags, axis as AxisId);
      return value !== undefined && values.includes(value);
    });
  });
}

/** 按轴统计各标签值数量（筛选条 chip 计数用）。 */
export function tagCounts(list: { id: string }[]): Record<AxisId, Record<string, number>> {
  const out = {} as Record<AxisId, Record<string, number>>;
  for (const axis of TAG_AXES) {
    out[axis.id] = {};
    for (const value of axis.values) out[axis.id][value] = 0;
  }
  for (const item of list || []) {
    const tags = ENGINE_TAGS[item.id];
    if (!tags) continue;
    for (const axis of TAG_AXES) {
      const value = axisTagValue(tags, axis.id);
      if (value !== undefined && value in out[axis.id]) out[axis.id][value] += 1;
    }
  }
  return out;
}

/** 按结果槽筛选（轴内 OR）；slots 空/缺 = 原样返回。缺省 slot 按 web 算。 */
export function filterEnginesBySlot<T extends { id: string }>(list: T[], slots: Slot[]): T[] {
  if (!slots || !slots.length) return [...list];
  return list.filter((item) => slots.includes(slotOf(item.id)));
}

/** 按结果槽统计各槽数量（含缺省 web；未登记 id 不计）。 */
export function slotCounts(list: { id: string }[]): Record<Slot, number> {
  const out = {} as Record<Slot, number>;
  for (const s of SLOT_ORDER) out[s] = 0;
  for (const item of list || []) {
    if (!ENGINE_TAGS[item.id]) continue;
    out[slotOf(item.id)] += 1;
  }
  return out;
}
