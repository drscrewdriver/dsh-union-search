// 0.41.85（R8 / task_8.1+8.3）：运行时「按类型(slot) × 地区(network) 指定搜索」的纯解析层。
//
// 为什么单独一个模块：index.ts 已 4000 行，而候选解析/优先级表是**纯函数 + 数据**，
// 可以离线单测（test/slot-network.test.mjs）。真源仍是 tags.ts 的 ENGINE_TAGS
// （slot / network / captcha）与 route.ts 的 ALL_ENGINES / EXPLICIT_ONLY_ENGINES——
// 本模块不复制标签，只给每个 (slot, network) 格一个**有依据的顺序**。
//
// 契约（spec R8）：
//   · 缺省（slot/network 都没传，或只传 network=auto）= 旧行为，本模块返回 null；
//   · 候选 = enabled ∩ slot ∈ 请求 slots ∩ network ∈ 请求地区（auto = 两地区都收，先 cn 后 global）；
//   · 显式 engine 仍 strict 最高优先——但与选择冲突时明确报 engine-selection-conflict，绝不静默替换；
//   · 无候选抛 no-engine-for-selection，列出该格注册引擎各自被排除的原因与尚未接线的缺口，
//     **不回退到 web、也不换地区**。

import { ENGINE_TAGS, SLOT_ORDER, type Slot, type NetworkTag, type CaptchaTag } from "./tags";
import { ALL_ENGINES, EXPLICIT_ONLY_ENGINES, CONTINUATION_ONLY_ENGINES, BROWSER_TIER_ENGINES } from "./route";

export type SelectionNetwork = NetworkTag | "auto";

export interface SlotNetworkSelection {
  /** 请求的结果槽（去重，保留调用方给的顺序 = 多值时的优先顺序） */
  slots: Slot[];
  /** auto = 不限地区（cn 候选在前，global 在其后）；缺省 auto */
  network: SelectionNetwork;
}

/** 带机器可读 code 的错误（宿主/调用方按 error.code 判定，不靠解析文案）。 */
export function selectionError(code: string, message: string): Error & { code: string } {
  const err = new Error(message) as Error & { code: string };
  err.code = code;
  return err;
}

function invalid(message: string): never {
  throw selectionError("invalid-selection", `invalid slot/network selection: ${message}`);
}

/**
 * 解析 request.slot / request.network。两者都缺省（或只有 network=auto）= null → 旧路径零回归。
 * 默认值（可逆，已在手册 slot-network 明示）：
 *   · 只给 network=cn|global 而不给 slot → slot 视为 ["web"]（只想换地区做通用网页搜索）；
 *   · 给 slot 而不给 network（或 auto）→ 两地区都收，先 cn 后 global。
 * slot 接受字符串（可逗号/空白分隔多值）或字符串数组；大小写不敏感。
 */
export function parseSlotNetworkSelection(input: { slot?: unknown; network?: unknown } | null | undefined): SlotNetworkSelection | null {
  if (!input || typeof input !== "object") return null;
  const rawSlot = (input as any).slot;
  const rawNet = (input as any).network;

  const hasSlot = rawSlot !== undefined && rawSlot !== null && rawSlot !== "";
  let slots: Slot[] = [];
  if (hasSlot) {
    let list: unknown[];
    if (typeof rawSlot === "string") list = rawSlot.split(/[\s,]+/).filter(Boolean);
    else if (Array.isArray(rawSlot)) list = rawSlot;
    else invalid(`slot must be a slot name or an array of slot names (got ${typeof rawSlot})`);
    if (list.length === 0) invalid("slot must name at least one slot");
    for (const item of list) {
      if (typeof item !== "string") invalid(`slot entries must be strings (got ${typeof item})`);
      const name = item.trim().toLowerCase() as Slot;
      if (!SLOT_ORDER.includes(name)) invalid(`unknown slot "${String(item)}" - expected one of: ${SLOT_ORDER.join("|")}`);
      if (!slots.includes(name)) slots.push(name);
    }
  }

  const netGiven = rawNet !== undefined && rawNet !== null && rawNet !== "";
  let network: SelectionNetwork = "auto";
  if (netGiven) {
    if (typeof rawNet !== "string") invalid(`network must be "cn" | "global" | "auto" (got ${typeof rawNet})`);
    const n = rawNet.trim().toLowerCase();
    if (n !== "cn" && n !== "global" && n !== "auto") invalid(`unknown network "${String(rawNet)}" - expected cn|global|auto`);
    network = n as SelectionNetwork;
  }

  if (!hasSlot && (network === "auto")) return null; // 旧行为
  if (!hasSlot) slots = ["web"];
  return { slots, network };
}

/** 显式 engine 与选择是否相容：slot 命中且 network 命中（auto = 两地区都收）。无标签的未知 id 永不相容。 */
export function engineMatchesSelection(engine: string, selection: SlotNetworkSelection): boolean {
  const tags = ENGINE_TAGS[engine];
  if (!tags) return false;
  const slot = tags.slot ?? "web";
  if (!selection.slots.includes(slot)) return false;
  if (selection.network === "auto") return true;
  return tags.network === selection.network;
}

/** 缓存键片段（与 provider.search 的 searchCache 配合，选择不同不得撞键）。 */
export function selectionCacheKey(selection: SlotNetworkSelection, overrides?: Record<string, string[]> | null): string {
  const base = `sel:${selection.slots.join("+")}:${selection.network}`;
  if (!overrides || typeof overrides !== "object") return base;
  // 0.41.85（task_8.5）：覆盖把某格生效顺序改得与默认不同 → 键带 #ov 片段，防止旧顺序的结果命中新顺序的缓存。
  const parts: string[] = [];
  for (const slot of selection.slots) {
    const nets: NetworkTag[] = selection.network === "auto" ? ["cn", "global"] : [selection.network];
    for (const net of nets) {
      const eff = effectiveCellCandidates(slot, net, overrides);
      const def = defaultCellCandidates(slot, net);
      if (eff.join(",") !== def.join(",")) parts.push(`${slot}|${net}=${eff.join(",")}`);
    }
  }
  return parts.length > 0 ? `${base}#ov:${parts.join(";")}` : base;
}

// ───────────────────────── PREFERRED_SOURCES（task_8.3） ─────────────────────────
// 每个 (slot, network) 格的**有序首选源**：取代「谁恰好排在 ALL_ENGINES 前面」。顺序取自
// spec R8 初版（2026-12-21 真机实测记录见 findings 二轮 / evidence/2026-12-21）。
// 诚实口径：hitRate / latencyMs 没有系统采样的一律写 "unmeasured" / null，不编数字；
// captchaRisk 直接取 ENGINE_TAGS[id].captcha（同源，不另写一份）。
// 表里列出的 EXPLICIT_ONLY 垂直档在**明确选择该格时**才进入自动候选（这正是 R8 的目的）；
// 没列进表且仍属 EXPLICIT_ONLY / CONTINUATION_ONLY 的引擎保持只许显式点名。
export interface PreferredSource {
  engine: string;
  /** 依据短串（引用 findings / ENGINE_TAGS / 排障记录） */
  evidence: string;
  /** 实测命中率（有采样才填；未采样 = "unmeasured"） */
  hitRate: string;
  /** 机器人验证风险（取自 ENGINE_TAGS.captcha） */
  captchaRisk: CaptchaTag;
  /** 实测时延 ms（没有测过 = null） */
  latencyMs: number | null;
}

type PreferredSeed = { engine: string; evidence: string; hitRate?: string; latencyMs?: number | null };

function seedToSource(seed: PreferredSeed): PreferredSource {
  const tags = ENGINE_TAGS[seed.engine];
  return {
    engine: seed.engine,
    evidence: seed.evidence,
    hitRate: seed.hitRate ?? "unmeasured",
    captchaRisk: (tags?.captcha ?? "high") as CaptchaTag,
    latencyMs: seed.latencyMs ?? null,
  };
}

const PREFERRED_SEEDS: Record<Slot, Partial<Record<NetworkTag, PreferredSeed[]>>> = {
  web: {
    cn: [
      { engine: "bing", evidence: "ENGINE_TAGS bing：国内直连可用；fallback 默认链成员（R8 实测排序 bing 居首）" },
      { engine: "baidu_browser", evidence: "0.22.0-rc.2 真机 10/11；cookie 复用；国内 web 浏览器档（R8 排序 baidu_browser/so360）" },
      { engine: "so360", evidence: "ENGINE_TAGS so360：免 key HTTP 直连实测 10/10" },
    ],
    global: [
      { engine: "exa", evidence: "R8 初版排序首位；API 源结果多为直达内容页（spec R9 现象）" },
      { engine: "tavily", evidence: "R8 初版排序第二；API 源" },
      { engine: "searxng", evidence: "R8 初版排序第三；公网实例池" },
      { engine: "ddg", evidence: "R8 初版排序第四；HTML 端点偶发 anomaly 挑战" },
    ],
  },
  news: {
    cn: [
      { engine: "so360-news", evidence: "HTTP JSON 直连免 key（so360-news）；news.so.com 偶发反爬（ENGINE_TAGS captcha low）" },
      { engine: "sogou_news_browser", evidence: "2026-12-21 ego-lite 9 卡（zixun 入口 .news-title）；新 profile 302 /captcha → 风险高需人工" },
      { engine: "baidu_news_browser", evidence: "2026-12-21 真机 live 10 行 4062ms，无滑块（findings 2026-12-21 REPORT）", latencyMs: 4062 },
    ],
    global: [
      { engine: "googlenews", evidence: "RSS 2.0 外源移植；2026-12-21 经代理 200/100 条且 extractGoogleNews 可解；同日修复 fetchRaw 未解包 withProxyFallback.value 的 P0（测试 test/fetch-raw-proxy.test.mjs：经代理返回真实 status/html），经代理路径可用" },
      { engine: "google_news_browser", evidence: "2026-12-21 真机落盘 tbm=nws（headless Edge 经代理 30987，424,156 字节）：10 张卡 div[data-news-cluster-id][data-news-doc-id] + a.aJWbwf，/goto?url=…&gsessionid=… 壳由 resolveLinks 逐条跟随（同出口 curl 实测 302 → 发布方真链），默认展开 5 条；需代理出口", latencyMs: null },
    ],
  },
  baike: {
    cn: [
      { engine: "so360-baike", evidence: "baike.so.com/doc 直链免 key（ENGINE_TAGS so360-baike）" },
      { engine: "baidu_baike_browser", evidence: "2026-12-21 真机 live 10 行 4120ms，词条直达（findings 2026-12-21 REPORT）", latencyMs: 4120 },
    ],
  },
  wiki: {
    global: [
      { engine: "wikipedia", evidence: "同代理下 zh|en API 200（需自定义 UA）；list=search，按查询语种选 zh/en；network=global" },
    ],
  },
  image: {
    cn: [
      { engine: "so360-image", evidence: "image.so.com JSON 通道免 key；2026-12-21 改 sn=0&rn=N 后真机 10 行 ≈550ms（task_7.2）", latencyMs: 550 },
      { engine: "baidu_image_browser", evidence: "2026-12-21 真机 live 10 行 3078ms；30 cell / 20 张带 alt，真链取 detail href 的 objurl（G2）", latencyMs: 3078 },
    ],
    global: [
      { engine: "google_image_browser", evidence: "2026-12-21 真机落盘 udm=2（headless Edge 经代理 30987）：100 张 div.vEWxFf[data-lpage] 即源页 URL（0 google 域），img.HsbbGb[alt] 即标题；需代理出口", latencyMs: null },
    ],
  },
  video: {
    global: [
      { engine: "google_video_browser", evidence: "2026-12-21 二轮 ego 代理出口实测 udm=vids：h3 ×10，卡片 data-curl/data-surl 即真链（YouTube 等）；HTTP 档 google video 未接入", latencyMs: null },
    ],
    cn: [
      { engine: "sogou-video", evidence: "HTTP 直连 /vc/np 小写 base32 解真链 20/20；2026-12-21 取向重写后真机 10 行（task_7.3）；偶发反爬 captcha high" },
      { engine: "bilibili", evidence: "本机实测 code=0，video 组 20 条，mp4 直链（ENGINE_TAGS bilibili）" },
      { engine: "so360_video_browser", evidence: "2026-12-21 真机 tv.360kan.com 20 张真视频卡；live 10 行 ok（task_0.13/G7）" },
      { engine: "baidu_video_browser", evidence: "2026-12-21 真机 live 10 行 9909ms；href 是 baidu.com/link 壳，由 resolveLinks 逐条换真链（task_4.7）", latencyMs: 9909 },
    ],
  },
  shorts: {
    global: [
      { engine: "google_shorts_browser", evidence: "2026-12-21 二轮 ego 代理出口实测 udm=39：9 张 Shorts 卡（div.WVV5ke[data-curl][data-surl][data-vid]），真链 youtube.com/shorts/<vid>；HTTP 档 google shorts 未接入", latencyMs: null },
    ],
  },
  dev: {},
};

/** 有序首选源表（slot → network → 有序条目）。每个条目带证据/命中率/验证码风险/时延。 */
export const PREFERRED_SOURCES: Record<Slot, Partial<Record<NetworkTag, PreferredSource[]>>> = Object.fromEntries(
  SLOT_ORDER.map((slot) => [
    slot,
    Object.fromEntries(
      Object.entries(PREFERRED_SEEDS[slot] ?? {}).map(([net, seeds]) => [net, (seeds as PreferredSeed[]).map(seedToSource)]),
    ),
  ]),
) as Record<Slot, Partial<Record<NetworkTag, PreferredSource[]>>>;

/**
 * 尚未接线的已知缺口：某格没有候选时随错误一并列出，避免「no engine」被误读成「不支持/永远没有」。
 * 只记事实（来自 findings 2026-12-21 二轮 / spec R8）；不在这里放任何能运行的引擎名。
 */
export const SELECTION_GAP_NOTES: Record<string, string> = {
  "shorts|cn": "no cn-network shorts engine is registered",
  "baike|global": "no global-network baike engine is registered (baike.so.com / baidu baike are tagged cn)",
  "wiki|cn": "wikipedia is tagged network=global (it is reached through a proxy); nothing is tagged wiki+cn",
  "dev|cn": "csdn and so_51cto are tagged dev+cn but stay explicit-only (name engine:csdn or engine:so_51cto); so_51cto is blocked (E3 anti-bot shell)",
  "dev|global": "stackoverflow is tagged dev+global but stays explicit-only (name engine:stackoverflow); R8 keeps dev sources opt-in",
  "web|cn": "no registered cn web engine",
  "web|global": "explicit network=global only uses engines whose request layer honours an egress proxy; API/keyless engines on process-global fetch (exa, tavily, searxng, ...) are excluded with reason no-proxy-path until they are proxy-aware",
};

export interface SelectionContext {
  /** 生效中的禁用集合（已并入 blockSystemSearch / browserTierEnabled=false） */
  disabledEngines?: string[];
  /** 0.41.85（R8 / task_8.5）：设置页 preferredSources 的覆盖表（`slot|network` → 有序引擎 id）。只重排该格默认候选池，见 effectiveCellCandidates。 */
  preferredOverrides?: Record<string, string[]>;
  /** 浏览器档运行期门控是否打开（cfg 开关 ∧ trip ∧ 依赖就绪） */
  browserTierOpen?: boolean;
  /** 门控关闭时的原因（由调用方给，写进排除原因） */
  gateReason?: string;
  /** 缺 key / CLI / 实例池等前置条件（true = 当前不可用） */
  missingPrereq?: (engine: string) => boolean;
  /** 本次是否已有可用的外部代理出口（仅 network=global 强制出口时参与判定） */
  hasProxy?: boolean;
}

export interface SelectionExclusion {
  engine: string;
  reason: "disabled" | "browser-tier-unavailable" | "missing-prerequisite" | "no-proxy-path" | "egress-unavailable";
  detail: string;
}

/**
 * 请求层真正接了出口表的引擎（HTTP：resolveEgress / 浏览器：resolveBrowserEgress）。
 * 只有这些引擎在 network=global（强制外部/代理出口）时才算候选——其余引擎走进程全局
 * fetch（不读 HTTPS_PROXY）或固定直连，无法保证流量走外部出口，因此**排除并写明原因**，
 * 不假装它们经过了代理（task_8.2「地区与出口不匹配报错，不静默改道」）。
 * 另见 ENGINE_TAGS[id].network：这里只回答「能不能强制走代理」，不回答「属于哪个地区」。
 */
export const EGRESS_ROUTED_ENGINES: readonly string[] = [
  // HTTP：free/ddg.ts · free/more-serp.ts · free/verticals.ts · free/platform.ts · free/sogou.ts
  "ddg", "ddg-lite", "yahoo", "yahoojp", "naver", "seznam", "daum", "bilibili", "googlenews", "mwmbl", "csdn", "sogou-video", "wikipedia", "stackoverflow",
  // 浏览器：common.ts 的 OFFSHORE_BROWSER_ENGINES（外网档默认 proxy + 有头）
  "brave_browser", "ecosia_browser", "mojeek_browser", "yandex_browser", "google_browser", "google_hk_browser",
  // 0.41.88（task_4.11）：谷歌视频 / 短视频垂直浏览器档（外网档，需代理出口）
  // 0.41.89：+ 谷歌图片垂直浏览器档（外网档，需代理出口）
  // 0.41.90：+ 谷歌资讯垂直浏览器档（外网档，需代理出口）
  "google_video_browser", "google_shorts_browser", "google_image_browser", "google_news_browser",
];

export interface SelectionResolution {
  selection: SlotNetworkSelection;
  /** 有序可用候选；空 = 该格当前没有可用引擎 */
  chain: string[];
  /** 同格内被排除的引擎及原因（只含本该匹配标签的引擎） */
  excluded: SelectionExclusion[];
  /** 该格已知缺口/未注册说明（每格一条，来自 SELECTION_GAP_NOTES） */
  notes: string[];
}

/** 按 ENGINE_TAGS 的 slot×network 解析候选（纯函数；不读配置、不发请求）。 */
/** 0.41.85（R8 / task_8.5）：某 (slot, network) 格的**默认候选池**（有序）：PREFERRED_SOURCES 列出的引擎在前，其余标签命中且非 EXPLICIT_ONLY / CONTINUATION_ONLY 的按 ALL_ENGINES 追加。设置页覆盖只能在这个池内重排。 */
export function defaultCellCandidates(slot: Slot, net: NetworkTag): string[] {
  const preferred = PREFERRED_SOURCES[slot]?.[net] ?? [];
  const ordered: string[] = preferred.map((e) => e.engine).filter((id) => ALL_ENGINES.includes(id));
  const listed = new Set(ordered);
  for (const id of ALL_ENGINES) {
    if (listed.has(id)) continue;
    const tags = ENGINE_TAGS[id];
    if (!tags) continue;
    if ((tags.slot ?? "web") !== slot || tags.network !== net) continue;
    if (EXPLICIT_ONLY_ENGINES.includes(id) || CONTINUATION_ONLY_ENGINES.includes(id)) continue;
    ordered.push(id);
    listed.add(id);
  }
  return ordered;
}

/** 归一化设置页写入的 preferredSources：只保留合法 `slot|network` 键与去重后的字符串数组；其余丢弃（不抛错，不静默改别的键）。 */
export function normalizePreferredOverrides(raw: unknown): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    const m = /^(web|news|baike|wiki|image|video|shorts|dev)\|(cn|global)$/.exec(key);
    if (!m || !Array.isArray(value)) continue;
    const list: string[] = [];
    for (const item of value) {
      if (typeof item !== "string") continue;
      const id = item.trim();
      if (id && !list.includes(id)) list.push(id);
    }
    if (list.length > 0) out[key] = list;
  }
  return out;
}

/** 生效顺序：覆盖表里该格的条目先按用户顺序（只收默认池内、已注册、且标签属于本格的引擎）；池内其余引擎按默认顺序补齐。池外的引擎/未知 id 一律忽略——覆盖只能重排，不能把引擎塞进不属于它的格。 */
export function effectiveCellCandidates(slot: Slot, net: NetworkTag, overrides?: Record<string, string[]> | null): string[] {
  const pool = defaultCellCandidates(slot, net);
  if (pool.length === 0) return pool;
  const wanted = overrides && typeof overrides === "object" ? overrides[`${slot}|${net}`] : undefined;
  if (!Array.isArray(wanted) || wanted.length === 0) return pool;
  const allowed = new Set(pool);
  const out: string[] = [];
  for (const item of wanted) {
    if (typeof item === "string" && allowed.has(item) && !out.includes(item)) out.push(item);
  }
  if (out.length === 0) return pool;
  for (const id of pool) if (!out.includes(id)) out.push(id);
  return out;
}

/** 0.41.85（task_8.5）：把某格的引擎在生效顺序里上移/下移 delta 位（仅相邻交换，越界不动），返回新的覆盖表副本。新顺序若与默认池一致 → 删除该格覆盖（配置保持最小、空表即默认）。不改入参。 */
export function moveCellEngine(overrides: Record<string, string[]> | null | undefined, slot: Slot, net: NetworkTag, engine: string, delta: number): Record<string, string[]> {
  const next: Record<string, string[]> = { ...(overrides && typeof overrides === "object" ? overrides : {}) };
  const key = `${slot}|${net}`;
  const eff = effectiveCellCandidates(slot, net, next);
  const from = eff.indexOf(engine);
  const to = from + (Number.isFinite(delta) ? Math.trunc(delta) : 0);
  if (from < 0 || to < 0 || to >= eff.length || to === from) return next;
  const moved = eff.slice();
  moved[from] = eff[to];
  moved[to] = engine;
  if (moved.join("\u0000") === defaultCellCandidates(slot, net).join("\u0000")) delete next[key];
  else next[key] = moved;
  return next;
}

/** 0.41.85（task_8.5）：把某格恢复为默认顺序（删除该格覆盖）。返回新副本，不改入参。 */
export function resetCellOrder(overrides: Record<string, string[]> | null | undefined, slot: Slot, net: NetworkTag): Record<string, string[]> {
  const next: Record<string, string[]> = { ...(overrides && typeof overrides === "object" ? overrides : {}) };
  delete next[`${slot}|${net}`];
  return next;
}

export function resolveSelection(selection: SlotNetworkSelection, ctx: SelectionContext = {}): SelectionResolution {
  const disabled = new Set(Array.isArray(ctx.disabledEngines) ? ctx.disabledEngines : []);
  const browserTierOpen = ctx.browserTierOpen !== false;
  const missingPrereq = typeof ctx.missingPrereq === "function" ? ctx.missingPrereq : () => false;
  const chain: string[] = [];
  const excluded: SelectionExclusion[] = [];
  const notes: string[] = [];
  const seen = new Set<string>();

  for (const slot of selection.slots) {
    const nets: NetworkTag[] = selection.network === "auto" ? ["cn", "global"] : [selection.network];
    for (const net of nets) {
      const cellKey = `${slot}|${net}`;
      // 0.41.85（task_8.5）：默认候选池（PREFERRED_SOURCES + 标签命中的自动档）叠加设置页 preferredSources 覆盖（只重排池内顺序）。
      const ordered: string[] = effectiveCellCandidates(slot, net, ctx.preferredOverrides);
      const forcingGlobal = selection.network === "global";
      for (const id of ordered) {
        if (seen.has(id)) continue;
        seen.add(id);
        const isBrowser = BROWSER_TIER_ENGINES.includes(id);
        // 0.41.85（R8 / task_8.2）：显式 network=global = 必须走外部/代理出口。
        if (forcingGlobal) {
          if (ctx.hasProxy === false) {
            excluded.push({ engine: id, reason: "egress-unavailable", detail: "network=global needs a proxy candidate, none is configured (httpsProxy / followed browser proxy)" });
            continue;
          }
          if (!EGRESS_ROUTED_ENGINES.includes(id)) {
            excluded.push({ engine: id, reason: "no-proxy-path", detail: "request layer uses process-global fetch (ignores HTTPS_PROXY) or fixed direct; cannot be forced onto an external egress" });
            continue;
          }
        }
        if (disabled.has(id)) {
          const browserOff = isBrowser && ctx.gateReason && /browser tier is off/.test(ctx.gateReason);
          excluded.push({ engine: id, reason: "disabled", detail: browserOff ? "browser tier is switched off in settings" : "disabled in settings (disabledEngines / blockSystemSearch / browserTierEnabled)" });
          continue;
        }
        if (isBrowser && !browserTierOpen) {
          excluded.push({ engine: id, reason: "browser-tier-unavailable", detail: ctx.gateReason || "browser tier is not ready (browser tier switched off, tripped, or dsh-browser-cdp unavailable)" });
          continue;
        }
        if (missingPrereq(id)) {
          excluded.push({ engine: id, reason: "missing-prerequisite", detail: "API key / CLI / instance prerequisite is not configured" });
          continue;
        }
        chain.push(id);
      }
      const note = SELECTION_GAP_NOTES[cellKey];
      if (note && !notes.includes(note)) notes.push(note);
    }
  }
  return { selection, chain, excluded, notes };
}

/** no-engine-for-selection 的完整文案：选择、已注册但被排除的引擎与原因、该格缺口。 */
export function formatNoEngineSelectionError(resolution: SelectionResolution): string {
  const { selection, excluded, notes } = resolution;
  const head = `no-engine-for-selection: slot=${selection.slots.join("+")} network=${selection.network}`;
  const parts: string[] = [head];
  if (excluded.length > 0) {
    parts.push("blocked candidates: " + excluded.map((e) => `${e.engine} [${e.reason}: ${e.detail}]`).join("; "));
  } else {
    parts.push("blocked candidates: none registered for this slot/network");
  }
  if (notes.length > 0) parts.push("known gaps: " + notes.join(" | "));
  parts.push("nothing outside the requested selection was tried (no silent fallback to web or to another region)");
  return parts.join(" — ");
}
