// proxy-follow.ts（0.24.8）：让 union-search 的 HTTP 抓取层「跟随」dsh-browser-cdp 的代理配置。
//
// 口径（用户 2026-12-02 收敛）：cdp 有代理 → 只读跟随它的有序 proxyGroup；读不到 → 退回本插件
// 既有的 httpsProxy（后备值）；都没有 → 直连。本模块**不写**任何 cdp 字段，也不新增配置键。
//
// 为什么单开一层而不是直接读 settings：cdp 的 Config 是它自己的命名空间，本插件只能通过宿主的
// settings.describe() 看到值；把「按形状找命名空间 + 归一化 + 降级原因」收敛成纯函数，才好离线测。

/** 本插件能真正跑起来的代理协议。socks4 不在其中（Chromium 认，本进程的握手层不实现）。 */
export type ProxyScheme = "http" | "https" | "socks5" | "socks5h";

export interface ProxyEndpoint {
  /** 原始写法（面板/日志回显用，含凭据——输出前必须过 maskProxyUrl）。 */
  raw: string;
  scheme: ProxyScheme;
  host: string;
  port: number;
  username?: string;
  password?: string;
}

// 「sock / socks / socks5 / socks5h」都要认：用户手填的写法五花八门，且 cdp 的 proxyGroup
// 是从它自己面板抄过来的自由字符串。别名统一收敛到 socks5/socks5h 两种语义。
// socks5h = 域名在代理解析（远端 DNS），Chromium 的 socks5 默认就是这条路；本插件两者同实现。
const SCHEME_ALIASES: Record<string, ProxyScheme> = {
  http: "http",
  https: "https",
  socks: "socks5",
  sock: "socks5",
  socks5: "socks5",
  sock5: "socks5",
  socks5h: "socks5h",
  socksh: "socks5h",
  "socks5+h": "socks5h",
};

/** 解析一条代理串；非法/空/不认识的协议 → null（调用方负责给 note，绝不静默直连）。 */
export function parseProxyEndpoint(raw?: string): ProxyEndpoint | null {
  let s = String(raw ?? "").trim();
  if (!s) return null;
  if (/\s/.test(s)) return null;
  let scheme: ProxyScheme = "http";
  const head = /^([a-z][a-z0-9+.-]*):\/\/(.*)$/i.exec(s);
  if (head) {
    const mapped = SCHEME_ALIASES[head[1].toLowerCase()];
    if (!mapped) return null;
    scheme = mapped;
    s = head[2];
  }
  // 凭据段（user[:pass]@）：只在本进程的握手层有效；交给 Chrome 前会剥掉。
  let username: string | undefined;
  let password: string | undefined;
  const at = s.lastIndexOf("@");
  if (at >= 0) {
    const cred = s.slice(0, at);
    s = s.slice(at + 1);
    const colon = cred.indexOf(":");
    try {
      username = decodeURIComponent(colon >= 0 ? cred.slice(0, colon) : cred);
      if (colon >= 0) password = decodeURIComponent(cred.slice(colon + 1));
    } catch {
      username = colon >= 0 ? cred.slice(0, colon) : cred;
      if (colon >= 0) password = cred.slice(colon + 1);
    }
  }
  s = s.replace(/\/.*$/, "");
  const m = /^(\[[0-9a-fA-F:.]+\]|[^:/\s]+):(\d{1,5})$/.exec(s);
  if (!m) return null;
  const host = m[1].replace(/^\[|\]$/g, "");
  const port = Number(m[2]);
  if (!host || !Number.isFinite(port) || port < 1 || port > 65535) return null;
  return {
    raw: String(raw).trim(),
    scheme,
    host,
    port,
    ...(username === undefined ? {} : { username }),
    ...(password === undefined ? {} : { password }),
  };
}

/** 遮蔽：面板/日志/错误串里只能出现 user:***@host:port。 */
export function maskProxyUrl(raw?: string): string {
  const entry = parseProxyEndpoint(raw);
  if (!entry) return String(raw ?? "").trim();
  const auth = entry.username === undefined ? "" : `${encodeURIComponent(entry.username)}:***@`;
  return `${entry.scheme}://${auth}${entry.host}:${entry.port}`;
}

/** 进程内连接缓存/去重用的稳定键（凭据参与，避免两条同 host:port 不同账号被当成一条）。 */
export function proxyKey(entry: ProxyEndpoint): string {
  return `${entry.scheme}://${entry.username ?? ""}:${entry.password ?? ""}@${entry.host}:${entry.port}`;
}

/** 交给 Chrome 的形式：Chromium 的 --proxy-server 不吃 userinfo，剥掉凭据只留 scheme://host:port。 */
export function toBrowserProxy(entry: ProxyEndpoint): string {
  return `${entry.scheme}://${entry.host}:${entry.port}`;
}

export type FollowSource = "shared" | "local" | "none";

// 进程内的「当前跟随状态」。为什么用模块级而不是层层传参：抓取层在很深的地方
// （engines/free/*.ts → fetchHtmlWithRetry），把 follow 一路透传要改十几个签名，
// 而这份状态本来就只有一份（每次搜索前按 settings.describe 刷新一次）。
let activeFollow: FollowState | null = null;

/** 刷新并缓存当前跟随状态（provider.search 入口调用；失败不抛，保留上一份）。 */
export function refreshFollowState(cfg: unknown, descriptors: unknown[] | null | undefined): FollowState {
  const state = readFollowState(cfg, descriptors);
  activeFollow = state;
  return state;
}

export function setActiveFollow(state: FollowState | null): void {
  activeFollow = state;
}

export function getActiveFollow(): FollowState | null {
  return activeFollow;
}

export interface FollowState {
  source: FollowSource;
  /** 有序候选，顺序即优先级（cdp 是唯一顺序真源，本插件不重排不去重）。 */
  proxies: ProxyEndpoint[];
  /** cdp 的 proxyMode 原样透传（auto/proxy/direct）；local/none 时为空串。 */
  proxyMode: string;
  /** 本插件旧值，仅 local 回落与面板折叠展示。 */
  legacy: { https: string; browser: string };
  /** 配对到的 cdp 命名空间与 revision（面板据此说「改代理请到 dsh-browser-cdp」）。 */
  partner: { ns: string; revision: number } | null;
  /** 降级原因，人话；shared 时为空。 */
  note: string;
}

/**
 * 从 settings.describe() 的描述符里找出 cdp 那个命名空间。
 *
 * 判定靠**字段形状**（同时有 proxyGroup 数组与 proxyMode 字符串）而不是名字：命名空间可以带
 * 作用域前缀（@deepseek-ai/dsh-browser-cdp 之类），硬编码名字会在换包名时静默失效。
 * 名字里含 browser-cdp 只作 tie-break，多个形状匹配时优先它。
 */
export function pickProxyNamespace(descriptors: unknown[]): { ns: string; revision: number; value: Record<string, unknown> } | null {
  const list = Array.isArray(descriptors) ? descriptors : [];
  const matches: { ns: string; revision: number; value: Record<string, unknown>; preferred: boolean }[] = [];
  for (const raw of list) {
    if (raw === null || typeof raw !== "object") continue;
    const descriptor = raw as { ns?: unknown; value?: unknown; revision?: unknown };
    const value = descriptor.value;
    if (value === null || typeof value !== "object") continue;
    const bag = value as Record<string, unknown>;
    if (!Array.isArray(bag.proxyGroup)) continue;
    if (typeof bag.proxyMode !== "string") continue;
    const ns = String(descriptor.ns ?? "");
    matches.push({
      ns,
      revision: typeof descriptor.revision === "number" ? descriptor.revision : 0,
      value: bag,
      preferred: /browser-cdp/i.test(ns),
    });
  }
  if (matches.length === 0) return null;
  const chosen = matches.find((m) => m.preferred) ?? matches[0];
  return { ns: chosen.ns, revision: chosen.revision, value: chosen.value };
}

/** 把任意列表归一成有序、合法、去空的一串 ProxyEndpoint（非法项被丢弃但计数交给 note）。 */
function normaliseGroup(raw: unknown): { proxies: ProxyEndpoint[]; dropped: number } {
  const list = Array.isArray(raw) ? raw : [];
  const proxies: ProxyEndpoint[] = [];
  let dropped = 0;
  for (const item of list) {
    const entry = parseProxyEndpoint(typeof item === "string" ? item : String(item ?? ""));
    if (entry) proxies.push(entry);
    else if (String(item ?? "").trim() !== "") dropped += 1;
  }
  return { proxies, dropped };
}

/**
 * 读跟随状态（纯函数，无副作用，可离线表驱动测）。
 *
 * 优先级：cdp.proxyGroup 非空 → shared；否则本插件 httpsProxy 非空 → local；否则 none。
 * note 必须给出**具体**原因：面板要能区分「cdp 没装」「cdp 装了但没配」「describe 挂了」。
 */
export function readFollowState(cfg: unknown, descriptors: unknown[] | null | undefined): FollowState {
  const conf = (cfg ?? {}) as Record<string, unknown>;
  const legacy = {
    https: typeof conf.httpsProxy === "string" ? conf.httpsProxy.trim() : "",
    browser: typeof conf.browserProxy === "string" ? conf.browserProxy.trim() : "",
  };
  const partner = pickProxyNamespace(Array.isArray(descriptors) ? descriptors : []);
  if (partner) {
    const group = normaliseGroup(partner.value.proxyGroup);
    if (group.proxies.length > 0) {
      return {
        source: "shared",
        proxies: group.proxies,
        proxyMode: String(partner.value.proxyMode ?? ""),
        legacy,
        partner: { ns: partner.ns, revision: partner.revision },
        note: group.dropped > 0 ? `dsh-browser-cdp 有 ${group.dropped} 条代理写法无法识别，已跳过` : "",
      };
    }
  }
  const localEntry = parseProxyEndpoint(legacy.https);
  if (localEntry) {
    return {
      source: "local",
      proxies: [localEntry],
      proxyMode: "",
      legacy,
      partner: partner ? { ns: partner.ns, revision: partner.revision } : null,
      note: partner
        ? "dsh-browser-cdp 的代理列表为空，暂用本插件的后备代理"
        : "未检测到 dsh-browser-cdp 的代理配置，暂用本插件的后备代理",
    };
  }
  const rawLocal = legacy.https !== "";
  return {
    source: "none",
    proxies: [],
    proxyMode: "",
    legacy,
    partner: partner ? { ns: partner.ns, revision: partner.revision } : null,
    note: rawLocal
      ? `后备代理写法无法识别（${maskProxyUrl(legacy.https)}），本轮直连`
      : partner
        ? "两侧都未配代理，直连"
        : "未检测到 dsh-browser-cdp，且本插件未配后备代理，直连",
  };
}
