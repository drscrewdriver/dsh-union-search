// SERP 逐容器抽取器（0.24.0 · 段 4）
//
// 为什么需要它：现有 `extractBySelector`（advance.ts:388）里 `const hit = $(sel).first()`
// 是给「单页面的单字段提取」（如文章标题）设计的；SERP 是列表页，必须**按容器循环、每容器取多字段**。
// 实测：3 个 .c-container 各带不同 mu，extractBySelector 只抽出 1 条。
//
// 三层设计（真机实测支撑，见 .agents/plans/browser-serp-bridge/provider-gap-analysis.md §6）：
//   1. URL 位置三家不同 —— 百度在容器自身 [mu]（20/20）、360 在子节点 a[data-mdurl]（5/7）、
//      搜狗在 .r-sech[data-url]。故 url 描述是**分层对象**，不是单个属性名。
//   2. URL 形态必须校验 —— 搜狗同一容器混着真链 / `/link?` 壳 / `?user_ip=183&...` 噪音。
//   3. 结果卡类型（kind）与呈现分离 —— 百科卡在数据层保留，纯网页搜索呈现时可隐藏。
import * as cheerio from "cheerio";

/** URL 取值位置：[from] 决定从容器自身、子节点还是子链接取。 */
export type RowUrlSource =
  | { from: "self"; attr: string }
  | { from: "child"; sel: string; attr: string }
  | { from: "href"; sel: string };

/** 结果卡类型。数据层全保留；呈现层可按键筛。 */
export type RowKind = "web" | "baike" | "news" | "video" | "aggregate" | "ai" | "other";

export interface RowSpec {
  /** 容器选择器。 */
  row: string;
  /** URL 取值位置。 */
  url: RowUrlSource;
  /** 标题选择器（容器内）；空 = 取容器 innerText 首行。 */
  title?: string;
  /** 摘要选择器（容器内）。 */
  snippet?: string;
  /** 日期选择器（容器内）。 */
  date?: string;
  /** 基础 URL，用于相对链接绝对化。 */
  baseUrl?: string;
  /**
   * 允许先收下的「跳转壳」形态（0.41.85 百度视频垂直档）。
   *
   * 默认 reject 表会把 /link?url= 与 baidu.com/link 直接丢掉；但百度视频卡的 href 就是
   * `http://www.baidu.com/link?url=…`，真链在浏览器逐条跟随之后由 resolveLinks 解析。
   * 只有当引擎同时声明 `resolveLinks` 时才应传本字段——抽取阶段收下壳、解析阶段换成真链，
   * 解析失败的行会被丢弃，绝不会把壳交出去。
   */
  acceptShellPatterns?: RegExp[];
  /**
   * 0.41.88（task_4.13）：按**壳种类**声明可收下的跳转壳（比 acceptShellPatterns 更窄、可测）。
   * 只认 ACCEPT_KINDS 里真正有跟随实现的种类（baidu-link / google-goto），其余壳声明了也不会被收下。
   */
  acceptShellKinds?: string[];
  /**
   * 卡片类型判定：(容器属性, 容器选择器类名, 已取到的 url) → RowKind。
   * 不传则一律 "web"。用于百度按 tpl、按 url 域名识别百科卡。
   */
  classify?: (ctx: { attrs: Record<string, string>; classes: string; url: string }) => RowKind;
  /**
   * 是否保留该容器。不传 = 全保留。
   * 注意：**不要在这里过滤百科卡**——百科在数据层要保留，只在呈现层隐藏。
   */
  keepRow?: (ctx: { attrs: Record<string, string>; classes: string }) => boolean;
}

export interface RowResult {
  url: string;
  title?: string;
  snippet?: string;
  publishedAt?: string;
  /** 卡片类型，供呈现层筛选（百科卡 = "baike"）。 */
  kind: RowKind;
  /** 该卡片命中的原始模板标识（百度 tpl / 360 类名等），便于排查。 */
  _tpl?: string;
}

export interface ExtractRowsOptions {
  /** 丢弃非绝对 URL（`?user_ip=...` 这类相对噪音）。默认 true。 */
  requireAbsolute?: boolean;
  /** 默认拒绝的跳转壳 / 噪音模式。可在 spec 上追加。 */
  rejectUrlPatterns?: RegExp[];
}

/** 默认拒绝的 URL 模式：跳转壳 + 搜索引擎自身域。 */
const DEFAULT_REJECT: RegExp[] = [
  // 跳转壳：点了才解析真链，直接给用户等于给壳
  /\/link\?(?:url=|m=)/i,
  /[?&]url=/i,
  // 0.41.88（task_4.13）：三类已归因的跳转/统计壳——不是结果页，默认一律拒绝（只有声明的 acceptShellKinds 才收下供跟随）。
  //   · 360 广告/统计点击壳 e.so.com/search/eclk?p=…（无明文目标，无法展开）
  //   · 搜狗视频播放壳 /vc/np?type=play&link=<base32>（HTTP 档 sogou-video 自己解 base32；浏览器抽取不接）
  //   · 谷歌 /goto?url=…（不透明）与 /url?q=…（明文目标在参数里，也要跟随/解码，不能直接当结果）
  /e\.so\.com\/search\/eclk/i,
  /\/vc\/np\?(?:[^#]*&)?type=play(?:&|#|$)/i,
  /\/\/(?:[\w-]+\.)*google\.[a-z]{2,3}(?:\.[a-z]{2})?\/(?:goto|url)\?/i,
  // 搜索引擎自身域名（不是结果）
  /^https?:\/\/(?:[\w-]+\.)*so\.com\//i,
  /^https?:\/\/(?:[\w-]+\.)*baidu\.com\/link/i,
  // 「大家还在搜」这类站内检索噪音（搜狗实测 `?user_ip=183&bh=1&hintidx=0&query=...`）
  /^\?/,
  /hintidx=/i,
];

/**
 * 站内/聚合卡域名后缀。
 *
 * ⚠️ **命中不丢弃**：这些是「大家还在搜」之类的聚合卡，数据层必须保留，
 * 由 `kind: "aggregate"` 标记后交给呈现层决定是否给模型看（见 selectForPresentation）。
 * 早期实现把它们当无效 URL 丢弃，导致「数据层全保留」的契约失效（测试实测 5→4）。
 */
const SELF_HOSTS = [
  "recommend_list.baidu.com",
  "nourl.ubs.baidu.com",
  "ubs.baidu.com",
];

function isAbsolute(url: string): boolean {
  return /^https?:\/\//i.test(url);
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return "";
  }
}

/** 是否站内/聚合卡域名（recommend_list 等）——用于标记 aggregate，数据层仍保留。 */
export function isSelfHostUrl(url: string): boolean {
  const h = hostOf(url);
  if (!h) return false;
  if (SELF_HOSTS.some((self) => h === self || h.endsWith(`.${self}`))) return true;
  // 真机实测补充：`rel_base_realtime` 这类卡指向搜索引擎自身的 /s?tn=news 站内检索页，
  // 不是外部结果（百度 SERP 实测 2/20 属此形态），同样应标记 aggregate。
  return isSearchEngineSelfUrl(url);
}

/** 搜索引擎自身的站内检索/聚合路径（非外部结果）。 */
const SELF_SEARCH_PATHS: Array<{ host: RegExp; path: RegExp }> = [
  { host: /(^|\.)baidu\.com$/i, path: /^\/s\?/ },
  { host: /(^|\.)so\.com$/i, path: /^\/s\?/ },
  { host: /(^|\.)sogou\.com$/i, path: /^\/(web|s)\?/ },
  { host: /(^|\.)toutiao\.com$/i, path: /^\/search\/jump/ },
];

function isSearchEngineSelfUrl(url: string): boolean {
  try {
    const u = new URL(url);
    const h = u.hostname;
    return SELF_SEARCH_PATHS.some((r) => r.host.test(h) && r.path.test(u.pathname + u.search));
  } catch {
    return false;
  }
}

/** 判断一个候选 URL 是否可作结果链接。 */
export function isUsableResultUrl(url: unknown, extraReject: RegExp[] = []): url is string {
  if (typeof url !== "string") return false;
  const s = url.trim();
  if (!s) return false;
  if (!isAbsolute(s)) return false;
  for (const re of [...DEFAULT_REJECT, ...extraReject]) {
    if (re.test(s)) return false;
  }
  const h = hostOf(s);
  if (!h) return false;
  return true;
}

// ───────────────────── 跳转壳分类（0.41.88 · task_4.13） ─────────────────────
// 为什么单独一张分类表：不同搜索引擎的跳转壳形态不同，**能否展开也各不相同**——有的壳
// 带明文目标（可直接解码，不用发请求），有的只能让浏览器逐条跟随（resolveLinks）。抽取器
// 只要知道「这条 URL 是不是壳、是哪一种」，其余交给调用方决定丢弃 / 解码 / 让浏览器跟随。
export type ShellKind = "baidu-link" | "so360-eclk" | "sogou-vc-play" | "google-goto" | "google-url";

/** 0.41.88（task_4.13）：把结果 URL 归类为已知跳转壳；不是壳返回 null。纯字符串解析，零依赖。 */
export function classifyResultShell(url: unknown): ShellKind | null {
  if (typeof url !== "string") return null;
  const s = url.trim();
  if (!/^https?:\/\//i.test(s)) return null;
  let host = "";
  let pathname = "";
  let search = "";
  try {
    const u = new URL(s);
    host = u.hostname.toLowerCase();
    pathname = u.pathname;
    search = u.search;
  } catch {
    return null;
  }
  const googleHost = host === "google.com" || /(^|\.)google\.[a-z]{2,3}(\.[a-z]{2})?$/i.test(host);
  // 百度：www.baidu.com/link?url=… （浏览器 resolveLinks 跟随；无明文目标可解）
  if ((host === "baidu.com" || host.endsWith(".baidu.com")) && /^\/link$/i.test(pathname) && /[?&]url=/i.test(search)) return "baidu-link";
  // 360 广告/统计点击壳：e.so.com/search/eclk?p=… （无明文目标 → 拒收）
  if (host === "e.so.com" && /^\/search\/eclk$/i.test(pathname)) return "so360-eclk";
  // 搜狗视频播放壳：/vc/np?type=play&link=<base32> （HTTP 档在 free/sogou.ts 解 base32；浏览器抽取不接）
  if ((host === "v.sogou.com" || host === "sogou.com" || host.endsWith(".sogou.com")) && /^\/vc\/np$/i.test(pathname) && /[?&]type=play(?:&|$)/i.test(search)) return "sogou-vc-play";
  // 谷歌：/goto?url=… （不透明跳转，只能点/resolve）；/url?q=… 或 /url?url=… （明文目标在查询参数）
  if (googleHost && /^\/goto$/i.test(pathname)) return "google-goto";
  if (googleHost && /^\/url$/i.test(pathname) && /[?&](?:q|url)=/i.test(search)) return "google-url";
  return null;
}

/**
 * 0.41.88（task_4.13）：抽取阶段允许**收下**哪些壳（之后由 resolveLinks 或调用方换成真链）。
 * 不是「放行壳给模型」——默认拒绝表仍然生效，只有这里声明的种类会被收下；解析失败的行会被丢弃。
 *   - baidu-link：百度视频等卡片的 href，由 resolveLinks 逐条跟随（vertical-browser-engines 测试守「壳不外泄」）。
 *   - google-goto：谷歌新闻 HTML 的 /goto?url=…，不透明壳，只能点/resolve。
 *   - so360-eclk / sogou-vc-play / google-url：**没有**浏览器跟随实现，声明它们只为让测试/调用方能明确识别并拒绝，不表示可展开。
 */
export type AcceptedShellKind = "baidu-link" | "google-goto";
const ACCEPT_KINDS: readonly AcceptedShellKind[] = ["baidu-link", "google-goto"];
/** 某条壳 URL 是否属于调用方 acceptShellKinds 声明的可收下种类。 */
export function isAcceptedShell(url: unknown, acceptShellKinds?: string[]): boolean {
  if (!Array.isArray(acceptShellKinds) || acceptShellKinds.length === 0) return false;
  const kind = classifyResultShell(url);
  if (!kind || !(ACCEPT_KINDS as readonly string[]).includes(kind)) return false;
  return acceptShellKinds.includes(kind);
}


/** 取容器自身属性快照（小写名）。cheerio 1.2 未导出 AnyNode，这里用宽松类型。 */
function attrsOf($: cheerio.CheerioAPI, el: any): Record<string, string> {
  const raw = (el as any).attribs ?? {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) out[String(k).toLowerCase()] = String(v ?? "");
  return out;
}

/** 按 RowUrlSource 从容器取 URL 候选（可能为空）。 */
function pickUrl($: cheerio.CheerioAPI, $row: cheerio.Cheerio<any>, src: RowUrlSource): string {
  if (src.from === "self") {
    const v = $row.attr(src.attr);
    return typeof v === "string" ? v.trim() : "";
  }
  if (src.from === "child") {
    const node = $row.find(src.sel).first();
    if (node.length === 0) return "";
    const v = node.attr(src.attr);
    return typeof v === "string" ? v.trim() : "";
  }
  // from === "href"：先按 spec 的选择器找，找不到再退回任意链接
  const direct = $row.find(src.sel).first();
  const target = direct.length > 0 ? direct : $row.find("a[href]").first();
  if (target.length === 0) return "";
  const v = target.attr("href");
  return typeof v === "string" ? v.trim() : "";
}

/** 相对链接 → 绝对。失败则原样返回。 */
function absolutize(url: string, baseUrl?: string): string {
  if (!baseUrl) return url;
  try {
    return new URL(url, baseUrl).toString();
  } catch {
    return url;
  }
}

/** 归一空白、截断过长文本。 */
function clean(text: string | undefined, max = 400): string | undefined {
  if (!text) return undefined;
  const s = String(text).replace(/\s+/g, " ").trim();
  if (!s) return undefined;
  return s.length > max ? `${s.slice(0, max)}…` : s;
}

/**
 * 按容器循环抽取 SERP 结果。
 *
 * 与 extractBySelector 的关键差异：**不走 `.first()`**，对每个容器独立抽字段。
 * 返回空数组表示选择器没命中（调用方应 fallback 到整页 markdown + 噪声过滤）。
 */
export function extractRows(
  html: string,
  spec: RowSpec,
  options: ExtractRowsOptions = {},
): RowResult[] {
  if (!html || !spec?.row) return [];
  const $ = cheerio.load(html);
  // 脚本/样式/模板不该参与文本抽取
  $("script, style, noscript, template").remove();

  const requireAbsolute = options.requireAbsolute !== false;
  const extraReject = options.rejectUrlPatterns ?? [];
  const rows = $(spec.row);
  if (rows.length === 0) return [];

  const out: RowResult[] = [];
  const seen = new Set<string>();

  rows.each((_, el) => {
    const $row = $(el);
    const attrs = attrsOf($, el);
    const classes = String(attrs.class ?? "");

    if (spec.keepRow && !spec.keepRow({ attrs, classes })) return;

    let rawUrl = pickUrl($, $row, spec.url);
    if (!rawUrl) return;
    rawUrl = absolutize(rawUrl, spec.baseUrl);

    if (requireAbsolute && !isAbsolute(rawUrl)) return;
    if (!isUsableResultUrl(rawUrl, extraReject)) {
      const shellOk = (spec.acceptShellPatterns ?? []).some((re) => re.test(rawUrl)) || isAcceptedShell(rawUrl, spec.acceptShellKinds);
      if (!shellOk) return;
    }

    // 标题：显式选择器优先；否则容器 innerText 首行（头条/搜狗部分卡无 h3）
    let title: string | undefined;
    if (spec.title) {
      const t = $row.find(spec.title).first();
      if (t.length > 0) title = clean(t.text(), 200);
    }
    if (!title) {
      const whole = clean($row.text(), 200);
      if (whole) title = whole.split(/[。！？\n]/)[0]?.trim() || whole;
    }
    if (!title) return;

    const snippet = spec.snippet ? clean($row.find(spec.snippet).first().text(), 400) : undefined;
    const publishedAt = spec.date ? clean($row.find(spec.date).first().text(), 40) : undefined;

    // 去重（同一容器可能被多个选择器命中）
    const key = rawUrl.replace(/\/+$/, "");
    if (seen.has(key)) return;
    seen.add(key);

    const tpl = attrs.tpl || undefined;
    // kind：显式 classify 优先；否则站内聚合域自动标 aggregate（数据层保留，呈现层可隐藏）
    const kind: RowKind = spec.classify
      ? spec.classify({ attrs, classes, url: rawUrl })
      : isSelfHostUrl(rawUrl)
        ? "aggregate"
        : "web";

    const item: RowResult = { url: rawUrl, kind };
    if (title) item.title = title;
    if (snippet) item.snippet = snippet;
    if (publishedAt) item.publishedAt = publishedAt;
    if (tpl) item._tpl = tpl;
    out.push(item);
  });

  return out;
}

/**
 * 呈现层过滤：把数据层保留的卡片按模式筛掉，避免把聚合卡/百科卡塞给 LLM。
 *
 * **这是"隐藏"而不是"丢弃"**——数据层已经拿到全部结果，这里只决定给模型看哪些。
 * 默认纯网页搜索 = 只给 web；百科卡保留在数据里，需要时（如 `includeKinds`）可放出来。
 */
export function selectForPresentation(
  rows: RowResult[],
  opts: { includeKinds?: RowKind[]; max?: number } = {},
): RowResult[] {
  const include = opts.includeKinds ?? ["web"];
  const allow = new Set<RowKind>(include);
  const picked = rows.filter((r) => allow.has(r.kind));
  return typeof opts.max === "number" && opts.max > 0 ? picked.slice(0, opts.max) : picked;
}

/**
 * 数据层 → 呈现层的一次性便捷函数。
 * 返回 `{ all, visible }`：`all` 供日志/诊断，`visible` 才是喂给 LLM 的。
 */
export function splitByPresentation(
  rows: RowResult[],
  opts: { includeKinds?: RowKind[]; max?: number } = {},
): { all: RowResult[]; visible: RowResult[] } {
  return { all: rows, visible: selectForPresentation(rows, opts) };
}

/**
 * 取「匹配某类名的首张卡片」的正文（0.39.0-rc.5 · Phase G）。
 *
 * 为什么单独一个函数而不是复用 `extractRows`：AI 摘要块**没有可点真链**，
 * 它过不了 `extractRows` 的 URL 校验（会被当噪音丢掉），但它的**文本**是唯一有价值的部分。
 * 所以走一条只读文本、不产出 `RowResult` 的旁路，天然满足「AI 不进 sources」。
 *
 * @param html    渲染后的整页 HTML
 * @param rowSel  卡片容器选择器（与 spec.row 同源）
 * @param classRe 判定 AI 卡的类名正则（对容器 class 全串匹配）
 * @param max     截断字数（默认 300，防止整段摘要灌进 notes）
 */
export function extractCardText(
  html: string,
  rowSel: string,
  classRe: RegExp,
  max = 300,
): string {
  if (!html || !rowSel) return "";
  const $ = cheerio.load(html);
  let out = "";
  $(rowSel).each((_, el) => {
    if (out) return;
    const classes = String((el as { attribs?: Record<string, string> }).attribs?.class ?? "");
    if (!classRe.test(classes)) return;
    const text = $(el).text().replace(/\s+/g, " ").trim();
    if (text) out = text;
  });
  return out.length > max ? out.slice(0, max) : out;
}
