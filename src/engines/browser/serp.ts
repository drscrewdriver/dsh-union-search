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
  extractRows,
  isSelfHostUrl,
  selectForPresentation,
  type RowKind,
  type RowResult,
  type RowSpec,
} from "./row-extract";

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
       */
      quickSearchOptions?: {
        slotKey?: string
        proxy?: string
        headless?: boolean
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
      }
    | { ok: false; finalUrl?: string; statusCode?: number; html?: string; truncated?: boolean; error?: string }
    | null
    | undefined
  >;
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
  /** 真机备注（写进返回体的 note，方便排查）。 */
  note?: string;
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

function classifyBaidu({ attrs, url }: { attrs: Record<string, string>; url: string }): RowKind {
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
      `https://yandex.com/search/?text=${encodeURIComponent(q)}${page > 1 ? `&p=${page - 1}` : ""}`,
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
};

/**
 * ⚠️ 已知**不支持**的引擎（写在代码里而不是文档里，避免下次重新踩）：
 *   - toutiao：真链在 `search/jump?url=<嵌套编码>`，必须二次解码，且 `[?&]url=` 命中
 *     row-extract 的 DEFAULT_REJECT。要支持需先解嵌套。
 *   - quark：`_____tmd_____/punish` 风控 + `[class*=card]` 过于宽泛（15~39 命中，含大量非结果卡）。
 *   - ~~mojeek~~：**已转正**（0.23.0-rc.8）——代理 + 有头 + 人工过一次验证码后 10/10 真链。
 *     早先「IP 级封禁、有头也过不去」的结论是错的：那次用的是**未过验证码的冷 profile**。
 *   - ~~ecosia~~：**已转正**（0.23.0-rc.9）——人工过一次 Cloudflare 后 10/10 真链。
 *     早先「403 挑战页」的结论同样只对冷 profile 成立（和 mojeek 同一类错误）。
 *   - brave：走代理 + 有头 **200 / 329 KB / 真结果页**，但每个结果卡的 `<a href>` 是
 *     `/go/v1#<base64>` 点击跟踪壳，真链不在 DOM 里（只在 `<cite>` 里显示域名 + 面包屑）。
 *     要支持得先做 /go/v1 解析（每结果一次请求）；暂不做，避免给出半错的 URL。
 */
export const UNSUPPORTED_SERP_ENGINES = ["toutiao", "quark", "brave"] as const;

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
  /** 是否无头；缺省 true。有头是运行时接管，不是常规配置。 */
  headless?: boolean;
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
}

export type BrowserSearchResult =
  | { ok: true; value: BrowserSearchValue }
  | { ok: false; code: string; message: string; value?: Partial<BrowserSearchValue> };

const DEFAULT_MAX = 10;
const MAX_MAX = 50;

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
  const proxy = typeof request.proxy === "string" ? request.proxy.trim() : "";
  const slotKey = typeof request.slotKey === "string" ? request.slotKey.trim() : "";
  const headedRequested = request.headless === false;
  const quickSearchOptions =
    proxy || slotKey || headedRequested
      ? {
          ...(slotKey ? { slotKey } : {}),
          ...(proxy ? { proxy } : {}),
          ...(headedRequested ? { headless: false } : {}),
        }
      : undefined;

  const url = engine.buildUrl(query, page);
  let rendered;
  try {
    rendered = await svc.fetchRenderedHtml(
      {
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
      },
      signal,
    );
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

  // ① 验证码/风控墙：必须在抽取之前判，否则会得到一个「选择器 0 命中」的误导性空数组。
  // 双路径（0.22.0-rc.3）：dsh-browser-cdp 1.17.0 起在页面上下文探测 humanCheck，
  // 字段存在即**采信**（DOM/JS 特征页面内判定最准）；字段缺失（老 transport）
  // 退回 detectDomesticBotWall 关键词匹配。
  const hc = rendered.humanCheck;
  const landed = String(finalUrl ?? "");
  const wall = hc && typeof hc.detected === "boolean"
    ? (hc.detected ? (hc.kind ?? "generic") : "")
    : detectDomesticBotWall(finalUrl, html);
  if (wall) {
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
        (landed !== "" && landed !== url ? ` (landed on ${landed})` : ""),
      value: { engine: engineId, engineLabel: engine.label, query, finalUrl, statusCode },
    };
  }

  // ② 抽取
  const all = extractRows(html, engine.spec);
  const includeKinds = Array.isArray(request.includeKinds) && request.includeKinds.length > 0
    ? request.includeKinds
    : (["web"] as RowKind[]);
  const maxResults = Math.min(Math.max(Math.floor(Number(request.maxResults) || DEFAULT_MAX), 1), MAX_MAX);
  const visible = selectForPresentation(all, { includeKinds, max: maxResults });

  if (all.length === 0) {
    // 落到这里说明既不是验证码、也不是选择器对——多半是搜索引擎改版或落到了别的页。
    return {
      ok: false,
      code: "empty-serp",
      message:
        `no result containers matched (engine "${engineId}", selector "${engine.spec.row}") - ` +
        `the SERP layout may have changed, or the browser landed on a non-result page`,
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
  // 0.23.0-rc.5（egress Phase 3 / task_3.2）：外网浏览器档（真机 200/10 真链）。
  yandex_browser: "yandex",
  // 0.23.0-rc.8：Mojeek —— 代理 + 有头 + 人工过一次验证码后 10/10（同日真机）。
  mojeek_browser: "mojeek",
  // 0.23.0-rc.9：Ecosia —— 人工过一次 Cloudflare 后 10/10（同日真机）。
  ecosia_browser: "ecosia",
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
export const BROWSER_EXPLICIT_ONLY = ["so360_browser", "sogou_browser", "yandex_browser", "mojeek_browser", "ecosia_browser"];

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
  egress?: { slotKey?: string; proxy?: string; headless?: boolean },
): Promise<{ sources: Array<{ url: string; title?: string; snippet?: string; publishedAt?: string }>; truncated: boolean }> {
  const res = await browserSearch(
    svc,
    {
      engine: engineId,
      query,
      maxResults: maxResults ?? 10,
      includeKinds: ["web"],
      ...(egress?.slotKey ? { slotKey: egress.slotKey } : {}),
      ...(egress?.proxy ? { proxy: egress.proxy } : {}),
      ...(egress?.headless === false ? { headless: false } : {}),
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
