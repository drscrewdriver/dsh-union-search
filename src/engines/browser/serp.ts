// 浏览器 SERP 桥（0.24.0 · 段 4 MVP）
//
// 目标：把「模拟人在浏览器里访问搜索引擎 → 读结构体」接成一条可调用的链路。
// 分工：
//   抓取 → dsh-browser-cdp 的 `browser-fetch` 服务（携带用户登录态，真实浏览器渲染）
//   抽取 → ./row-extract.ts 的 extractRows（按容器循环，不走 .first()）
//   判定 → engines/common.ts 的 detectDomesticBotWall（命中即报错，绝不返回空数组）
//
// 为什么不做 URL 还原：真机实测三家都提供了现成真链位置——
//   百度 容器自身 [mu]（20/20）、360 子节点 a[data-mdurl]、搜狗 .r-sech[data-url]。
//   头条的 search/jump?url= 是嵌套壳，需要解码，留到下一版。
//
// 这里只做**单引擎单请求**，不做回退链/冷却/并发——那是 MVP 之后的事。
import { detectDomesticBotWall } from "../common";
import {
  extractCardText,
  extractRows,
  isSelfHostUrl,
  isUsableResultUrl,
  selectForPresentation,
  type RowKind,
  type RowResult,
  type RowSpec,
} from "./row-extract";
import { extractBaiduImageRows } from "./vertical-extract";
import { extractGoogleVideoRows, extractGoogleShortsRows, extractGoogleImageRows, extractGoogleNewsRows } from "./vertical-extract";

/**
 * 浏览器实例的窗口形态（dsh-browser-cdp ≥1.22.0 的可选三态）。
 *
 * 为什么不是布尔：1.22.0 起「无头」不再只有是/否两种答案——
 *   - `auto`（默认）= 无头起步，撞上人机验证才升级成可见窗口；
 *   - `headless` = 钉死无头，撞墙直接报 bot-wall，**绝不弹窗**；
 *   - `headed` = 一上来就有头（外网档的既有做法）。
 * 本插件只**透传**这个值；老 transport 收到字符串会当未知字段忽略（行为同 1.21）。
 */
export type BrowserWindowMode = 'auto' | 'headless' | 'headed'

/**
 * 传输层（dsh-browser-cdp ≥1.35.0）browser-fetch 附带的反机器人验证记录。
 * 通用识别（URL/标题/正文/humanCheck）与整页证据落盘都在传输层完成；本插件只消费。
 */
export interface TransportVerification {
  suspected: boolean;
  signals: string[];
  evidence: { ok: true; dir: string; files: string[]; signals: string[] } | { ok: false; error: string };
  note?: string;
}

/** browser-fetch 服务的最小结构契约（只依赖我们用到的那个方法）。 */
export interface BrowserFetchService {
  fetchRenderedHtml(
    req: {
      url: string
      waitUntil?: string
      maxBytes?: number
      timeoutMs?: number
      headers?: Record<string, string>
      /** dsh-browser-cdp ≥1.18.0：端点不可达时拉起临时 Chrome（独立 profile）。 */
      quickSearch?: boolean
      /**
       * dsh-browser-cdp ≥1.20.0：实例池出口。同一个出口复用同一个槽；
       * 换出口会在下次取用时杀旧建新（--proxy-server 是进程级参数）。
       *
       * ≥1.22.0：`headless` 可传三态字符串（`BrowserWindowMode`），布尔仍然可用
       * （`true`=headless、`false`=headed），缺省 `auto`。
       */
      quickSearchOptions?: {
        slotKey?: string
        proxy?: string
        headless?: boolean | BrowserWindowMode
        allowHeadedTakeover?: boolean
      }
    },
    signal?: AbortSignal,
  ): Promise<
    | {
        ok: true
        finalUrl?: string
        statusCode?: number
        html?: string
        truncated?: boolean
        /** 1.17.0：transport 页面上下文探测的人机验证信号；老 transport 无此字段。 */
        humanCheck?: { detected: boolean; kind: string | null }
        /** dsh-browser-cdp ≥1.35.0：验证页信号 + 证据留存位置；老 transport 无此字段（可选降级）。 */
        verification?: TransportVerification
      }
    | { ok: false; finalUrl?: string; statusCode?: number; html?: string; truncated?: boolean; error?: string; verification?: TransportVerification }
    | null
    | undefined
  >;
  /**
   * 可选（dsh-browser-cdp ≥ 1.20.0-rc.17）：跟着跳转壳走一趟，只回答最终地址。
   * 老 transport 没有它——消费方必须 `typeof` 探测，「没有」是常态不是错误。
   */
  resolveUrl?(
    req: {
      url: string
      timeoutMs?: number
      quickSearch?: boolean
      quickSearchOptions?: {
        slotKey?: string
        proxy?: string
        headless?: boolean | BrowserWindowMode
        allowHeadedTakeover?: boolean
      }
    },
    signal?: AbortSignal,
  ): Promise<{ ok: true; url: string } | { ok: false; error: { code: string; message: string } }>
}

/** 单引擎定义：URL 怎么拼 + DOM 怎么抽。 */
export interface SerpEngine {
  /** 引擎 id（与 registerSearchProvider 的 engine key 同名，便于对照）。 */
  id: string;
  /** 人类可读名。 */
  label: string;
  /** 拼搜索 URL。 */
  buildUrl(query: string, page: number): string;
  /** 容器抽取规格。 */
  spec: RowSpec;
  /**
   * 自定义行抽取（0.41.85 浏览器垂直档）。给了它就用它代替 `extractRows(engine.spec)`：
   * 百度图片的真图地址/源页地址藏在详情链接的 `objurl` / `fromurl` 查询参数里（且二次编码），
   * 不是 DOM 文本，RowSpec 的「选一个子节点取文本/属性」表达不了，故单开一个钩子。
   * `spec` 仍保留（文档 / 排障 / 兜底一致性），但本引擎不靠它抽行。
   */
  extract?: (html: string) => RowResult[];
  /** 真机备注（写进返回体的 note，方便排查）。 */
  note?: string;
  /**
   * 该引擎的结果 href 是**跳转壳**，真链必须让浏览器逐条跟随（0.23.0-rc.11）。
   *
   * 目前只有 brave：href 是 `/go/v1#<密文>`，服务端拿不到目标（fragment 不发给服务器），
   * 只能靠页面 JS 解密后 location.replace。开启后，抽取阶段拿到的 URL 只是**中间态**，
   * 必须经 `svc.resolveUrl` 换成真链——**解析不出来的行会被丢弃**，绝不把壳当结果交出。
   */
  resolveLinks?: boolean;
  /** 需要解析跳转壳的引擎默认展开多少条（缺省 5；百度视频用 10）。 */
  resolveLinksDefault?: number;
  /**
   * 抽取到 0 张卡时的**额外提示**（0.23.0-rc.11）。
   *
   * 为什么需要：空数组的通用诊断是「选择器失效或落到非结果页」，但 brave 真机实测过一种
   * 第三种情况——**冷 profile 返回 188 KB 空壳**（标题就是 search.brave.com、零结果、零验证码
   * 标记），通用文案会把人引向「改版了」的死路。这类引擎必须自己说清怎么救。
   */
  emptyHint?: string;
  /**
   * 搜索前必须先访问的预热 URL（2026-12-04，google 的 `/ncr`）。
   *
   * 为什么是独立字段而不是拼进 `buildUrl`：Google 的 No-Country-Redirect 是**状态建立**动作，
   * 不是 URL 参数。实测证据（有头 + socks5）：
   *   · `.com/search?…&ncr=1`            → 落 `google.com.hk`（**参数无效**）
   *   · 先导航 `.com/ncr` 再搜 `.com`    → 真留在 `www.google.com`（len 也更大）
   * 所以必须在同一条 CDP 连接/同一个 tab 里先走一趟预热，再跑 `buildUrl`。
   *
   * 失败时的语义：预热失败**不阻断**搜索（最多是落点被重定向到 .com.hk，
   * 结果仍可能有效）；只在 notes 里记一句，让用户知道渠道没压住。
   */
  warmup?: string;
  /**
   * AI 摘要卡片的类名判据（0.39.0-rc.5 · Phase G）。
   *
   * 为什么需要单独一个字段：AI 摘要块**没有可点真链**，过不了 `spec.row` 的 URL 校验，
   * 但它和普通网页卡共用 `.c-container` 容器。只有类名（+ `spec.classify`）能把两者分开。
   *
   * ⚠️ 这是**启发式**：真机样本尚未覆盖全部 AI 卡变体，选择器需要后续真机复核后收敛。
   * 因为 `aiWaitMs` 默认 `0`、`"ai"` 也不在默认 `includeKinds` 里，猜错的代价只是
   * 「多一条不进 sources 的 note」或「AI 卡被归到 ai/aggregate 而依旧不出现」。
   */
  aiClassRe?: RegExp;
  /**
   * 百度 AI 摘要的「有界等待」预算（ms，0.39.0-rc.5 · Phase G）。
   *
   * 背景：AI 摘要是**假异步**——首屏 HTML 里还没有它，几秒后才由页面 JS 插入。
   * transport 只有 `fetchRenderedHtml` / `resolveUrl`，**没有 `waitForSelector`**（且本计划
   * 明令不碰 dsh-browser-cdp），所以「等待」只能用**一次有界重渲染**近似：
   * 睡 `aiWaitMs`，再整页取一次，然后只捡 AI 文本。
   *
   * 语义（与 plan/task_G.2 对齐）：
   *   - `0`（默认）→ **完全跳过**，不产生任何额外请求，行为与今天逐字节一致；
   *   - `>0` → 首屏没捡到 AI 文本时，最多再做**一次**重渲染；硬上限 `Math.min(aiWaitMs, 8000)`；
   *     重渲染失败/超时只记 note，绝不影响已有结果。
   */
  aiWaitMs?: number;
}

/**
 * 百度 tpl → kind。
 *
 * 真机实测（2026-11-30，11 个 .c-container）：`www_index` × 5（真网页）、
 * `sg_kg_entity_san` × 1（百科，真链）、`new_baikan_index` × 1（百科卡但落在
 * `nourl.ubs.baidu.com` —— **没有可点真链**）、`recommend_list` × 1、`rel_base_realtime` × 1、
 * `bk_polysemy` × 1、外加 1 个无 tpl 无 mu 的广告位（被 row-extract 自然丢弃）。
 *
 * **判定顺序很关键**：先看「URL 能不能点」，再看 tpl。早期把 tpl 判定放在前面，
 * 导致 `new_baikan_index`（nourl.ubs 占位）被标成 baike 塞进呈现层——真机抓到的实际错误。
 * 没有真链的卡不论 tpl 叫什么，都不该给用户。
 */
const BAIDU_BAIKE_TPL = /sg_kg_entity|bk_polysemy|baikan_index|baike/i;

/**
 * 百度 AI 摘要卡的类名判据（0.39.0-rc.5 · Phase G）。
 *
 * 真机依据有限：AI 摘要块与普通结果卡共用 `.c-container`，且**没有真链**（这点已被
 * `classifyBaidu` 的 `isSelfHostUrl` 分支独立证实——`new_baikan_index` 那类卡同样落在
 * `nourl.ubs.baidu.com`）。所以这里只按类名做**保守**识别，宁可漏判（→ 落到 aggregate/other，
 * 依旧不进 sources）也不误判（→ 把普通网页卡标成 ai，同样不进 sources，但会多一条 note 噪音）。
 */
const BAIDU_AI_CLASS = /(?:^|\s)(?:ai[-_]?(?:summary|answer|answer-card)|aianswer|deepsearch[-_]?ai|result-op\s+ai)(?:\s|$)/i;

function classifyBaidu({ attrs, classes, url }: { attrs: Record<string, string>; classes: string; url: string }): RowKind {
  // ⓪ AI 摘要（Phase G）：**最先判**——它既没有真链也不该被当成 aggregate 丢掉文本，
  // 但文本走 notes 旁路（见 browserSearch），所以这里只需要一个准确的 kind 标记。
  if (BAIDU_AI_CLASS.test(classes) || BAIDU_AI_CLASS.test(String(attrs.tpl ?? ""))) return "ai";
  // ① 无真链（占位域 / 站内聚合）→ aggregate，优先于任何 tpl 判定
  if (isSelfHostUrl(url)) return "aggregate";
  const tpl = String(attrs.tpl ?? "");
  // ② 有真链的百科卡
  if (BAIDU_BAIKE_TPL.test(tpl)) return "baike";
  if (tpl === "www_index") return "web";
  // ③ 未识别的新卡型：不猜成 web（会把视频/贴吧塞给 LLM），标 other 让呈现层默认滤掉。
  return tpl ? "other" : "web";
}

/** 已支持引擎表。键是 engine id。 */
export const SERP_ENGINES: Record<string, SerpEngine> = {
  // 0.41.4（改动 3c）：Bing 浏览器档 —— 接续档，只在 HTTP 路径撞上 low-relevance 降级时
  // 定向插入链中一次（不进 auto 链、不进 BROWSER_FALLBACK_ENGINES、不进 BROWSER_EXPLICIT_ONLY）。
  //
  // 为什么需要它：bing 的 HTTP 路径在「无 JS/cookie」时会被服务端换成降级 SERP
  // （b_algo 块数照常 10，内容只按首个 token 出，如 `exit code 0xE0000008 …` → 10 条 exit
  // 词典页）。浏览器档带 JS + cookie，天然绕开这条降级路径（findings F3 的双路对照）。
  //
  // 选择器真机取证（2026-12-12，cn.bing.com/search?q=python+asyncio+gather&mkt=zh-CN）：
  //   `#b_results > li.b_algo` 命中 **10** 行；`h2` / `h2 a[href]` / `.b_caption p`
  //   三项各 **10/10** 命中；10 条全是真链（csdn/docs.python.org/tencent-cloud/…）。
  //   li 的 class 有 `b_algo` 与 `b_algo b_vtl_deeplinks` 两种，故行选择器用 `li.b_algo`。
  bing: {
    id: "bing",
    label: "Bing",
    buildUrl: (q, page) =>
      `https://cn.bing.com/search?q=${encodeURIComponent(q)}&mkt=zh-CN${page > 1 ? `&first=${(page - 1) * 10 + 1}` : ""}`,
    spec: {
      row: "#b_results > li.b_algo",
      url: { from: "child", sel: "h2 a", attr: "href" },
      title: "h2",
      snippet: ".b_caption p",
      baseUrl: "https://cn.bing.com/",
    },
    note: "接续档：真机 10/10 行、h2/h2 a/.b_caption p 各 10/10 命中；⚠ 翻页 first= 在无会话 cookie 时不生效（见 src/engines/free/bing.ts 顶部实测记录），maxResults>10 只能给 10 条",
  },
  baidu: {
    id: "baidu",
    label: "百度",
    buildUrl: (q, page) =>
      `https://www.baidu.com/s?ie=utf-8&wd=${encodeURIComponent(q)}${page > 1 ? `&pn=${(page - 1) * 10}` : ""}`,
    spec: {
      row: "#content_left .c-container",
      url: { from: "self", attr: "mu" },
      title: ".t",
      snippet: ".c-abstract",
      baseUrl: "https://www.baidu.com/",
      classify: classifyBaidu,
    },
    note: "mu 属性 10/11 覆盖（第 11 个是无 tpl 无 mu 的广告位，被自然丢弃）；零 URL 还原；实测零验证码",
    // Phase G：AI 摘要默认**关**（0 = 不产生任何额外请求），AI 文本只进 notes 不进 sources。
    aiClassRe: BAIDU_AI_CLASS,
    aiWaitMs: 0,
  },
  so360: {
    id: "so360",
    label: "360 搜索",
    buildUrl: (q, page) => `https://www.so.com/s?q=${encodeURIComponent(q)}${page > 1 ? `&pn=${page}` : ""}`,
    spec: {
      row: "li.res-list",
      url: { from: "child", sel: "a[data-mdurl]", attr: "data-mdurl" },
      title: "h3",
      snippet: ".res-desc",
      baseUrl: "https://www.so.com/",
    },
    note: "a[data-mdurl] 真链；部分 li 无该属性会被自然跳过",
  },
  sogou: {
    id: "sogou",
    label: "搜狗",
    buildUrl: (q, page) => `https://www.sogou.com/web?query=${encodeURIComponent(q)}${page > 1 ? `&page=${page}` : ""}`,
    spec: {
      row: ".vrwrap",
      url: { from: "child", sel: ".r-sech", attr: "data-url" },
      title: "h3",
      snippet: ".text-layout",
      baseUrl: "https://www.sogou.com/",
    },
    note: "⚠️ 真机 4/4 次触发图片点选验证码；需先在浏览器里人工过一次，之后的 cookie 可复用 2-3 次",
  },
  // 0.23.0-rc.4（egress Phase 3 / task_3.1）：Yandex —— **唯一**在真机复测里跑通的
  // 外网浏览器档：走代理 + 有头窗口时 200 / 584 KB / 「found 44 thousand results」，
  // 10 个 .serp-item 全部带真链（chat.deepseek.com / www.deepseek.com/en/ …）。
  // 无头会被 SmartCaptcha 拦（需要接管成有头过一次，profile 里留下 cookie 后可用）。
  // 选择器全部由 test/fixtures/engines/yandex-serp-deepseek.html（真机切 4 个 .serp-item）校准。
  yandex: {
    id: "yandex",
    label: "Yandex",
    buildUrl: (q, page) =>
      `https://yandex.com/search/?text=${encodeURIComponent(q)}&lang=${encodeURIComponent(yandexLang())}` +
      `${page > 1 ? `&p=${page - 1}` : ""}`,
    spec: {
      row: ".serp-item",
      url: { from: "child", sel: "a.OrganicTitle-Link, a.organic__url, a", attr: "href" },
      title: ".OrganicTitle-LinkText, .organic__url-text, h2",
      snippet: ".OrganicTextContentSpan, .text-container",
      baseUrl: "https://yandex.com/",
    },
    note: "走代理+有头实测 10/10 真链；无头会撞 SmartCaptcha（需接管过一次）",
  },
  // 0.23.0-rc.8（egress Phase 3.6）：Mojeek —— 用户实测「走 http 代理 30987 过机器人后可用」，
  // 我们自己复测同样成立：代理 + 有头 + 人工过一次验证码后，真机 200 / 10 条
  // （title「deepseek - Mojeek Search」，body 2.5 KB），10/10 全真链、零 URL 还原。
  // 选择器由 test/fixtures/engines/mojeek-serp-deepseek.html（真机切 6 个 li）校准。
  mojeek: {
    id: "mojeek",
    label: "Mojeek",
    buildUrl: (q, page) =>
      `https://www.mojeek.com/search?q=${encodeURIComponent(q)}${page > 1 ? `&s=${(page - 1) * 10}` : ""}`,
    spec: {
      row: "ul.results-standard li",
      url: { from: "child", sel: "a.ob, h2 a.title", attr: "href" },
      title: "h2",
      snippet: "p.s",
      baseUrl: "https://www.mojeek.com/",
    },
    note: "代理+有头+人工过验证码后 10/10 真链；其中 3 条是 clu-result 聚合卡（数据层保留，呈现层按 kind 筛）",
  },
  // 0.23.0-rc.9（egress Phase 3.7）：Ecosia —— 用户人工过掉 Cloudflare 后复测 10/10 真链。
  // 真机（2026-12-01，代理 30987 + 有头）：title「deepseek - Ecosia」，body 2.7 KB，
  // article.result × 10，"Search region: Singapore" 证明走的是代理出口。
  // ⚠️ 真链在 a.result__link（data-test-id=result-link）；同卡里还有 learn-more/report 两个
  // 噪音链接，指向 support.ecosia.org / support.google.com——只认 result__link 才不会抽歪。
  ecosia: {
    id: "ecosia",
    label: "Ecosia",
    buildUrl: (q, page) =>
      `https://www.ecosia.org/search?q=${encodeURIComponent(q)}${page > 1 ? `&p=${page}` : ""}`,
    spec: {
      row: "article.result",
      url: { from: "child", sel: "a.result__link, a[data-test-id=result-link]", attr: "href" },
      title: ".result__title",
      snippet: ".result__description",
      baseUrl: "https://www.ecosia.org/",
    },
    note: "Cloudflare 挑战：冷 profile 需人工过一次；过了之后 10/10 真链（a.result__link）",
  },
  // 0.23.0-rc.11：Brave —— 唯一需要「逐条跟随」的引擎。
  //   · 主结果的 href 是 `/go/v1#<密文>`（AES 载荷：版本 + nonce + iat 头 + 加密体），
  //     fragment **不发给服务器**，所以 HTTP 层无从解析；真链由页面 JS 解密后 location.replace。
  //   · 因此抽取只拿到**壳**，必须经 svc.resolveUrl 换成真链（resolveLinks: true），
  //     解析不出来的行会被丢弃——绝不把 /go/v1 当结果交出去。
  //   · cite 的展示面包屑 ≠ 真链（第 1 张卡 cite 写 `deepseek.com › en`，真链是
  //     `https://www.deepseek.com/harness/`），所以它只能当 displayUrl 参考，不能当 url。
  //   · 选择器由 evidence/html/brave-headed.html（真机 20 张卡：18 web + 2 cluster）校准；
  //     只取 data-type="web"：cluster 卡是多结果聚合，语义与前缀都不同。
  brave: {
    id: "brave",
    label: "Brave Search",
    buildUrl: (q, page) =>
      `https://search.brave.com/search?q=${encodeURIComponent(q)}${page > 1 ? `&offset=${(page - 1) * 10}` : ""}`,
    spec: {
      row: 'div.snippet[data-pos][data-type="web"]',
      url: { from: "child", sel: 'a[href^="/go/v1#"]', attr: "href" },
      title: ".search-snippet-title, .title",
      snippet: ".generic-snippet .content, .snippet-description, .description",
      baseUrl: "https://search.brave.com/",
    },
    resolveLinks: true,
    emptyHint:
      "冷 profile 下 Brave 会返回**没有结果的空壳**（标题就是 search.brave.com、零验证码标记）：" +
      "在同一个有头窗口里打开 search.brave.com 完成一次真实搜索，再重试即可（之后该 profile 正常）",
    note: "真链需逐条跟随 /go/v1（浏览器端解密；实测 5 条共约 20 s，因为每条都要加载落地页），默认只展开前 5 条；cite 面包屑不等于真链",
  },
  // 0.24.10（browser-google-cookie-split / task_B.1）：Google（.com 域）。
  //   · 走 udm=14（Web-only 结果页）：DOM 比全量页小得多、JS 依赖少。
  //     代价是拿不到图片/视频/知识面板卡——搜索场景本来也只用 web 结果。
  //   · **必须预热**：`ncr: true` 时先单独导航 `https://www.google.com/ncr`
  //     建立 No-Country-Redirect 状态，之后的 `.com` 搜索才不会被 302 到 `.com.hk`。
  //     2026-12-04 有头实测：不预热 → 落 `google.com.hk`；预热后 → 真留在 `www.google.com`。
  //     ⚠️ `ncr=1` 拼在搜索 URL 上**无效**（服务端照旧重定向），必须是独立导航。
  //   · 显式点名才跑（BROWSER_EXPLICIT_ONLY）：自动链里跑外网浏览器 = 用户什么都没点就开窗。
  google: {
    id: "google",
    label: "Google",
    buildUrl: (q, page) =>
      `https://www.google.com/search?q=${encodeURIComponent(q)}&udm=14&hl=en&num=10${page > 1 ? `&start=${(page - 1) * 10}` : ""}`,
    spec: {
      // udm=14 的结果卡容器：#rso 下的 div.MjjYud（新版）；老版落 #search 下的同类容器。
      row: "#rso div.MjjYud, #search div.MjjYud",
      url: { from: "child", sel: "a[href^='http']", attr: "href" },
      title: "h3",
      snippet: ".VwiC3b, [data-sncf]",
      baseUrl: "https://www.google.com/",
    },
    // 预热：在跑 buildUrl 之前，先访问这个 URL 建立会话状态（同一条 CDP 连接内）。
    warmup: "https://www.google.com/ncr",
    note: "udm=14 Web 档 + /ncr 预热（否则被 302 到 .com.hk）；命中 reCAPTCHA/同意书会明确报 bot-wall",
  },
  // google_hk_browser：显式走 HK 域。
  // 为什么单开一个引擎而不是给 google 加参数：`.com` 和 `.com.hk` 是**两个不同的落点**，
  // 不是同一个东西的两个名字。代理出口在 HK/SG 时，`.com` 会被服务端 302 到 `.com.hk`，
  // 所以「想要 .com 结果」和「想要 HK 本地结果」是两种明确不同的意图，必须能分别点名。
  // 实测（2026-12-04，有头 + socks5）：`.com.hk` 直搜 20 rows，无需预热。
  google_hk: {
    id: "google_hk",
    label: "Google (HK)",
    buildUrl: (q, page) =>
      `https://www.google.com.hk/search?q=${encodeURIComponent(q)}&udm=14&hl=en&num=10${page > 1 ? `&start=${(page - 1) * 10}` : ""}`,
    spec: {
      row: "#rso div.MjjYud, #search div.MjjYud",
      url: { from: "child", sel: "a[href^='http']", attr: "href" },
      title: "h3",
      snippet: ".VwiC3b, [data-sncf]",
      baseUrl: "https://www.google.com.hk/",
    },
    note: "HK 域落点，无需预热；与 google_browser 的区别是「明确要 HK 结果」而非「被重定向到 HK」",
  },
};

/** 搜索语言（yandex 的 `lang=`）。由 `cfg.browserSearchLang` 写入，env 优先于它。 */
let searchLangOverride = "";

/**
 * 写入搜索语言（`cfg.browserSearchLang` 的落点）。
 *
 * 为什么用模块级变量而不是给 `buildUrl` 加参数：`SerpEngine.buildUrl` 的签名被
 * 五家引擎共用，为一个 yandex-only 的字段改公共签名，等于让另外四家都背上一个
 * 用不到的参数。这里是一次「配置 → 纯函数」的单向注入，没有第二份真相。
 */
export function setBrowserSearchLang(value: unknown): void {
  searchLangOverride = String(value ?? "").trim();
}

/**
 * 解析 yandex 的 `lang=`（0.39.0-rc.3 / task_C.1）。
 *
 * 为什么必须加：yandex 的 URL 此前**零语言参数**，同一句中文查询在默认出口下
 * 返回的是俄文为主的 SERP（结果里混大量 .ru 站点）。`lang` 直接影响界面语言与
 * 召回语言，比 `lr`（地区）更贴近「用户说的是中文」这个事实。
 *
 * 优先级（按「谁更接近用户此刻的语言」排）：
 *   1. `DSH_LANG` / `DSH_LOCALE` —— 宿主注入的当前界面/对话语言，最贴近此刻
 *   2. `cfg.browserSearchLang` —— 用户显式钉死（经 `setBrowserSearchLang` 注入）
 *   3. `"en"` —— 兜底。不给 `"ru"`：yandex 的默认语言是俄文，兜底成 en 才是「不变差」。
 *
 * 归一化只取前 2–3 个字母并小写：yandex 的 `lang` 认两字母码（`zh-CN` → `zh`），
 * 传 `zh-CN` 过去它不认，会静默退回默认。
 */
export function yandexLang(
  env: Record<string, string | undefined> = typeof process === "undefined" ? {} : process.env,
  override: string = searchLangOverride,
): string {
  const raw = String(env.DSH_LANG || env.DSH_LOCALE || override || "en").trim().toLowerCase();
  const m = raw.match(/^[a-z]{2,3}/);
  return m ? m[0] : "en";
}

/**
 * Google 的验证码/同意书判据（0.24.10 / task_B.3）。
 *
 * 为什么不只靠通用 humanCheck：Google 的两种拦截形态与国内引擎完全不同——
 *   · `/sorry/index`：reCAPTCHA 拦截页（落点 URL 本身就变了）；
 *   · `consent.google.com`：EU/首次访问的同意书，DOM 正常但没有任何结果卡。
 * 两者若落进「选择器 0 命中」分支，会被报成 empty-serp，排查方向直接跑偏。
 */
function detectGoogleWall(finalUrl: string, html: string): string {
  const landed = String(finalUrl ?? "");
  if (/\/sorry\//i.test(landed)) return "google-recaptcha";
  if (/consent\.google\.com/i.test(landed)) return "google-consent";
  if (/id="captcha-form"|g-recaptcha|unusual traffic/i.test(html)) return "google-recaptcha";
  return "";
}

/**
 * 百度安全验证判据（0.39.0-rc.2 / task_B.1）。
 *
 * 为什么不能只靠 humanCheck：百度是**导航到 `ds_svcp.html` 之后**才渲染滑块 UI，
 * 而 transport 的探针在 t≈0ms 就跑——那时 DOM 里还没有任何验证特征，`detected:false`
 * 是必然结果（实测；这也是本计划「缺口 B」的根因）。但 `finalUrl` 那一刻已经变了，
 * 所以落点判定不依赖 DOM，能补上探针的假阴性。
 *
 * 三类落点（2026-12-04 实测遇到的）：
 *   · `/ds_svcp.html`：百度滑块验证页本体
 *   · `bioc-static.cdn.bcebos.com`：验证页的静态宿主（run3 落点）
 *   · `wappass.baidu.com` / `verify.baidu.com`：通行证侧验证（图片点选/短信）
 * 文本兜底留给「落点没变但页面已经换成验证 UI」的情况。
 */
function detectBaiduVerifyWall(finalUrl: string, html: string): string {
  const landed = String(finalUrl ?? "");
  if (/ds_svcp\.html|bioc-static\.cdn\.bcebos\.com/i.test(landed)) return "baidu-verify";
  if (/wappass\.baidu\.com|verify\.baidu\.com/i.test(landed)) return "baidu-verify";
  if (/百度安全验证|拖动滑块匹配曲线|校验失败，请再试一次/.test(html)) return "baidu-verify";
  return "";
}

/**
 * ⚠️ 已知**不支持**的引擎（写在代码里而不是文档里，避免下次重新踩）：
 *   - toutiao：真链在 `search/jump?url=<嵌套编码>`，必须二次解码，且 `[?&]url=` 命中
 *     row-extract 的 DEFAULT_REJECT。要支持需先解嵌套。
 *   - quark：`_____tmd_____/punish` 风控 + `[class*=card]` 过于宽泛（15~39 命中，含大量非结果卡）。
 *   - ~~mojeek~~：**已转正**（0.23.0-rc.8）——代理 + 有头 + 人工过一次验证码后 10/10 真链。
 *     早先「IP 级封禁、有头也过不去」的结论是错的：那次用的是**未过验证码的冷 profile**。
 *   - ~~ecosia~~：**已转正**（0.23.0-rc.9）——人工过一次 Cloudflare 后 10/10 真链。
 *     早先「403 挑战页」的结论同样只对冷 profile 成立（和 mojeek 同一类错误）。
 *   - ~~brave~~：**已转正**（0.23.0-rc.11）——真链确实不在 DOM（`/go/v1#<密文>`，服务端拿不到），
 *     但**浏览器自己走一趟能解**：页面 JS 解密后 location.replace，实测 4/4 成功、0.5–1.8 s/条。
 *     代价是每条结果一次导航，所以做成 `resolveLinks`（默认只展开前 5 条）。
 */
export const UNSUPPORTED_SERP_ENGINES = ["toutiao", "quark"] as const;

export interface BrowserSearchRequest {
  engine?: string;
  query?: string;
  /** 呈现层条数上限，默认 10，1~50。 */
  maxResults?: number;
  /** 呈现层保留哪些 kind，默认 ["web"]。传 ["web","baike"] 可放开百科卡。 */
  includeKinds?: RowKind[];
  /** 第几页，默认 1。 */
  page?: number;
  /**
   * 端点不可达时是否让 transport 拉起一个临时 Chrome（dsh-browser-cdp ≥1.18.0）。
   *
   * 为什么默认 true：ego-cli 通道下没有可 CDP 连的浏览器是**常态**，而不是
   * 异常——若默认 false，`*_browser` 引擎在主流配置下永远不可用。临时 Chrome
   * 用独立 profile（不带登录态），搜索 SERP 不需要登录，代价可接受。
   * 老 transport（<1.18.0）会忽略这个字段，行为不变。
   */
  quickSearch?: boolean;
  /**
   * 本次抓取走哪个浏览器出口（0.23.0-rc.3 起）。由上层
   * `resolveBrowserEgress(cfg, engine)` 决定，本层只负责透传：
   *   - `proxy` 空/缺省 → 直连（`direct` 槽）；
   *   - 有值 → 该槽的 Chrome 带 `--proxy-server` 启动。
   * 老 transport（<1.20.0）忽略整个字段，行为不变。
   */
  proxy?: string;
  /** 池键；缺省由 transport 决定（'direct'）。 */
  slotKey?: string;
  /**
   * 窗口形态（1.22.0 起可选三态，缺省 `auto`）。
   *
   * - `auto` = 无头起步，撞上人机验证才升级成可见窗口（既有行为，默认）；
   * - `headless` = 钉死无头，撞墙直接报 bot-wall，绝不弹窗；
   * - `headed` = 一上来就有头。
   *
   * 布尔仍然可用（`true`=headless、`false`=headed），老调用方不受影响。
   * 本层只透传，不解释；判定在 transport（dsh-browser-cdp 的 browser-fetch）。
   */
  headless?: boolean | BrowserWindowMode;
  /**
   * 跳转壳引擎（目前只有 brave）最多解析多少条真链，默认 5，上限 20，0 = 不解析。
   *
   * 为什么不是「全解析」：每条要一次真实导航（实测 0.5–1.8 s），10~18 条就是 10–30 s，
   * 把 45 s 的抓取预算吃光。默认 5 条是「够用且可预测」的折中，调用方想多要就显式抬。
   */
  resolveLinks?: number;
  /** 解析阶段总预算（ms），默认 20000，夹在 1s–40s；超预算立刻停并记 note。 */
  resolveBudgetMs?: number;
}

export interface BrowserSearchValue {
  engine: string;
  engineLabel: string;
  query: string;
  finalUrl: string;
  statusCode: number;
  /** 数据层条数（含百科/聚合卡）。 */
  allCount: number;
  /** 呈现层条数（喂给 LLM 的）。 */
  visibleCount: number;
  /** 各 kind 计数，便于判断「是不是抽歪了」。 */
  kindCounts: Record<string, number>;
  /** 呈现层结果。 */
  sources: RowResult[];
  /** 数据层全量（只有显式要求时才带，避免把百科卡混进模型上下文）。 */
  all?: RowResult[];
  htmlBytes?: number;
  truncated?: boolean;
  notes: string[];
  /** task_7.8：命中验证墙时的墙类型（slider / baidu-verify / suspected-verification-page …）。 */
  wall?: string;
  /** task_7.8：strong = humanCheck 或落点/标题硬信号命中；suspected = 0 结果后按疑似验证页信号判定。 */
  verifyGrade?: "strong" | "suspected";
  /** task_7.8：证据留存结果 { ok, dir, files, signals } 或 { ok:false, error, signals }。 */
  evidence?: Record<string, unknown>;
  humanCheck?: { detected: boolean; kind: string | null } | null;
}

export type BrowserSearchResult =
  | { ok: true; value: BrowserSearchValue }
  | { ok: false; code: string; message: string; value?: Partial<BrowserSearchValue> };

const DEFAULT_MAX = 10;
const MAX_MAX = 50;

/**
 * 可中断的等待（Phase G 的「有界等待」用）。
 *
 * 为什么要可中断：`signal` 一断（宿主取消 / 上层超时），一次 8 s 的裸 `setTimeout`
 * 会让调用方在取消后继续挂 8 s 才返回。这里把 abort 变成「立刻 resolve」，
 * 让取消语义在等待段也成立。
 */
function sleepAbortable(ms: number, signal?: AbortSignal): Promise<void> {
  if (!(ms > 0)) return Promise.resolve();
  if (signal?.aborted) return Promise.resolve();
  return new Promise<void>((resolve) => {
    const done = () => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    };
    const onAbort = () => {
      clearTimeout(timer);
      done();
    };
    const timer = setTimeout(done, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function kindCounts(rows: RowResult[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const row of rows) out[row.kind] = (out[row.kind] ?? 0) + 1;
  return out;
}

/**
 * 跑一次浏览器 SERP 搜索。
 *
 * 返回值语义（与 MVP 验收 M1~M4 对齐）：
 *   - 成功：`{ok:true, value:{sources:[...]}}`，且 `sources` 里**没有跳转壳 URL**
 *   - 验证码：`{ok:false, code:"bot-wall"}`，**不是空数组**
 *   - 选择器没命中：`{ok:false, code:"empty-serp"}`，带 finalUrl 让人知道落到哪了
 *   - 服务不在位：`{ok:false, code:"browser-unavailable"}`，提示装/启用 dsh-browser-cdp
 */
export async function browserSearch(
  svc: BrowserFetchService | null | undefined,
  request: BrowserSearchRequest,
  signal?: AbortSignal,
): Promise<BrowserSearchResult> {
  const engineId = String(request.engine ?? "").trim().toLowerCase();
  const query = String(request.query ?? "").trim();
  const page = Math.max(1, Math.floor(Number(request.page) || 1));

  if (!engineId) {
    return { ok: false, code: "bad-request", message: "engine is required" };
  }
  if (!query) {
    return { ok: false, code: "bad-request", message: "query is required" };
  }
  const engine = SERP_ENGINES[engineId];
  if (!engine) {
    const unsupported = (UNSUPPORTED_SERP_ENGINES as readonly string[]).includes(engineId);
    return {
      ok: false,
      code: unsupported ? "engine-unsupported" : "unknown-engine",
      message: unsupported
        ? `engine "${engineId}" is a known-but-unsupported browser SERP target (URL resolution not implemented yet); supported: ${Object.keys(SERP_ENGINES).join(", ")}`
        : `unknown browser SERP engine "${engineId}"; supported: ${Object.keys(SERP_ENGINES).join(", ")}`,
    };
  }
  if (!svc || typeof svc.fetchRenderedHtml !== "function") {
    return {
      ok: false,
      code: "browser-unavailable",
      message:
        "dsh-browser-cdp's browser-fetch service is not reachable - install/enable dsh-browser-cdp (>=1.15.0) and restart dsh",
    };
  }

  // 0.23.0-rc.3：把这个引擎的出口折成 transport 的 quickSearchOptions。
  // 全空时**不传**（保留 1.18 行为，也避免在日志里出现含义不清的 proxy:''）。
  //
  // 1.22.0：窗口形态改为**透传三态**而不是只认 `false`。旧写法 `headless === false` 只
  // 能把「有头」这一个方向传下去——`'headless'`（钉死无头、撞墙也不弹窗）会被静默丢掉，
  // 上层以为配了不弹窗，实际撞墙照样升级成可见窗口。缺省仍不传 = transport 的 `auto`。
  const proxy = typeof request.proxy === "string" ? request.proxy.trim() : "";
  const slotKey = typeof request.slotKey === "string" ? request.slotKey.trim() : "";
  const windowMode: BrowserWindowMode | undefined =
    request.headless === false ? "headed"
      : request.headless === true ? undefined // legacy true = 1.20 默认（无头起步 + 可升级），保持不变
        : typeof request.headless === "string" ? request.headless : undefined;
  const quickSearchOptions =
    proxy || slotKey || windowMode !== undefined
      ? {
          ...(slotKey ? { slotKey } : {}),
          ...(proxy ? { proxy } : {}),
          ...(windowMode !== undefined ? { headless: windowMode } : {}),
        }
      : undefined;

  const url = engine.buildUrl(query, page);

  // 2026-12-04：会话状态预热（google 的 `/ncr`）。
  // 必须在**主搜索之前**、同一个 transport 会话里跑一趟，否则服务端会把 `.com` 302 到 `.com.hk`。
  // 失败**不阻断**：最多是渠道没压住（落点被重定向），结果仍可能有效，所以在 notes 里记一句。
  let warmupFailure = "";
  if (typeof engine.warmup === "string" && engine.warmup !== "") {
    try {
      const warm = await svc.fetchRenderedHtml(
        {
          url: engine.warmup,
          waitUntil: "load",
          maxBytes: 200_000,
          // 预热只是「建立会话状态」，不需要等页面完全稳定；给短预算免得拖慢主请求。
          timeoutMs: 15_000,
          quickSearch: request.quickSearch !== false,
          ...(quickSearchOptions ? { quickSearchOptions } : {}),
        },
        signal,
      );
      if (!warm || warm.ok !== true) {
        const e = (warm as { error?: { code?: string; message?: string } } | null)?.error;
        warmupFailure = e?.code ? `${e.code}: ${e.message ?? ""}` : "warmup-failed";
      }
    } catch (error) {
      warmupFailure = error instanceof Error ? error.message : String(error);
    }
  }

  // Phase G（0.39.0-rc.5）：主抓取请求体抽成变量，供 AI 摘要的「有界重渲染」原样复用
  // （只覆写 timeoutMs）。抽出来是为了保证两次请求的出口/窗口形态/头**逐字段一致**——
  // 手抄一份最容易在后续加字段时只改一处，重渲染悄悄跑在另一套出路上。
  const mainReq: Parameters<BrowserFetchService["fetchRenderedHtml"]>[0] = {
        url,
        waitUntil: "load",
        maxBytes: 3_000_000,
        // 0.23.0-rc.7：外网档（有头 + 代理 + 冷 profile）真机实测单次要 28–30 s，
        // 原来 30 s 的预算正好卡在边界上。45 s 留出余量，又不至于让真失败等太久。
        timeoutMs: 45_000,
        // 0.22.0-rc.3：带引擎首页 referer，降低「无来源直跳」的风控特征。
        // 白名单头由 transport 侧把关（cookie 被整体拒绝），这里只管给。
        headers: { referer: engine.spec.baseUrl },
        // 0.22.0-rc.5：默认允许 transport 在无 CDP 端点时拉起临时 Chrome。
        // ego-cli 通道下没有可连的浏览器是常态，断言默认 true 才能让 *_browser 可用。
        quickSearch: request.quickSearch !== false,
        // 0.23.0-rc.3：出口透传。只带非空项——把 proxy:'' 显式传下去会让 transport
        // 认为「出口=空串」，与「没配代理」在日志里无法区分。
    ...(quickSearchOptions ? { quickSearchOptions } : {}),
  };
  let rendered;
  try {
    rendered = await svc.fetchRenderedHtml(mainReq, signal);
  } catch (error) {
    return {
      ok: false,
      code: "fetch-failed",
      message: `browser fetch threw: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
  if (!rendered || rendered.ok !== true) {
    // browser-fetch 的 error 是结构体 {code, message}（1.15.0 起就不是字符串）。
    // 早期直接 `${why}` 拼出 "[object Object]"，把真实失败原因整个吞掉——
    // 真机排障时连"浏览器没起来"和"页面加载失败"都分不清。这里逐层取。
    const errObj = (rendered as { error?: unknown } | null | undefined)?.error;
    const why = typeof errObj === "string"
      ? errObj
      : errObj && typeof errObj === "object"
        ? (() => {
            const e = errObj as { code?: unknown; message?: unknown };
            const code = typeof e.code === "string" ? e.code : "";
            const msg = typeof e.message === "string" ? e.message : "";
            return code && msg ? `${code}: ${msg}` : code || msg || JSON.stringify(errObj);
          })()
        : "";
    return {
      ok: false,
      code: "fetch-failed",
      message: `browser fetch failed${why ? `: ${why}` : ""} (url: ${url})`,
    };
  }

  const html = String(rendered.html ?? "");
  const finalUrl = String(rendered.finalUrl ?? url);
  const statusCode = typeof rendered.statusCode === "number" ? rendered.statusCode : 200;
  const notes: string[] = [];
  if (engine.note) notes.push(engine.note);
  if (rendered.truncated) notes.push("HTML 截断：超出传输字节预算，结果可能不全（结果数偏少不代表该引擎无更多结果）");
  // 预热失败的可见化：不阻断结果，但必须让调用方知道「渠道可能没压住」。
  if (warmupFailure !== "") {
    notes.push(`会话预热失败（${engine.warmup}）：${warmupFailure} —— 落点可能被服务端重定向，结果按实际落点为准`);
  }

  // ① 验证码/风控墙：必须在抽取之前判，否则会得到一个「选择器 0 命中」的误导性空数组。
  // 双路径（0.22.0-rc.3）：dsh-browser-cdp 1.17.0 起在页面上下文探测 humanCheck，
  // 字段存在即**采信**（DOM/JS 特征页面内判定最准）；字段缺失（老 transport）
  // 退回 detectDomesticBotWall 关键词匹配。
  const hc = rendered.humanCheck;
  const landed = String(finalUrl ?? "");
  // 全部 fallback 判据（0.39.0-rc.2 / task_B.2）。
  // 为什么要抽成函数：旧代码在 `hc.detected === false` 时**只**给 google 跑 fallback，
  // 其余引擎一律采信「没检测到」，于是百度滑块页（探针在 t≈0ms 跑，DOM 还没渲染）
  // 落进 empty-serp，被报成「选择器 0 命中」——缺口 B 的假阴性就是这么来的。
  // detected === true 时仍直接采信 `hc.kind`，优先级不变（页面内判定最准）。
  const detectAll = () =>
    detectGoogleWall(finalUrl, html) || detectBaiduVerifyWall(finalUrl, html) || detectDomesticBotWall(finalUrl, html);
  const wall = hc && typeof hc.detected === "boolean"
    ? (hc.detected ? (hc.kind ?? "generic") : detectAll())
    // humanCheck 缺席（老 transport）时同样跑全部 fallback。
    : detectAll();
  // 0.41.91（方向修正）：反机器人验证页的通用识别与整页证据留存已下沉到传输层
  // dsh-browser-cdp（FetchRenderedOk.verification，≥1.35.0，见其 src/antibot-evidence.ts）。
  // 本插件只消费传输层的记录，并负责搜索层的决定：命中即中断、不自动重试、不换引擎。
  const transportVerification = rendered.verification;
  const evidenceValue = (signals: string[]) =>
    transportVerification && transportVerification.evidence
      ? { ...transportVerification.evidence, signals }
      : { ok: false, error: "transport provided no verification evidence (requires dsh-browser-cdp >= 1.35.0)", signals };
  if (wall) {
    const wallSignals = [...new Set([
      ...(transportVerification?.signals ?? []),
      ...(hc && hc.detected === true ? [`humanCheck:${hc.kind ?? "generic"}`] : []),
    ])];
    const wallEvidence = evidenceValue(wallSignals);
    return {
      ok: false,
      code: "bot-wall",
      message:
        (wall === "generic"
          ? `engine "${engineId}" landed on an anti-bot verification page (captcha)`
          : `${wall} served an anti-bot verification page (captcha)`) +
        ` - solve it in the ego-LITE browser window (the plain-Chrome window WITHOUT a space button, NOT your ego app) at: ${url}` +
        // 落点与请求地址不同时必须把落点说出来：obscura 实测 run3 跳到
        // bioc-static.cdn.bcebos.com/pages/ds_svcp.html，只说 baidu.com/s?wd=…
        // 会让人以为「百度结果页被判成验证码」，其实页面早被重定向走了。
        (landed !== "" && landed !== url ? ` (landed on ${landed})` : "") +
        // 0.39.0-rc.3（task_D.1）：说清「怎么过」和「过完怎么办」。
        // 旧文案只指了路（去哪个窗口），没说两步关键动作：滑块得**用手拖**（脚本模拟轨迹
        // 过不去，也不该做），以及过完之后**不用重新配任何东西**——同一 profile 会复用，
        // 直接重试即可。缺这两句时，用户过完验证码仍然不知道下一步该干什么。
        `; if it is a slider, drag it by hand (a scripted drag does not pass); once solved the same browser profile is reused, so just retry this search` +
        (transportVerification?.note ?? ""),
      value: {
        engine: engineId,
        engineLabel: engine.label,
        query,
        finalUrl,
        statusCode,
        wall,
        verifyGrade: "strong",
        evidence: wallEvidence,
        humanCheck: hc ?? null,
      },
    };
  }

  // ② 抽取
  let all = typeof engine.extract === "function" ? engine.extract(html) : extractRows(html, engine.spec);

  // ②-b 百度 AI 摘要（0.39.0-rc.5 · Phase G）。
  //
  // 为什么放在抽取之后：它**不产出行**——AI 块没有可点真链，过不了 `extractRows` 的 URL
  // 校验，任何「塞进 rows/sources」的写法都会让 LLM 拿到一条点不开的来源。文本只能走 notes。
  //
  // 为什么默认零行为：`aiWaitMs === 0` 时整段跳过，连一次 `extractCardText` 都不做，
  // 保证默认配置下的请求次数/返回体与 rc.4 **逐字节一致**（AI 是七项里价值最低的，
  // 不能因为它给默认路径加任何成本）。
  const aiWaitRaw = Math.min(Math.max(Math.floor(Number(engine.aiWaitMs) || 0), 0), 8000);
  if (engineId === "baidu" && engine.aiClassRe && aiWaitRaw > 0) {
    let aiText = extractCardText(html, engine.spec.row, engine.aiClassRe);
    if (aiText === "") {
      // 有界等待：transport 没有 waitForSelector（且本计划不碰 dsh-browser-cdp），
      // 所以「等 AI 出现」只能近似成「睡一会儿再整页取一次」。**只做一次**，不做轮询——
      // 轮询会把 45 s 抓取预算吃穿，而 AI 摘要本身不是搜索结果的一部分。
      await sleepAbortable(aiWaitRaw, signal);
      try {
        const again = await svc.fetchRenderedHtml(
          { ...mainReq, timeoutMs: Math.max(aiWaitRaw + 15_000, 20_000) },
          signal,
        );
        if (again && again.ok === true) {
          const againHtml = String(again.html ?? "");
          aiText = extractCardText(againHtml, engine.spec.row, engine.aiClassRe);
          if (aiText === "") {
            notes.push(`AI 摘要重渲染后仍未命中（等待 ${aiWaitRaw} ms）——该页本次没有 AI 摘要块`);
          }
        } else {
          const e = (again as { error?: { code?: string; message?: string } } | null)?.error;
          const why = e?.code ? `${e.code}: ${e.message ?? ""}` : "no-html";
          notes.push(`AI 摘要重渲染失败（等待 ${aiWaitRaw} ms）：${why} —— 已有结果不受影响`);
        }
      } catch (error) {
        notes.push(
          `AI 摘要重渲染抛错（等待 ${aiWaitRaw} ms）：${error instanceof Error ? error.message : String(error)} —— 已有结果不受影响`,
        );
      }
    }
    // 只截断到 300 字：AI 摘要动辄上千字，整段灌进 notes 会挤占结果通道。
    if (aiText !== "") notes.push(`百度 AI 摘要（未经核实）：${aiText}`);
  }

  // ③ 跳转壳解析（0.23.0-rc.11）：brave 的 href 只是中间态，真链要让浏览器逐条跟随。
  if (engine.resolveLinks === true && all.length > 0) {
    const limit = Math.min(
      Math.max(Math.floor(Number(request.resolveLinks ?? engine.resolveLinksDefault ?? DEFAULT_RESOLVE_LINKS)) || 0, 0),
      MAX_RESOLVE_LINKS,
    );
    // 1.22.0：同 browserSearch 的主抓取——形态三态整条透传，别在这里退化成只认 `false`
    // （否则 brave 的真链解析会以另一套形态跑，同一个引擎两种行为）。
    const qsOpts = request.proxy || request.slotKey || windowMode !== undefined
      ? {
          ...(request.slotKey ? { slotKey: request.slotKey } : {}),
          ...(request.proxy ? { proxy: request.proxy } : {}),
          ...(windowMode !== undefined ? { headless: windowMode } : {}),
        }
      : undefined;
    const pass = await resolveTrackingRows(all, svc, {
      limit,
      budgetMs: Math.min(Math.max(Number(request.resolveBudgetMs) || DEFAULT_RESOLVE_BUDGET_MS, 1000), 40_000),
      perUrlMs: DEFAULT_RESOLVE_PER_URL_MS,
      quickSearch: request.quickSearch !== false,
      ...(qsOpts ? { quickSearchOptions: qsOpts } : {}),
      ...(signal ? { signal } : {}),
    });
    notes.push(...pass.notes);
    const extracted = all.length;
    all = pass.rows;
    if (all.length === 0) {
      // 抽取成功但一条真链都没展开：这是**解析失败**，不是「没有结果」，也不能退回壳。
      return {
        ok: false,
        code: "resolve-failed",
        message:
          `engine "${engineId}" extracted ${extracted} result card(s) but resolved 0 of them to a real URL ` +
          `(tracking-shell resolution failed: ${pass.notes.join("; ")})`,
        value: { engine: engineId, engineLabel: engine.label, query, finalUrl, statusCode },
      };
    }
  }

  const includeKinds = Array.isArray(request.includeKinds) && request.includeKinds.length > 0
    ? request.includeKinds
    : (["web"] as RowKind[]);
  const maxResults = Math.min(Math.max(Math.floor(Number(request.maxResults) || DEFAULT_MAX), 1), MAX_MAX);
  const visible = selectForPresentation(all, { includeKinds, max: maxResults });

  if (all.length === 0) {
    // 0.41.91：抽取 0 行时，传输层若已判定落点是疑似验证页（verification.suspected），按 bot-wall 报，
    // 不让假阴性被报成 empty-serp（选择器改版）误导排查方向；证据由传输层留存。
    const suspicion = transportVerification;
    if (suspicion && suspicion.suspected === true) {
      return {
        ok: false,
        code: "bot-wall",
        message:
          `engine "${engineId}" extracted 0 results and the landed page looks like an anti-bot verification page ` +
          `(signals: ${suspicion.signals.join(", ")}) - not selector drift; landed on: ${landed || finalUrl || url}` +
          (suspicion.note ?? ""),
        value: {
          engine: engineId,
          engineLabel: engine.label,
          query,
          finalUrl,
          statusCode,
          wall: "suspected-verification-page",
          verifyGrade: "suspected",
          evidence: evidenceValue(suspicion.signals),
          humanCheck: hc ?? null,
          allCount: 0,
          visibleCount: 0,
          kindCounts: {},
          sources: [],
          notes,
        },
      };
    }
    // 落到这里说明既不是验证码、也不是选择器对——多半是搜索引擎改版或落到了别的页。
    return {
      ok: false,
      code: "empty-serp",
      message:
        `no result containers matched (engine "${engineId}", selector "${engine.spec.row}") - ` +
        `the SERP layout may have changed, or the browser landed on a non-result page` +
        // 0.39.0-rc.1（task_A.1）：把落点说出来。这条和上面 bot-wall 的落点后缀是同一个道理——
        // 抽取 0 命中**最常见**的原因不是改版，而是页面被重定向到了验证页/首页/地区页，
        // 而 empty-serp 的旧文案只让人去怀疑选择器，排查方向被引偏。
        // 落点与请求 URL 相同时不加后缀（否则每条空结果都拖一串「落点=自己」的噪音）。
        (landed !== "" && landed !== url ? ` (landed on ${landed})` : "") +
        `${engine.emptyHint ? ` (hint: ${engine.emptyHint})` : ""}`,
      value: {
        engine: engineId,
        engineLabel: engine.label,
        query,
        finalUrl,
        statusCode,
        allCount: 0,
        visibleCount: 0,
        kindCounts: {},
        sources: [],
        notes,
      },
    };
  }

  const counts = kindCounts(all);
  if (visible.length === 0) {
    notes.push(
      `extracted ${all.length} cards but none matched includeKinds=[${includeKinds.join(",")}] ` +
        `(available kinds: ${Object.keys(counts).join(",")})`,
    );
  }

  return {
    ok: true,
    value: {
      engine: engineId,
      engineLabel: engine.label,
      query,
      finalUrl,
      statusCode,
      allCount: all.length,
      visibleCount: visible.length,
      kindCounts: counts,
      sources: visible,
      htmlBytes: html.length,
      truncated: Boolean(rendered.truncated),
      notes,
    },
  };
}

/** 跳转壳解析的默认上限（条）。5 = 一次搜索最多 5 次额外导航，实测 0.5–1.8 s/条。 */
const DEFAULT_RESOLVE_LINKS = 5;
/** 上限（条）：再多就会把 45 s 抓取预算吃穿。 */
const MAX_RESOLVE_LINKS = 20;
/** 解析阶段总预算（ms）。 */
const DEFAULT_RESOLVE_BUDGET_MS = 20_000;
/** 单条解析预算（ms）：一次导航 + 页面解密跳转，实测最慢 1.8 s，10 s 是余量。 */
const DEFAULT_RESOLVE_PER_URL_MS = 10_000;

function hostOfUrl(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return "";
  }
}

/**
 * 把「跳转壳」换成真链（0.23.0-rc.11，目前只有 brave 用）。
 *
 * 三条硬规则：
 *   ① **只留真链**：任何一条解析不出来就丢弃该行——宁少一条，也不把 /go/v1 壳当结果交出去
 *      （壳对模型毫无意义，对用户是陷阱）。
 *   ② **有预算**：条数上限 + 总时长上限，超了立刻停并记 note，让调用方知道「不是没结果，是没展开」。
 *   ③ **不静默降级**：transport 没有 resolveUrl 时返回空 + 说明原因，绝不退回壳 URL。
 */
async function resolveTrackingRows(
  rows: RowResult[],
  svc: BrowserFetchService,
  opts: {
    limit: number
    budgetMs: number
    perUrlMs: number
    quickSearch: boolean
    quickSearchOptions?: { slotKey?: string; proxy?: string; headless?: boolean | BrowserWindowMode }
    signal?: AbortSignal
  },
): Promise<{ rows: RowResult[]; notes: string[] }> {
  const resolveUrl = svc.resolveUrl;
  if (typeof resolveUrl !== "function") {
    return {
      rows: [],
      notes: [
        "跳转壳解析不可用：transport 未提供 resolveUrl（需 dsh-browser-cdp ≥ 1.20.0-rc.17）",
        "该引擎的真链只能让浏览器逐条跟随，缺少这个方法时不会退回壳 URL",
      ],
    };
  }
  if (opts.limit <= 0) {
    return { rows: [], notes: [`resolveLinks=0：该引擎结果需逐条解析真链，本次按配置跳过（${rows.length} 条壳未展开）`] };
  }
  const started = Date.now();
  const out: RowResult[] = [];
  const failures: string[] = [];
  const wanted = Math.min(opts.limit, rows.length);
  for (const row of rows.slice(0, wanted)) {
    if (opts.signal?.aborted) {
      failures.push("aborted");
      break;
    }
    if (Date.now() - started > opts.budgetMs) break;
    let res: Awaited<ReturnType<NonNullable<BrowserFetchService["resolveUrl"]>>> | undefined;
    try {
      res = await resolveUrl.call(svc, {
        url: row.url,
        timeoutMs: opts.perUrlMs,
        quickSearch: opts.quickSearch,
        ...(opts.quickSearchOptions ? { quickSearchOptions: opts.quickSearchOptions } : {}),
      }, opts.signal);
    } catch (error) {
      failures.push(`throw: ${error instanceof Error ? error.message : String(error)}`);
      continue;
    }
    if (!res || res.ok !== true) {
      failures.push(res && res.ok === false ? `${res.error.code}: ${res.error.message}` : "no-result");
      continue;
    }
    const final = String(res.url ?? "").trim();
    const host = hostOfUrl(final);
    // 校验落地地址：必须是可用的外部结果（不能再是壳、不能是 brave 自己的域名）。
    // 谷歌资讯的 /goto 壳若没跳到发布方而是落回谷歌搜索页，也不算真链。
    const googleSearchHost = host === "www.google.com" || /^www\.google\.[a-z.]+$/.test(host);
    if (!isUsableResultUrl(final) || host === "search.brave.com" || host.endsWith(".brave.com") || googleSearchHost) {
      failures.push(`unusable: ${final || "(empty)"}`);
      continue;
    }
    out.push({ ...row, url: final });
  }
  const notes: string[] = [];
  const took = Date.now() - started;
  notes.push(`已展开 ${out.length}/${wanted} 条真链（跳转壳逐条跟随，${took}ms）`);
  if (failures.length > 0) notes.push(`${failures.length} 条解析失败已丢弃（最后错误：${failures[failures.length - 1]}）`);
  if (rows.length > wanted) notes.push(`其余 ${rows.length - wanted} 条未展开（resolveLinks=${opts.limit} 上限）`);
  return { rows: out, notes };
}
/** 已支持引擎 id 列表（供 bridge / 设置页展示）。 */
export function listSerpEngines(): Array<{ id: string; label: string; note?: string }> {
  return Object.values(SERP_ENGINES).map((e) => ({ id: e.id, label: e.label, ...(e.note ? { note: e.note } : {}) }));
}

//#region provider 适配（0.22.0-rc.2）—— 把桥路由能力接成正式搜索源
//
// 命名：统一 `<engine>_browser`（下划线，与 zhihu_global/zhihu_site 同风格）。
// 为什么不用 `browser-baidu`：段 4 计划里写的是连字符，但仓库现有下划线家族已存在，
// 混用会出现 baidu_browser / browser-baidu 两派；用户拍板统一 `_browser` 后缀。
//
// 与 req.engine=baidu（keyed 引擎）的关系：那是百度官方 API（要 BAIDU_API_KEY），
// 本族是**免 key 的浏览器通道**，两者并存不冲突——id 不同、能力不同、计费不同。

/** `<engine>_browser` → 对应 SERP 引擎 id。 */
export const BROWSER_PROVIDER_IDS: Record<string, string> = {
  baidu_browser: "baidu",
  so360_browser: "so360",
  sogou_browser: "sogou",
  // 0.41.4（改动 3c）：Bing 接续档。**不进** BROWSER_EXPLICIT_ONLY（它不是显式专用档，
  // 而是「bing HTTP 降级后自动接续」的档），也**不进** BROWSER_FALLBACK_ENGINES
  // （不能让它被普通回退链带出来，用户无预期地开窗）。
  bing_browser: "bing",
  // 0.23.0-rc.5（egress Phase 3 / task_3.2）：外网浏览器档（真机 200/10 真链）。
  yandex_browser: "yandex",
  // 0.23.0-rc.8：Mojeek —— 代理 + 有头 + 人工过一次验证码后 10/10（同日真机）。
  mojeek_browser: "mojeek",
  // 0.23.0-rc.9：Ecosia —— 人工过一次 Cloudflare 后 10/10（同日真机）。
  ecosia_browser: "ecosia",
  // 0.23.0-rc.11：Brave —— href 是 /go/v1#<密文>，真链靠 resolveUrl 逐条跟随（实测 4/4 解析成功）。
  brave_browser: "brave",
  // 0.24.10：Google —— udm=14 Web 档，显式点名才跑（见 BROWSER_EXPLICIT_ONLY）。
  google_browser: "google",
  // 2026-12-04：HK 域显式落点。与 google_browser 的区别见 SERP_ENGINES.google_hk 注释——
  // 不预热时 `.com` 会被 302 到 `.com.hk`，两者落点相同；预热后才是两个不同渠道。
  google_hk_browser: "google_hk",
};

export const isBrowserProvider = (engine: string): boolean =>
  Object.prototype.hasOwnProperty.call(BROWSER_PROVIDER_IDS, engine);

/**
 * ⚠️ 哪些 `_browser` 引擎**不进自动回退链**（必须显式点名才跑）。
 *
 * 这个区分很重要：`routeEngines` 的 `remaining` 分支会把 `ALL_ENGINES` 里所有
 * 未被禁用的引擎都追加进链——注册进 ALL_ENGINES 就等于「允许自动调用」。
 * 而这两个自动调用只会制造失败：
 *   - `sogou_browser`：真机 4/4 次触发图片点选验证码，自动跑等于每次都失败 + 60s 冷却。
 *   - `yandex_browser`：无头必撞 SmartCaptcha（要人工接管成有头窗口过一次才能拿到 cookie）。
 *     自动跑意味着「用户什么都没点，弹出一个验证码窗口」——比失败更糟。
 *   - `so360_browser`：360 的 HTTP 直连已稳定免 key（实测 10/10），浏览器通道属冗余，
 *     自动调用只会多花一次真浏览器加载（秒级）。
 * 两者仍可显式点名（`engine: "sogou_browser"`）——人工过完验证码后就想直连时有用。
 */
export const BROWSER_EXPLICIT_ONLY = ["so360_browser", "sogou_browser", "yandex_browser", "mojeek_browser", "ecosia_browser", "brave_browser",
  // 0.24.10：Google 同样只显式点名——自动回退链里跑外网浏览器等于「用户什么都没点就开窗」。
  "google_browser",
  // 2026-12-04：HK 域同理，且它是「明确要 HK 结果」的意图，更不该被自动链带出来。
  "google_hk_browser",
  // 0.41.85（2026-12-21）：6 个国内垂直浏览器档 —— 垂直结果不进普通 web 自动回退链（会污染通用搜索），
  // 且搜狗资讯/百度视频在新 profile 下可能需人工过一次墙；统一只显式点名。
  "baidu_news_browser", "baidu_baike_browser", "baidu_image_browser", "baidu_video_browser",
  "sogou_news_browser", "so360_video_browser",
  // 0.41.88（2026-12-21 二轮 E1-ready，task_4.11）：谷歌视频/短视频垂直浏览器档——同样是显式专用垂直档，
  // 且需要 external/proxy 出口（network=global）；不进普通 web 自动回退链。
  "google_video_browser", "google_shorts_browser",
  // 0.41.89（2026-12-21 真机落盘 udm=2）：谷歌图片垂直浏览器档——同上，显式专用 + 需外部出口。
  // 0.41.90（2026-12-21 真机落盘 tbm=nws）：谷歌资讯垂直浏览器档——同上，显式专用 + 需外部出口；真链靠 resolveLinks 逐条跟随 /goto 壳。
  "google_image_browser", "google_news_browser"];

/** 哪些 `_browser` 引擎进默认回退链。只有 baidu_browser：它是百度唯一免 key 通路。 */
export const BROWSER_FALLBACK_ENGINES = ["baidu_browser"];

/**
 * 跑一次 provider 形状的浏览器搜索。
 *
 * 与 `browserSearch` 的差异（**这是两个层次，不要合并**）：
 *   - `browserSearch` 是桥路由的完整诊断形状：带 allCount/kindCounts/notes/finalUrl，
 *     失败分四种 code，供人排查。
 *   - 本函数是 provider 形状：只回 `{sources, truncated}`，**失败一律 throw**。
 *     原因：provider 调用链靠异常来跑 classifyFailure → bot-wall 冷却 / fallback 换引擎。
 *     返回空数组会被当成「这个引擎没结果」而静默继续，正是 M4 要防的失败模式。
 */
export async function searchBrowserProvider(
  engineId: string,
  svc: BrowserFetchService | null | undefined,
  query: string,
  maxResults?: number,
  signal?: AbortSignal,
  /** 0.23.0-rc.3：该引擎的浏览器出口（由 resolveBrowserEgress 算出）。缺省 = 直连。 */
  egress?: { slotKey?: string; proxy?: string; headless?: boolean | BrowserWindowMode },
  /**
   * 0.41.0：结果页码（1 起）。缺省 / 1 = 不写进请求体（与旧行为逐字段一致，缓存 key 也不漂）。
   * 只有 page > 1 才透传 —— 各家 `buildUrl(q, page)` 早已实现偏移，这里补的只是上层接线。
   */
  page?: number,
): Promise<{ sources: Array<{ url: string; title?: string; snippet?: string; publishedAt?: string }>; truncated: boolean }> {
  const pageNum = Math.max(1, Math.floor(Number(page) || 1));
  const res = await browserSearch(
    svc,
    {
      engine: engineId,
      query,
      maxResults: maxResults ?? 10,
      includeKinds: ["web"],
      ...(pageNum > 1 ? { page: pageNum } : {}),
      ...(egress?.slotKey ? { slotKey: egress.slotKey } : {}),
      ...(egress?.proxy ? { proxy: egress.proxy } : {}),
      // 1.22.0：形态三态整条透传（`'headless'` 不再被静默丢掉）。布尔照旧：`false` = headed。
      ...(egress?.headless === false ? { headless: "headed" as BrowserWindowMode }
        : typeof egress?.headless === "string" ? { headless: egress.headless } : {}),
    },
    signal,
  );
  if (!res.ok) {
    // 异常文案要让 classifyFailure 能认出来：bot-wall 已含 "captcha"，其余带引擎名。
    const failed = res as Extract<typeof res, { ok: false }>;
    throw new Error(`engine "${engineId}_browser" failed (${failed.code}): ${failed.message}`);
  }
  return {
    sources: res.value.sources.map((s) => ({
      url: s.url,
      ...(s.title ? { title: s.title } : {}),
      ...(s.snippet ? { snippet: s.snippet } : {}),
      ...(s.publishedAt ? { publishedAt: s.publishedAt } : {}),
    })),
    truncated: Boolean(res.value.truncated),
  };
}
//#endregion

//#region Phase 4（0.40.0）· 浏览器垂直槽矩阵 SLOT_SERP（骨架 + blocked，受 spec §6 证据门禁约束）
//
// 这一区是「四家 × 槽」的**浏览器档**声明表，不是一批可跑的引擎。
// R7 / spec §6 门禁：某格若无 E1 证据，本 Phase **只许写骨架 + blocked 文案，禁写选择器**
// （rowSel/titleSel/linkSel 一律留空）。因此本表刻意不与 ALL_ENGINES / BROWSER_TIER_ENGINES
// 联动注册——那些槽位要么已由 HTTP 垂直档覆盖（coveredBy），要么证据不足（blocked/pending），
// 注册成 live 引擎只会造出「点了必失败」的幽灵档（本仓反复告诫的反模式）。
// 待 G1–G8 人工解锁拿到 E1 后，才把对应格补上选择器并接线七点。
export const SERP_SLOTS = ["news", "baike", "wiki", "image", "video", "shorts", "dev"] as const;
export type SerpSlot = (typeof SERP_SLOTS)[number];
export type SlotEvidence = "E1" | "E2" | "E3";
export type SlotStatus = "ready" | "pending-evidence" | "blocked" | "covered-by-http";

export interface SlotSerpSpec {
  provider: "baidu" | "sogou" | "so360" | "google";
  slot: SerpSlot;
  /** 未来 live 引擎 id（`<provider>_<slot>_browser`）；blocked 格仅占位、不注册。 */
  engineId: string;
  status: SlotStatus;
  evidence: SlotEvidence;
  /** 入口/参数已知时给出（E1/E2 可写；E3 墙后入口未知则留空）。 */
  buildUrl?: (q: string, page: number) => string;
  /** ⚠️ 仅 E1 可填；非 E1 一律 undefined（spec §6 硬门禁）。 */
  rowSel?: string;
  titleSel?: string;
  linkSel?: string;
  /** 该槽特有的墙特征（findings 实测），命中即 bot-wall；不是选择器，允许先写。 */
  wallMarkers?: string[];
  minRows?: number;
  blockedReason?: string;
  /** 该格已由哪个 HTTP 垂直档覆盖（避免重复建浏览器档）。 */
  coveredBy?: string;
  /**
   * 0.41.85（2026-12-21 真机复验解锁）：E1 格的**可执行**抽取规格。
   * 只有 status="ready" 的格才填；模块末尾会用它们实例化真正的 SERP engine。
   */
  rowSpec?: RowSpec;
  /** E1 格的自定义行抽取（百度图片：真链在 detail href 的 objurl/fromurl 参数里）。 */
  extract?: (html: string) => RowResult[];
  /** E1 格需要逐条解析跳转壳（百度视频的 baidu.com/link?url=…）。 */
  resolveLinks?: boolean;
  /** E1 格解析跳转壳的默认条数（缺省 5）。 */
  resolveLinksDefault?: number;
  /** engine label（仅 ready 格用；`<provider>_<slot>` 引擎的展示名）。 */
  label?: string;
  /** E1 真机备注（写进浏览器搜索返回的 notes）。 */
  note?: string;
}

const g = (q: string, udm: string, page: number) =>
  `https://www.google.com/search?q=${encodeURIComponent(q)}&${udm}${page > 1 ? `&start=${(page - 1) * 10}` : ""}`;

/** 四家 × 槽 的浏览器档矩阵（Phase 4 主体，逐格带证据等级与结论）。 */
export const SLOT_SERP: Record<string, Partial<Record<SerpSlot, SlotSerpSpec>>> = {
  baidu: {
    // 2026-12-21 真机复验（ego-lite Chrome 与本机 headless Chrome 均无滑块）：G1 解除，结构入 E1。
    news: {
      provider: "baidu", slot: "news", engineId: "baidu_news_browser", label: "百度资讯（浏览器）",
      status: "ready", evidence: "E1", minRows: 5,
      buildUrl: (q) => `https://www.baidu.com/s?tn=news&wd=${encodeURIComponent(q)}`,
      rowSel: "#content_left > .result-op.c-container, #content_left > .result.old-pmd",
      titleSel: "h3", linkSel: "h3 a",
      rowSpec: {
        row: "#content_left > .result-op.c-container, #content_left > .result.old-pmd",
        url: { from: "child", sel: "h3 a", attr: "href" },
        title: "h3",
        baseUrl: "https://www.baidu.com/",
      },
      note: "2026-12-21 真机 10 卡（9 .result-op.c-container + 1 .result.old-pmd）；标题 h3 10/10；href 发布方直链；无滑块（旧记录 12-03 的滑块未复现）",
    },
    baike: {
      provider: "baidu", slot: "baike", engineId: "baidu_baike_browser", label: "百度百科（浏览器）",
      status: "ready", evidence: "E1", minRows: 3,
      buildUrl: (q) => `https://baike.baidu.com/searchword/?word=${encodeURIComponent(q)}`,
      rowSel: ".search-list-item.J-search-list-item",
      titleSel: "a.result-title", linkSel: "a.result-title",
      rowSpec: {
        row: ".search-list-item.J-search-list-item",
        url: { from: "child", sel: "a.result-title", attr: "href" },
        title: "a.result-title",
        snippet: ".result-content",
        baseUrl: "https://baike.baidu.com/",
      },
      note: "2026-12-21 真机 10 张词条卡（.search-list-item.J-search-list-item）；标题 a.result-title、摘要 .result-content；href baike.baidu.com/item 直链",
    },
    image: {
      provider: "baidu", slot: "image", engineId: "baidu_image_browser", label: "百度图片（浏览器）",
      status: "ready", evidence: "E1", minRows: 8,
      buildUrl: (q) => `https://image.baidu.com/search/index?tn=baiduimage&word=${encodeURIComponent(q)}`,
      rowSel: "div[class*=\"img-cell-\"]", titleSel: "img[alt]", linkSel: "a[class*=\"img-container-\"]",
      rowSpec: {
        row: "div[class*=\"img-cell-\"]",
        url: { from: "child", sel: "a[class*=\"img-container-\"]", attr: "href" },
        title: "img[alt]",
        baseUrl: "https://image.baidu.com/",
      },
      extract: extractBaiduImageRows,
      note: "2026-12-21 真机 30 个 cell / 20 张带 alt 的图；旧类名 cos-masonry-container-item 已不在卡片上。行抽取走 extractBaiduImageRows：url=detail href 里二次编码的 fromurl（源页）→ 缺则 objurl（真图 URL）",
    },
    video: {
      provider: "baidu", slot: "video", engineId: "baidu_video_browser", label: "百度视频（浏览器）",
      status: "ready", evidence: "E1", minRows: 8,
      buildUrl: (q) => `https://www.baidu.com/sf/vsearch?pd=video&tn=vsearch&ie=utf-8&wd=${encodeURIComponent(q)}`,
      rowSel: "div.video_list.video_short", titleSel: ".video-title", linkSel: "a.small_img_con",
      rowSpec: {
        row: "div.video_list.video_short",
        url: { from: "child", sel: "a.small_img_con", attr: "href" },
        title: ".video-title",
        baseUrl: "https://www.baidu.com/",
        acceptShellPatterns: [/^https?:\/\/(?:www\.)?baidu\.com\/link\?url=/i],
      },
      resolveLinks: true, resolveLinksDefault: 10,
      note: "2026-12-21 真机 10 张视频卡（div.video_list.video_short）；标题 .video-title；时长 .video_play_timer；href 是 baidu.com/link?url=… 跳转壳 → resolveLinks 逐条解析真链（默认 10 条），解析失败的行丢弃、绝不退回壳",
    },
  },
  sogou: {
    // 2026-12-21：zixun 入口在 ego-lite profile 下出过 9 张真新闻卡（无 captcha）；但同一入口在
    // 全新 headless/headed Chrome profile 下仍被 302 到 /captcha/?antip=new_hd。→ 墙是"按 profile/出口"的，
    // 引擎可上线（真机结构 E1），但必须如实按 bot-wall 报错并允许人工过验证（auto 形态会升级可见窗口）。
    news: {
      provider: "sogou", slot: "news", engineId: "sogou_news_browser", label: "搜狗资讯（浏览器）",
      status: "ready", evidence: "E1", minRows: 5,
      buildUrl: (q) => `https://www.sogou.com/zixun?tab=news&query=${encodeURIComponent(q)}`,
      rowSel: "li.result-card-wrap", titleSel: ".news-title", linkSel: "a[href]",
      rowSpec: {
        row: "li.result-card-wrap",
        url: { from: "child", sel: "a[href]", attr: "href" },
        title: ".news-title",
        baseUrl: "https://www.sogou.com/",
      },
      note: "2026-12-21 真机（ego-lite profile）9 张新闻卡：li.js-result-card-data.result-card-wrap > article.result-card；标题 span.news-title；发布方直链。⚠️ 新 Chrome profile 同一入口可能被 302 到 /captcha/?antip=new_hd（需人工过验证）；入口是 zixun 而非 web?type=2（后者只混 2 条新闻）",
    },
    baike: {
      provider: "sogou", slot: "baike", engineId: "sogou_baike_browser",
      status: "blocked", evidence: "E3", minRows: 3,
      blockedReason: "2026-12-21 真机复核：sogou.com/baike?tab=baike 入口活着，但 5 张卡 / 12 个链接全部指向 baike.baidu.com、baike.sogou.com/item 为 0 → 无原生搜狗百科内容（聚合百度百科）→ 不单列引擎（避免与百度百科重复）",
    },
    image: {
      provider: "sogou", slot: "image", engineId: "sogou_image_browser",
      status: "blocked", evidence: "E3", minRows: 8,
      blockedReason: "2026-12-21 真机复核：pic.sogou.com 无验证码但 37 个 .img-layout 全是与 query 无关的占位/诱饵图（古装男子/栅栏肖像 8192×5469，query 完全不相关）→ G4 未闭合，需登录态或真人复核，不接",
    },
    video: { provider: "sogou", slot: "video", engineId: "sogou_video_browser", status: "covered-by-http", evidence: "E1", coveredBy: "sogou-video", blockedReason: "列表结构 E1 且 /vc/np 小写 base32 可解真链（G6 消解）→ 已做成 HTTP 档 sogou-video，无需浏览器档" },
  },
  so360: {
    // 其余三槽（news/baike/image）已由 HTTP 档覆盖，不重复建。
    // 2026-12-21 真机：so.com/s?src=video 仍是 7 块下载/官网/广告混排（旧结论成立）；真入口是 tv.360kan.com/s?q=。
    video: {
      provider: "so360", slot: "video", engineId: "so360_video_browser", label: "360 视频（浏览器）",
      status: "ready", evidence: "E1", minRows: 8,
      buildUrl: (q) => `https://tv.360kan.com/s?q=${encodeURIComponent(q)}`,
      rowSel: "li.v-list-item", titleSel: ".v-item__title", linkSel: "a.v-item",
      rowSpec: {
        row: "li.v-list-item",
        url: { from: "child", sel: "a.v-item", attr: "href" },
        title: ".v-item__title",
        snippet: ".v-item__extra",
        baseUrl: "https://tv.360kan.com/",
      },
      note: "2026-12-21 真机：真入口 tv.360kan.com/s?q=（so.com src=video 仍是下载/官网/广告混排，已弃用）；20 张 a.v-item 视频卡（爱奇艺/众播新闻/量子位/哔哩哔哩），标题 .v-item__title、时长 .v-item__time、来源·日期 .v-item__extra；li.v-list-item 里无 a.v-item 的广告/相关搜索会被自然跳过",
    },
  },
  google: {
    // news 2026-12-21 真机落盘 tbm=nws（headless Edge 经代理 30987，424,156 字节）：10 张 div[data-news-cluster-id][data-news-doc-id] 卡，
    //   每卡一个 a.aJWbwf，href = /goto?url=<密文>&gsessionid=… 壳（同页 About 锚 a.Fx4vi 不是结果）→ 抽取器交绝对壳地址，
    //   resolveLinks 逐条跟随（同一出口 curl 该地址实测 302 → finance.biggo.com/news/<uuid> 真发布方 URL）→ E1。
    // wiki 由 wikipedia HTTP 覆盖。
    news: {
      provider: "google", slot: "news", engineId: "google_news_browser", label: "谷歌资讯（浏览器）",
      status: "ready", evidence: "E1", minRows: 5,
      buildUrl: (q, page) => g(q, "tbm=nws&hl=en", page),
      rowSel: "div[data-news-cluster-id][data-news-doc-id] a.aJWbwf", titleSel: "div.n0jPhd", linkSel: "a.aJWbwf",
      rowSpec: {
        row: "div[data-news-cluster-id][data-news-doc-id]",
        url: { from: "child", sel: "a.aJWbwf", attr: "href" },
        title: "div.n0jPhd",
        baseUrl: "https://www.google.com/",
      },
      extract: extractGoogleNewsRows,
      resolveLinks: true, resolveLinksDefault: 5,
      note: "2026-12-21 真机落盘 tbm=nws（headless Edge 经本地 HTTP 代理 30987；424,156 字节）：10 张结果卡 div[data-news-cluster-id][data-news-doc-id]，卡内 a.aJWbwf href 为 /goto?url=<密文>&gsessionid=…（不透明壳）；来源 div.MgUUmf、标题 div.n0jPhd、摘要 div.UqSP2b、时间 div.OSrXXb；真链由 resolveLinks 逐条跟随（302 到发布方；解不出的行丢弃、不交壳），默认展开 5 条",
    },
    // 2026-12-21 二轮：ego 浏览器切到外部代理出口后，image/video/shorts 三档全部正常加载、无 /sorry、DOM 可读（G8 解除）。
    // video / shorts 的真链直接写在卡片属性里（data-curl/data-surl/data-vid）→ E1，已接线为 live 引擎（task_4.11）。
    // image 2026-12-21 真机落盘（udm=2）：100 张 div.vEWxFf 的 data-lpage 直接是源页地址、alt 是标题 → E1，走 extractGoogleImageRows（不点预览）。
    image: {
      provider: "google", slot: "image", engineId: "google_image_browser", label: "谷歌图片（浏览器）",
      status: "ready", evidence: "E1", minRows: 8,
      buildUrl: (q, page) => g(q, "udm=2&hl=en", page),
      rowSel: "div.vEWxFf", titleSel: "img.HsbbGb[alt]", linkSel: "div.vEWxFf[data-lpage]",
      rowSpec: {
        row: "div.vEWxFf",
        url: { from: "self", attr: "data-lpage" },
        title: "img.HsbbGb",
        baseUrl: "https://www.google.com/",
      },
      extract: extractGoogleImageRows,
      note: "2026-12-21 真机落盘 udm=2（headless Edge 经本地 HTTP 代理 30987；udm2.html 2,078,207 字节）：100 张 div.vEWxFf[data-docid][data-lpage]，data-lpage 100/100 为绝对源页 URL 且 0 个 google 域；标题 img.HsbbGb[alt] 100/100 非空；缩略图仅 12/100 为 https（encrypted-tbn0.gstatic.com），其余 data: 占位不当作结果；a[href] 是 /goto?url= 不透明壳 → extractGoogleImageRows 取 data-lpage（源页），不点预览、不退回壳；重复抓取时出口曾返回 /sorry 挑战页",
    },
    video: {
      provider: "google", slot: "video", engineId: "google_video_browser", label: "谷歌视频（浏览器）",
      status: "ready", evidence: "E1", minRows: 5,
      buildUrl: (q, page) => g(q, "udm=vids&hl=en", page),
      rowSel: "div.PmEWq.wHYlTd[data-curl], div.PmEWq.wHYlTd[data-surl]", titleSel: "h3", linkSel: "div.PmEWq.wHYlTd[data-curl]",
      rowSpec: {
        row: "div.PmEWq.wHYlTd[data-curl], div.PmEWq.wHYlTd[data-surl]",
        url: { from: "self", attr: "data-curl" },
        title: "h3",
        snippet: "div.PmEWq.wHYlTd[data-pubr]",
        baseUrl: "https://www.google.com/",
      },
      extract: extractGoogleVideoRows,
      note: "2026-12-21 二轮 ego 代理出口实测（findings）：udm=vids 真实视频结果 h3 ×10；卡片 div.PmEWq.wHYlTd 带 data-curl / data-surl / data-pubr，a[href] 是 /goto?url=… 壳 → 行抽取走 extractGoogleVideoRows 直取卡片属性（只收绝对 http(s) 且非 google 域），壳链绝不交给模型；本条代码按 findings 记录的结构实现，本轮未重新真机抓 DOM",
    },
    shorts: {
      provider: "google", slot: "shorts", engineId: "google_shorts_browser", label: "谷歌短视频（浏览器）",
      status: "ready", evidence: "E1", minRows: 5,
      buildUrl: (q, page) => g(q, "udm=39&hl=en", page),
      rowSel: "div.WVV5ke[data-vid]", linkSel: "div.WVV5ke[data-vid]",
      rowSpec: {
        row: "div.WVV5ke[data-vid], div[data-vid][data-curl], div[data-vid][data-surl]",
        url: { from: "self", attr: "data-surl" },
        baseUrl: "https://www.google.com/",
      },
      extract: extractGoogleShortsRows,
      note: "2026-12-21 三十轮真机校准（headless Edge 经本地 HTTP 代理抓 udm=39 = DeepSeek Harness 落盘 8 张 div.WVV5ke）：真链 = https://www.youtube.com/shorts/<data-vid>（data-curl/data-surl 同值）；标题在 [role=heading] span.Yt787（整卡 innerText 会粘「0:57…YouTube · 作者…日期」，不再用整卡拼接）；发布信息在 span.E51IV（如「YouTube · Mehedi Hasan」），可回退 data-pubr + aria-label",
    },
  },
};

/** 拍平矩阵，供 probe / UI 遍历。 */
export function listSlotSerp(): SlotSerpSpec[] {
  return Object.values(SLOT_SERP).flatMap((bySlot) => Object.values(bySlot).filter(Boolean) as SlotSerpSpec[]);
}

/** 拼某浏览器垂直档的搜索 URL（入口未知的 blocked 格返回 null）。 */
export function buildSlotUrl(provider: string, slot: SerpSlot, query: string, page = 1): string | null {
  const spec = SLOT_SERP[provider]?.[slot];
  if (!spec || typeof spec.buildUrl !== "function") return null;
  return spec.buildUrl(query, Math.max(1, Math.floor(page) || 1));
}

/**
 * 该格能否写选择器（spec §6 硬门禁的可执行判据）：只有 E1 返回 true。
 * 用于 probe 与回归测试断言「非 E1 格的 rowSel/titleSel/linkSel 必须为空」。
 */
export function slotSerpMayHaveSelectors(spec: SlotSerpSpec): boolean {
  return spec.evidence === "E1";
}

/**
 * 0.41.85（2026-12-21 真机复验解锁）：把 E1 的垂直格实例化成真正可跑的 SERP engine。
 *
 * 现状：8 格 ready —— baidu news/baike/image/video、sogou news、so360 video（tv.360kan.com）、google video（udm=vids）、google shorts（udm=39）。
 * 其余仍 blocked / pending-evidence / covered-by-http，**不注册**（不会出现点了必失败的幽灵引擎）。
 * engine key = engineId 去掉 `_browser`（如 `baidu_news`）；`BROWSER_PROVIDER_IDS[engineId] → key`
 * 让既有 `isBrowserProvider(engine)` / `BROWSER_PROVIDER_IDS[engine]` 分派路径零改动可用。
 */
export const SLOT_READY_ENGINE_IDS: string[] = [];
for (const spec of listSlotSerp()) {
  if (spec.status !== "ready" || typeof spec.buildUrl !== "function" || !spec.rowSpec) continue;
  const key = spec.engineId.replace(/_browser$/i, "");
  const rowSpec = spec.rowSpec;
  SERP_ENGINES[key] = {
    id: key,
    label: spec.label ?? `${spec.provider} · ${spec.slot}`,
    buildUrl: spec.buildUrl,
    spec: rowSpec,
    ...(spec.extract ? { extract: spec.extract } : {}),
    ...(spec.resolveLinks ? { resolveLinks: true, resolveLinksDefault: spec.resolveLinksDefault ?? 5 } : {}),
    ...(spec.note ? { note: spec.note } : {}),
  };
  BROWSER_PROVIDER_IDS[spec.engineId] = key;
  SLOT_READY_ENGINE_IDS.push(spec.engineId);
}
//#endregion
