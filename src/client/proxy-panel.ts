/**
 * src/client/proxy-panel.ts — 「代理与浏览器」面板的文案（zh/en 双份）与渲染。
 *
 * 为什么单独一个模块：ui.ts 是 2800 行的单卡文件，代理区块要分五个 rc 长出
 * （i18n → 区块 → 实例池 → 硬闸 → 探测），塞进同一个 switch 式大对象里
 * 只会让每次 diff 都落在同一片区域。这里自成一个面，ui.ts 只挂一个 <Section>。
 *
 * 两份文案的 key 集合必须**逐字一致**——`test/proxy-panel-audit.test.mjs` 用源码
 * 比对守着这条（client bundle 是单文件产物，测试拿不到 I18N 的运行时导出；
 * 源码即真相，产物是派生物）。
 */

import * as react from "react";
// 0.39.0-rc.5（Phase H / task_H.3）：出口分层的纯逻辑在共享模块里（宿主侧与单测同一份实现）。
import { egressConflictWarnings } from "../egress-tiers";

/** 中文文案。 */
const ZH: Record<string, string> = {
    sec_proxy: "代理与浏览器",
    proxyIntroHint: "两层出口是分开的：**HTTP 层**给本进程内的 fetch（改完立即生效）；**浏览器层**给 Chrome 进程的 --proxy-server（只在浏览器**冷启动**时生效）。合并成一格会让「改了为什么没生效」变成常客。",
    proxyHttpLabel: "HTTP 层代理（fetch 出口，热生效）",
    proxyHttpHint: "支持 http:// https:// socks:// socks5://（socks 即 socks5，域名由代理解析）；可带 user:pass@。留空 = 直连。只对下表里标「代理」的引擎生效。",
    followTitle: "代理跟随（只读）",
    followShared: "已跟随 dsh-browser-cdp",
    followLocal: "未跟随到 dsh-browser-cdp，暂用本插件的后备代理",
    followNone: "两侧都未配代理，直连",
    followActive: "当前生效：第 1 条",
    followCount: "条候选（顺序即优先级）",
    followAuthNote: "带凭据的 socks5 只在本插件 HTTP 层有效；浏览器档会给剥离凭据的 host:port。",
    followRefresh: "重新读取",
    followReadOnly: "这里的列表是只读的；改代理请到 dsh-browser-cdp 面板。",
    followLegacyActive: "cdp 未读到代理，当前使用下方后备值",
    followLegacyIdle: "已由 dsh-browser-cdp 接管，后备值暂不生效（仍可编辑，读不到 cdp 时自动启用）",
    followEmpty: "还没有读到跟随状态",
    windowModeTitle: "本引擎窗口形态",
    windowAuto: "auto（无头起步，撞墙才弹窗）",
    windowHeadless: "headless（钉死无头，撞墙直接报错）",
    windowHeaded: "headed（一上来就有头）",
    windowModeHint: "空 = 按档位默认（外网档有头、国内档 auto）。Google 建议 headless：能跑就不弹窗。",
    windowModeGoogleHint: "Google 的 reCAPTCHA 常需人眼过一次：撞墙时把这里改成 headed，在浏览器窗口里完成验证后重试。",
    proxyHttpPh: "例如 127.0.0.1:30987",
    proxyBrowserLabel: "浏览器层代理（--proxy-server，冷启动生效）",
    proxyBrowserHint: "host:port 或 http://host:port；留空 = 直连。**不支持带账号密码**（会明文进进程命令行，含 @ 的值会被拒绝并回落到直连）。改完要等该槽的浏览器重启才生效。",
    proxyBrowserPh: "例如 127.0.0.1:30987",
    tableHttpTitle: "HTTP 层出口表",
    tableHttpHint: "只列出需要你决定的引擎：缺省表里走代理的、以及被硬闸锁死的。其余引擎缺省直连，此处不重复列。",
    tableBrowserTitle: "浏览器层出口表",
    tableBrowserHint: "浏览器档引擎按表决定出口，出口相同的引擎复用同一个 Chrome 实例（槽）。外网档恒为有头——无头下它们只回超时/挑战，人看不到窗口就过不去。",
    colEngine: "引擎",
    colEgress: "出口",
    colTier: "窗口",
    egressDirect: "直连",
    egressProxy: "代理",
    tierHeaded: "有头",
    tierHeadless: "无头",
    hardGate: "已硬闸直连",
    hardGateHint: "国内引擎被硬闸锁死直连（走代理实测会 ECONNRESET），即使写 proxy 也不生效，所以这里不给你点。",
    probeTitle: "探测代理出口",
    probeHint: "同时从直连和代理各打一组可达性探针，看代理是否真的能出去。",
    probeBtn: "探测",
    probeBusy: "探测中…",
    probeNotRun: "还没探测过。",
    probeStateBoth: "直连与代理都通",
    probeStateDirectOnly: "只有直连通（代理没出去）",
    probeStateProxyOnly: "只有代理通（直连被墙）",
    probeStateNone: "两边都不通",
    probeNoProxyHint: "当前没配 HTTP 层代理，所以只测了直连。",
    probeError: "探测失败",
    probeDirectList: "直连可达",
    probeProxyList: "代理可达",
    poolTitle: "浏览器实例池",
    poolHint: "按槽常驻：出口相同的引擎共用一个 Chrome。这里的行只在槽真的起过之后才出现。",
    poolRefresh: "刷新",
    poolRefreshing: "刷新中…",
    poolEmpty: "还没有槽在跑（发起一次浏览器档搜索后就会出现）。",
    poolUnavailable: "拿不到实例池：dsh-browser-cdp 未安装或版本低于 1.20.0。",
    poolColKey: "槽",
    poolColPid: "PID",
    poolColPort: "端口",
    poolColProxy: "代理",
    poolColState: "状态",
    poolStateHeaded: "有头",
    poolStateHeadless: "无头",
    poolStateStopped: "未运行",
    poolStatePending: "启动中",
    poolOpenWindow: "打开浏览器窗口",
    poolOpenBusy: "正在升级为有头…",
    poolOpenDone: "已升级为有头（同一个 profile）",
    poolOpenFailed: "升级失败",
    poolNoProxy: "（直连）",
    egressConflictWarn: "配置矛盾：以下引擎被硬闸锁死直连，" + "写成代理也不会生效：",
}

/** 英文文案。 */
const EN: Record<string, string> = {
    sec_proxy: "Proxy & browser",
    proxyIntroHint: "Two egress layers, deliberately separate: the **HTTP layer** feeds this process's fetch (hot, applies immediately); the **browser layer** becomes the Chrome process's --proxy-server (only applies on a **cold start** of that browser). Merging them into one field is how \"I changed it, why did nothing happen?\" becomes routine.",
    proxyHttpLabel: "HTTP-layer proxy (fetch egress, hot)",
    proxyHttpHint: "Accepts http:// https:// socks:// socks5:// (socks = socks5, DNS resolved by the proxy); user:pass@ allowed. Empty = direct. Only engines marked \"proxy\" in the table below are affected.",
    followTitle: "Proxy follow (read-only)",
    followShared: "Following dsh-browser-cdp",
    followLocal: "dsh-browser-cdp not followed — using this plugin's fallback proxy",
    followNone: "Neither side has a proxy — direct",
    followActive: "In effect: candidate 1",
    followCount: "candidates (order = priority)",
    followAuthNote: "Authenticated socks5 works in this plugin's HTTP layer only; the browser tier gets host:port with credentials stripped.",
    followRefresh: "Re-read",
    followReadOnly: "This list is read-only; change proxies in the dsh-browser-cdp panel.",
    followLegacyActive: "No proxy read from cdp — the fallback below is in use",
    followLegacyIdle: "Owned by dsh-browser-cdp; the fallback is inactive (still editable, used automatically when cdp has none)",
    followEmpty: "Follow state not read yet",
    windowModeTitle: "Window mode for this engine",
    windowAuto: "auto (headless first, pops a window only when blocked)",
    windowHeadless: "headless (never pops a window; reports the wall as an error)",
    windowHeaded: "headed (visible window from the start)",
    windowModeHint: "Empty = tier default (offshore headed, domestic auto). Google is happiest headless.",
    windowModeGoogleHint: "Google's reCAPTCHA often needs one human pass: switch to headed when blocked, solve it, then retry.",
    proxyHttpPh: "e.g. 127.0.0.1:30987",
    proxyBrowserLabel: "Browser-layer proxy (--proxy-server, cold start)",
    proxyBrowserHint: "host:port or http://host:port; empty = direct. **Credentials are not supported** (they would land in the process command line in clear text; values containing @ are rejected and fall back to direct). Takes effect after that slot's browser restarts.",
    proxyBrowserPh: "e.g. 127.0.0.1:30987",
    tableHttpTitle: "HTTP-layer egress",
    tableHttpHint: "Only the engines you can actually decide about are listed: those defaulting to proxy, plus the hard-gated ones. Every other engine defaults to direct and is not repeated here.",
    tableBrowserTitle: "Browser-layer egress",
    tableBrowserHint: "Browser-tier engines take their egress from this table; engines sharing an egress share one Chrome instance (slot). Offshore engines are always headed — headless they only return timeouts/challenges, and nobody can clear a captcha in a window they cannot see.",
    colEngine: "Engine",
    colEgress: "Egress",
    colTier: "Window",
    egressDirect: "direct",
    egressProxy: "proxy",
    tierHeaded: "headed",
    tierHeadless: "headless",
    hardGate: "hard-wired direct",
    hardGateHint: "Domestic engines are hard-wired to direct (proxying them measurably gives ECONNRESET); writing \"proxy\" has no effect, so there is nothing to click here.",
    probeTitle: "Probe proxy egress",
    probeHint: "Hits one set of reachability endpoints over direct and over the proxy, to show whether the proxy actually gets out.",
    probeBtn: "Probe",
    probeBusy: "Probing…",
    probeNotRun: "Not probed yet.",
    probeStateBoth: "Both direct and proxy work",
    probeStateDirectOnly: "Only direct works (the proxy does not get out)",
    probeStateProxyOnly: "Only the proxy works (direct is blocked)",
    probeStateNone: "Neither works",
    probeNoProxyHint: "No HTTP-layer proxy configured, so only direct was probed.",
    probeError: "Probe failed",
    probeDirectList: "Reachable direct",
    probeProxyList: "Reachable via proxy",
    poolTitle: "Browser instance pool",
    poolHint: "Slots are long-lived: engines sharing an egress share one Chrome. Rows appear only after a slot has actually started.",
    poolRefresh: "Refresh",
    poolRefreshing: "Refreshing…",
    poolEmpty: "No slot is running yet (start a browser-tier search and rows appear).",
    poolUnavailable: "Pool unavailable: dsh-browser-cdp is not installed or is older than 1.20.0.",
    poolColKey: "Slot",
    poolColPid: "PID",
    poolColPort: "Port",
    poolColProxy: "Proxy",
    poolColState: "State",
    poolStateHeaded: "headed",
    poolStateHeadless: "headless",
    poolStateStopped: "stopped",
    poolStatePending: "starting",
    poolOpenWindow: "Open browser window",
    poolOpenBusy: "Escalating to headed…",
    poolOpenDone: "Escalated to headed (same profile)",
    poolOpenFailed: "Escalation failed",
    poolNoProxy: "(direct)",
    egressConflictWarn: "Config conflict: these engines are hard-gated to direct, " + "so marking them proxy has no effect:",
}

/** 面板文案入口：`ui.ts` 启动时 `Object.assign` 进 I18N.zh / I18N.en。 */
export const PROXY_COPY = { zh: ZH, en: EN }
// ── 出口表清单（与宿主常量逐字一致；`test/proxy-panel-audit.test.mjs` 对拍）─────
//
// 为什么在 client 侧复制一份：client 半是独立的 web bundle，直接 import
// `../engines/common` 会把宿主侧面（含 node 依赖）拖进浏览器产物。复制的代价是
// 漂移风险，所以用测试把「两边逐字相等」钉死——rc.10 复审的教训就是幽灵 id
// （表里有 brave_browser，注册表里没有）在生产 UI 上表现为「点了就报 unknown-engine」。

/** HTTP 层硬闸：国内引擎被锁死直连（与 `NEVER_PROXY_ENGINES` 一致）。 */
export const EGRESS_HTTP_HARD_GATE: string[] = ["baidu", "so360", "so360-baike", "so360-image", "so360-news",
  // 0.31.0/0.36.0/0.37.0：国产新增档同样直连（与 host NEVER_PROXY_ENGINES 逐字一致）
  "yuanbao", "wechat", "toutiao",
  // 0.40.0 · Phase 3b：csdn / so_51cto 同 host NEVER_PROXY_ENGINES
  "csdn", "so_51cto"]

/** HTTP 层缺省走代理的引擎（与 `DEFAULT_EGRESS` 的 proxy 项一致）。 */
export const EGRESS_HTTP_DEFAULT_PROXY: string[] = ["ddg", "ddg-lite",
  // 0.40.0：外源对齐外网档（国内直连硬超时，有代理默认走代理）
  "yahoo", "yahoojp", "daum", "seznam", "naver", "googlenews",
  // 0.40.0 · Phase 3b：维基 wiki 档同 host DEFAULT_EGRESS proxy 键
  "wikipedia"]

/** 浏览器层硬闸（与 `NEVER_PROXY_BROWSER_ENGINES` 一致）。 */
export const EGRESS_BROWSER_HARD_GATE: string[] = ["baidu_browser", "so360_browser", "sogou_browser", "bing_browser",
  // 0.41.85：6 个国内垂直浏览器档同 host NEVER_PROXY_BROWSER_ENGINES（经海外代理更易撞风控）→ 硬闸直连
  "baidu_news_browser", "baidu_baike_browser", "baidu_image_browser", "baidu_video_browser",
  "sogou_news_browser", "so360_video_browser"]

/** 浏览器层缺省走代理的引擎（与 `DEFAULT_BROWSER_EGRESS` 的 proxy 项一致）；它们同时是外网档 = 恒有头。 */
export const EGRESS_BROWSER_DEFAULT_PROXY: string[] = ["brave_browser", "ecosia_browser", "mojeek_browser", "yandex_browser", "google_browser", "google_hk_browser", "google_video_browser", "google_shorts_browser", "google_image_browser", "google_news_browser"]



const h = react.createElement

const ROW_STYLE = { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", padding: "5px 0", borderBottom: "1px solid var(--dsw-alias-border-l3, rgba(127,127,127,.18))" }
const NAME_STYLE = { fontSize: "13px", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }
const NOTE_STYLE = { fontSize: "11px", color: "var(--dsw-alias-label-tertiary, rgba(127,127,127,.8))", flex: "0 0 auto" }

function textInput(props: { value: string; placeholder: string; disabled: boolean; onChange: (v: string) => void }) {
  return h("input", {
    type: "text",
    value: props.value,
    placeholder: props.placeholder,
    disabled: props.disabled,
    spellCheck: false,
    style: { width: "100%", boxSizing: "border-box" },
    onChange: (e: any) => props.onChange(e.target.value),
  })
}

function egressSelect(props: { t: any; value: string; disabled: boolean; onChange: (mode: string) => void }) {
  return h("select", {
    className: "dshfs-select",
    value: props.value,
    disabled: props.disabled,
    style: { maxWidth: "120px" },
    onChange: (e: any) => props.onChange(e.target.value),
  },
    h("option", { value: "direct", key: "direct" }, props.t.egressDirect),
    h("option", { value: "proxy", key: "proxy" }, props.t.egressProxy))
}

/** 一行：引擎名 +（可选）窗口档位注 + 出口选择。硬闸行不给点，只说明为什么。 */
function egressRow(props: { key?: string; t: any; name: string; value: string; note?: string; hardGate: boolean; disabled: boolean; onChange: (mode: string) => void }) {
  const tailNodes = props.hardGate
    ? h("span", { style: NOTE_STYLE, key: "gate" }, props.t.hardGate)
    : h("span", { style: { display: "flex", alignItems: "center", gap: "8px" }, key: "ctl" },
        props.note ? h("span", { style: NOTE_STYLE, key: "note" }, props.note) : null,
        egressSelect({ t: props.t, value: props.value, disabled: props.disabled, onChange: props.onChange }))
  return h("div", { style: ROW_STYLE, key: props.key ?? props.name }, h("span", { style: NAME_STYLE }, props.name), tailNodes)
}

function tableBlock(props: { title: string; hint: string; gateHint?: string; rows: any[] }) {
  return h("div", { className: "dshfs-field" },
    h("div", { className: "dshfs-label" }, props.title),
    h("div", { style: { display: "flex", flexDirection: "column" } }, props.rows),
    props.gateHint ? h("p", { className: "dshfs-hint" }, props.gateHint) : null,
    h("p", { className: "dshfs-hint" }, props.hint))
}

function effectiveMode(explicit: Record<string, string> | undefined, id: string, defaultProxy: string[]): string {
  const raw = explicit && typeof explicit === "object" ? explicit[id] : undefined
  const picked = raw === undefined ? (defaultProxy.includes(id) ? "proxy" : "direct") : String(raw).trim().toLowerCase()
  return picked === "proxy" ? "proxy" : "direct"
}

export interface PoolSlotView {
  key: string
  pid?: number
  port?: number
  proxy?: string
  headless?: boolean
  state?: string
}

export interface PoolView {
  available: boolean
  running?: boolean
  slots: PoolSlotView[]
  reason?: string
  revertAfter?: number
}

export interface ProxyPanelProps {
  t: any
  ready: boolean
  saving: boolean
  engineLabel: (id: string) => string
  httpsProxy: string
  browserProxy: string
  engineEgress: Record<string, string>
  browserEgress: Record<string, string>
  onChangeHttpsProxy: (value: string) => void
  onChangeBrowserProxy: (value: string) => void
  onChangeEngineEgress: (id: string, mode: string) => void
  /** 0.24.11：按引擎钉窗口形态（auto/headless/headed）；空 = 按档位默认。 */
  browserWindowMode?: Record<string, string>
  onChangeBrowserWindowMode?: (id: string, mode: string) => void
  onChangeBrowserEgress: (id: string, mode: string) => void
  /** 探测结果（rc.15 起）：`null` = 没探测过；`{ error }` = 探测失败。 */
  probe?: { verdict?: { state?: string; direct?: string[]; proxy?: string[] }; proxyConfigured?: boolean; error?: string } | null
  probeBusy?: boolean
  onProbe?: () => void
  /** 实例池（rc.13 起）；`null`/`undefined` = 还没取到。 */
  pool?: PoolView | null
  poolBusySlot?: string
  poolMessage?: string
  onPoolRefresh?: () => void
  onPoolHeaded?: (slotKey: string) => void
  /** 0.24.8：来自 GET /proxy-follow 的只读跟随视图；null/undefined = 还没取到。 */
  follow?: FollowView | null
  onFollowRefresh?: () => void
}

/** 只读跟随视图（与 host 侧 proxy-follow 的返回同形）。 */
export interface FollowView {
  source: "shared" | "local" | "none"
  proxies: { index: number; scheme: string; host: string; port: number; display: string; hasAuth?: boolean }[]
  proxyMode?: string
  partner?: { ns: string; revision: number } | null
  note?: string
  legacy?: { https?: string; browser?: string }
}

const BTN_STYLE = { font: "inherit", fontSize: "12px", cursor: "pointer", border: "1px solid var(--dsw-alias-border-l2, rgba(127,127,127,.35))", background: "none", color: "inherit", borderRadius: "8px", padding: "2px 8px", flex: "0 0 auto" }

/** 状态文案：`headless` 是权威（有头/无头），`state` 兜底（旧宿主/未起）。 */
function slotStateText(t: any, slot: PoolSlotView): string {
  if (slot.headless === false) return t.poolStateHeaded
  if (slot.headless === true) return t.poolStateHeadless
  if (slot.state === "stopped") return t.poolStateStopped
  return t.poolStatePending
}

const PROBE_STATE_KEY: Record<string, string> = {
  both: "probeStateBoth",
  "direct-only": "probeStateDirectOnly",
  "proxy-only": "probeStateProxyOnly",
  none: "probeStateNone",
}

/**
 * 探测区块（rc.15 / task_5.4）。
 *
 * 四态是本计划里唯一一条「配置对不对」的可验证回路：`both` 说明代理能用、
 * `direct-only` 说明代理根本没出去（最常见：代理进程没起/端口写错）、
 * `proxy-only` 是正常墙内形态、`none` 说明两边都不通（先查网络）。
 * 探测本身失败要单独说（probeError），不能混进「两边都不通」。
 */
function probeBlock(p: ProxyPanelProps): any {
  const t = p.t
  const probe = p.probe
  const stateKey = probe && probe.verdict && typeof probe.verdict.state === "string" ? PROBE_STATE_KEY[probe.verdict.state] : undefined
  let line: string
  if (!probe) line = t.probeNotRun
  else if (probe.error) line = t.probeError + "：" + probe.error
  else line = stateKey ? t[stateKey] : t.probeNotRun
  const direct = probe && probe.verdict && Array.isArray(probe.verdict.direct) ? probe.verdict.direct : []
  const viaProxy = probe && probe.verdict && Array.isArray(probe.verdict.proxy) ? probe.verdict.proxy : []
  return h("div", { className: "dshfs-field", key: "probe" },
    h("div", { style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px" } },
      h("div", { className: "dshfs-label" }, t.probeTitle),
      h("button", { type: "button", style: BTN_STYLE, disabled: p.probeBusy === true, onClick: () => p.onProbe?.() }, p.probeBusy === true ? t.probeBusy : t.probeBtn)),
    h("p", { className: "dshfs-hint" }, line),
    probe && probe.proxyConfigured === false ? h("p", { className: "dshfs-hint" }, t.probeNoProxyHint) : null,
    direct.length > 0 ? h("p", { className: "dshfs-hint" }, t.probeDirectList + "：" + direct.join(", ")) : null,
    viaProxy.length > 0 ? h("p", { className: "dshfs-hint" }, t.probeProxyList + "：" + viaProxy.join(", ")) : null,
    h("p", { className: "dshfs-hint" }, t.probeHint))
}

/**
 * 代理跟随区块（0.24.8 · task_F.2 的展示面）。
 *
 * 三态必须逐项写明**为什么**：shared（跟着 cdp）/ local（cdp 读不到，用后备值）/ none（直连）。
 * 只显示一个「当前代理」会让「我明明在 cdp 配了代理，search 却没走」永远查不出来。
 */
function followBlock(p: ProxyPanelProps): any {
  const t = p.t
  const follow = p.follow
  const source = follow && typeof follow.source === "string" ? follow.source : ""
  const stateLine = !follow
    ? t.followEmpty
    : source === "shared"
      ? t.followShared + (follow.proxies.length > 0 ? " · " + follow.proxies.length + " " + t.followCount : "")
      : source === "local"
        ? t.followLocal
        : t.followNone
  const rows = follow && Array.isArray(follow.proxies)
    ? follow.proxies.map((entry) => h("div", { style: ROW_STYLE, key: "follow-" + entry.index },
        h("span", { style: { ...NAME_STYLE, flex: "0 0 auto" } }, String(entry.index + 1) + "."),
        h("span", { style: NOTE_STYLE }, entry.scheme),
        h("span", { style: { ...NOTE_STYLE, flex: "1 1 auto" } }, entry.display),
        entry.hasAuth ? h("span", { style: NOTE_STYLE }, "auth") : null,
        entry.index === 0 ? h("span", { style: NOTE_STYLE }, t.followActive) : null))
    : []
  return h("div", { className: "dshfs-field", key: "follow" },
    h("div", { style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px" } },
      h("div", { className: "dshfs-label" }, t.followTitle),
      h("button", { type: "button", style: BTN_STYLE, onClick: () => p.onFollowRefresh?.() }, t.followRefresh)),
    h("p", { className: "dshfs-hint" }, stateLine),
    follow && Array.isArray(follow.proxies) && follow.proxies.length > 0
      ? h("div", { key: "list" }, rows)
      : null,
    follow && follow.note ? h("p", { className: "dshfs-hint", key: "note" }, follow.note) : null,
    h("p", { className: "dshfs-hint" }, t.followReadOnly),
    h("p", { className: "dshfs-hint" }, t.followAuthNote))
}

/** 抗风控硬闸与用户配置的冲突提示（无冲突时不渲染，不占屏）。 */
function conflictBlock(p: ProxyPanelProps, t: any): any {
  const ids = egressConflictWarnings({
    candidates: p.follow && Array.isArray(p.follow.proxies) ? p.follow.proxies.map((entry) => entry.display) : [],
    browserEgress: p.browserEgress,
    mustDirect: EGRESS_BROWSER_HARD_GATE,
  })
  if (ids.length === 0) return null
  return h("p", { className: "dshfs-hint", key: "egress-conflict", style: { color: "var(--dsw-alias-state-warn-primary, #b45309)" } },
    t.egressConflictWarn + " " + ids.join(", "))
}

const WINDOW_MODES: Array<{ value: string; key: string }> = [
  { value: "", key: "windowAuto" },
  { value: "headless", key: "windowHeadless" },
  { value: "headed", key: "windowHeaded" },
]

/**
 * 按引擎的窗口形态（0.24.11 / task_C.5）。
 *
 * 为什么给整行下拉而不是开关：三态里 `auto` 与 `headless` 的区别正是「撞墙能不能弹窗」，
 * 布尔表达不出来（0.24.9 之前正是这个坑）。空值 = 跟随档位默认，避免把默认值写死进配置。
 */
function windowModeBlock(p: ProxyPanelProps): any {
  const t = p.t
  if (p.onChangeBrowserWindowMode === undefined) return null
  const table = p.browserWindowMode ?? {}
  const rows = EGRESS_BROWSER_DEFAULT_PROXY.map((id) => {
    const current = String(table[id] ?? "").trim().toLowerCase()
    const value = current === "headless" || current === "headed" ? current : ""
    return h("div", { style: ROW_STYLE, key: "win-" + id },
      h("span", { style: { ...NAME_STYLE, flex: "1 1 auto" } }, p.engineLabel(id)),
      h("select", {
        style: { font: "inherit", fontSize: "12px" },
        value,
        onChange: (event: any) => p.onChangeBrowserWindowMode?.(id, String(event?.target?.value ?? "")),
      }, WINDOW_MODES.map((option) => h("option", { value: option.value, key: option.key }, t[option.key]))))
  })
  return h("div", { className: "dshfs-field", key: "window-mode" },
    h("div", { className: "dshfs-label" }, t.windowModeTitle),
    h("p", { className: "dshfs-hint" }, t.windowModeHint),
    h("p", { className: "dshfs-hint" }, t.windowModeGoogleHint),
    h("div", null, rows))
}

function poolBlock(p: ProxyPanelProps): any {
  const t = p.t
  const pool = p.pool
  const rows: any[] = []
  if (pool && pool.available !== false) {
    for (const slot of pool.slots ?? []) {
      const headed = slot.headless === false
      rows.push(h("div", { style: ROW_STYLE, key: "slot-" + slot.key },
        h("span", { style: { ...NAME_STYLE, flex: "1 1 auto" } }, slot.key),
        h("span", { style: NOTE_STYLE }, "pid " + (slot.pid ?? "-") + " · :" + (slot.port ?? "-") + " · " + (slot.proxy ? slot.proxy : t.poolNoProxy)),
        h("span", { style: NOTE_STYLE }, slotStateText(t, slot)),
        headed || p.onPoolHeaded === undefined
          ? null
          : h("button", {
              type: "button",
              style: BTN_STYLE,
              disabled: p.poolBusySlot === slot.key,
              onClick: () => p.onPoolHeaded?.(slot.key),
              key: "btn",
            }, p.poolBusySlot === slot.key ? t.poolOpenBusy : t.poolOpenWindow)))
    }
  }
  const body = pool === null || pool === undefined
    ? h("p", { className: "dshfs-hint" }, t.poolRefreshing)
    : pool.available === false
      ? h("p", { className: "dshfs-hint" }, t.poolUnavailable + (pool.reason ? " — " + pool.reason : ""))
      : rows.length === 0
        ? h("p", { className: "dshfs-hint" }, t.poolEmpty)
        : h("div", { style: { display: "flex", flexDirection: "column" } }, rows)
  return h("div", { className: "dshfs-field", key: "pool" },
    h("div", { style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px" } },
      h("div", { className: "dshfs-label" }, t.poolTitle),
      h("button", { type: "button", style: BTN_STYLE, onClick: () => p.onPoolRefresh?.() }, t.poolRefresh)),
    body,
    p.poolMessage ? h("p", { className: "dshfs-hint" }, p.poolMessage) : null,
    h("p", { className: "dshfs-hint" }, t.poolHint))
}

/**
 * 「代理与浏览器」区块的 children。
 *
 * 两层出口**永远分两块展示**：HTTP 层热生效、浏览器层冷启动生效。合并成一个输入框
 * 是本计划从头到尾在防的那个错——用户改完浏览器层代理，下一次搜索却还是老出口，
 * 因为 `--proxy-server` 是进程级参数，只在该槽冷启动时读一次。
 */
export function proxySectionChildren(p: ProxyPanelProps): any[] {
  const t = p.t
  const disabled = p.ready !== true || p.saving === true
  const httpRows = EGRESS_HTTP_DEFAULT_PROXY.map((id) => egressRow({
    key: "http-" + id,
    t,
    name: p.engineLabel(id),
    value: effectiveMode(p.engineEgress, id, EGRESS_HTTP_DEFAULT_PROXY),
    hardGate: false,
    disabled,
    onChange: (mode) => p.onChangeEngineEgress(id, mode),
  }))
  // 硬闸行：不给控件、只说明为什么。国内引擎被硬闸锁死直连（走代理实测 ECONNRESET），
  // 画成「可切换但切换无效」是比不画更坏的状态——用户会以为点了没生效是自己的错。
  const httpGateRows = EGRESS_HTTP_HARD_GATE.map((id) => egressRow({
    key: "gate-http-" + id,
    t,
    name: p.engineLabel(id),
    value: "direct",
    hardGate: true,
    disabled,
    onChange: () => undefined,
  }))
  const browserGateRows = EGRESS_BROWSER_HARD_GATE.map((id) => egressRow({
    key: "gate-browser-" + id,
    t,
    name: p.engineLabel(id),
    value: "direct",
    hardGate: true,
    disabled,
    onChange: () => undefined,
  }))
  const browserRows = EGRESS_BROWSER_DEFAULT_PROXY.map((id) => egressRow({
    key: "browser-" + id,
    t,
    name: p.engineLabel(id),
    value: effectiveMode(p.browserEgress, id, EGRESS_BROWSER_DEFAULT_PROXY),
    note: t.tierHeaded,
    hardGate: false,
    disabled,
    onChange: (mode) => p.onChangeBrowserEgress(id, mode),
  }))
  return [
    h("p", { className: "dshfs-hint", key: "intro" }, t.proxyIntroHint),
    followBlock(p),
    conflictBlock(p, t),
    h("div", { className: "dshfs-field", key: "http-input" },
      h("div", { className: "dshfs-label" }, p.follow && p.follow.source === "local" ? t.proxyHttpLabel + " · " + t.followLegacyActive : t.proxyHttpLabel),
      textInput({ value: p.httpsProxy, placeholder: t.proxyHttpPh, disabled, onChange: p.onChangeHttpsProxy }),
      h("p", { className: "dshfs-hint" }, t.proxyHttpHint),
      p.follow && p.follow.source === "shared"
        ? h("p", { className: "dshfs-hint", key: "legacy-idle" }, t.followLegacyIdle)
        : null),
    h("div", { className: "dshfs-field", key: "browser-input" },
      h("div", { className: "dshfs-label" }, t.proxyBrowserLabel),
      textInput({ value: p.browserProxy, placeholder: t.proxyBrowserPh, disabled, onChange: p.onChangeBrowserProxy }),
      h("p", { className: "dshfs-hint" }, t.proxyBrowserHint)),
    probeBlock(p),
    tableBlock({ title: t.tableHttpTitle, hint: t.tableHttpHint, gateHint: t.hardGateHint, rows: [...httpGateRows, ...httpRows] }),
    tableBlock({ title: t.tableBrowserTitle, hint: t.tableBrowserHint, gateHint: t.hardGateHint, rows: [...browserGateRows, ...browserRows] }),
    windowModeBlock(p),
    poolBlock(p),
  ]
}
