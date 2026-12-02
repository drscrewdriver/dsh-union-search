// 0.24.0-rc.1（task_3.1/3.2）：dsh-browser-cdp 依赖探测——双通道判四态。
//   · 服务面：readService(ctx, "browser-fetch")（fence.ts，不依赖 inject 声明）；
//   · 落盘面：profile 的 node_modules/dsh-browser-cdp/package.json（装了没、哪个版本）
//     + cordis.patch.yml 行级 disabled: true（装了但被停用）。
// 只靠服务总线分不清「没装」和「装了被禁用」，动作指引会指向错的方向（spec §2）。
//
// 0.24.0-rc.4（task_4c.1–4c.3）：把「本次 boot 判成什么」变成可读证据。
//   · profile 显式解析，**禁 process.cwd()**（宿主 cwd ≠ profile，v1 的 R4）；
//   · watchBrowserDep：reflect 首判 + internal/service push（global:true），返回 disposer；
//   · writeProbeReport：<dshHome>/union-search/browser-dep.json 原子落盘（tmp+rename）。
//   gate 的唯一权威仍是运行时服务面（L1）；装没装/版本/disabled 只当文案（spec §2）。
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readService } from "./fence";
import { dshHomeDir } from "./settings";
import { detectInstallMode } from "./provider-update";

export type BrowserDepState = "ready" | "installed-disabled" | "installed-not-loaded" | "not-installed";
/** 判定来源：reflect = 直读服务总线；event = internal/service 推送带过来的实例；none = 都没有。 */
export type BrowserDepServiceSource = "reflect" | "event" | "none";

export interface BrowserDepProbe {
  state: BrowserDepState;
  installed: boolean;
  version: string | null;
  enabled: boolean;
  serviceReady: boolean;
  reason: string;
  /** rc.4：判定链把「证据从哪来」写进盘面（归因树 §5 的 serviceSource 分支）。 */
  serviceSource: BrowserDepServiceSource;
  /** rc.4：本次解析到的 profile 目录（未解析到 = null，reason 标 profile-unresolved）。 */
  profileDir: string | null;
  profileResolved: boolean;
}

export interface BrowserDepOptions {
  /** 跳过 30s 缓存（设置页「重新检测」按钮）。 */
  force?: boolean;
  /** profile 根目录（cordis.patch.yml 所在层），显式注入（测试用）。 */
  profileRoot?: string;
  /** 显式指定依赖所在 profile（缺省走 resolveProfileDir()）；测试与 link 安装场景注入用。 */
  profileDir?: string | null;
  now?: () => number;
  /** 仅内部/事件路径用：internal/service 推送来的 live 实例，reflect 尚未可见时兜底。 */
  serviceHint?: unknown;
}

/** rc.4：落盘件的 schema 版本；脚本读到更高版本即知自己过期。 */
export const BROWSER_DEP_REPORT_SCHEMA = 1;
export const BROWSER_DEP_REPORT_DIR = "union-search";
export const BROWSER_DEP_REPORT_FILE = "browser-dep.json";

const DEP_PKG = "dsh-browser-cdp";
const SERVICE_NAME = "browser-fetch";
const PROBE_TTL_MS = 30_000;
const probeCache = new Map<string, { at: number; value: BrowserDepProbe }>();

/** 读依赖包实装版本；未安装/损坏返回 null。BOM 先剥（Windows profile 落盘惯例）。 */
export function readDepVersion(profileDir: string | null | undefined): string | null {
  if (!profileDir) return null;
  try {
    const raw = fs.readFileSync(path.join(profileDir, "node_modules", DEP_PKG, "package.json"), "utf8");
    const parsed = JSON.parse(raw.replace(/^\uFEFF/, ""));
    return typeof parsed.version === "string" && parsed.version ? parsed.version : null;
  } catch {
    return null;
  }
}

/**
 * 在 cordis.patch.yml 原文里找 dsh-browser-cdp 的条目行（`id:` / `name:` 命中），
 * 返回 patch 语义的 disabled 值：显式 true → true；显式 false / 无该字段 / 文件缺失 → false。
 * 真实 profile 的写法是节符在列 0（`- id: x`）、条目属性行缩进 2（见 beauticode-bridge 行，
 * findings F5）；相邻的 `disabledClips:` / `disabledEngines:` 不得误命中（只认整键 `disabled:`）。
 */
export function readPatchDisabledFlag(patchYml: string, depName: string = DEP_PKG): boolean {
  const lines = String(patchYml || "").split(/\r?\n/);
  // 整行锚定（^\s* 吃掉缩进，行首带 # 的注释自然不命中）。刻意用字符串拼接 + 双反斜杠：
  // rolldown 1.3.4 对含引号/转义的 TS 模板串有误解析（PARSE_ERROR）。
  const hit = new RegExp("^\\s*(?:-\\s+)?(?:id|name):\\s*['\"]?" + depName + "['\"]?\\s*$");
  for (let i = 0; i < lines.length; i += 1) {
    if (!hit.test(lines[i])) continue;
    // 条目基准列 = 行首缩进（节符所在列）；同级及更浅的行表示出条目作用域。
    const baseIndent = /^( *)/.exec(lines[i])![1].length;
    for (let j = i + 1; j < lines.length; j += 1) {
      const line = lines[j];
      if (!line.trim() || line.trim().startsWith("#")) continue;
      const cur = /^( *)/.exec(line)![1].length;
      if (cur <= baseIndent) break;
      const m = /^\s*disabled:\s*(\S+)/.exec(line);
      if (m) return m[1] === "true";
    }
    return false;
  }
  return false;
}

function readPatchFlagFromDisk(profileRoot: string): boolean {
  try {
    return readPatchDisabledFlag(fs.readFileSync(path.join(profileRoot, "cordis.patch.yml"), "utf8"));
  } catch {
    return false;
  }
}

function isProfileDir(dir: string): boolean {
  try {
    if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) return false;
    return fs.existsSync(path.join(dir, "cordis.patch.yml")) || fs.existsSync(path.join(dir, "package.json"));
  } catch {
    return false;
  }
}

/**
 * 从 import.meta.url 反推 profile（装上后的真实位置）：
 * `<profile>/node_modules/dsh-union-search/lib/index.js` → 父目录名 node_modules、再父名 profiles。
 * 只在**非符号链接**布局下有效（pnpm 会把真身放进 .pnpm store，Node 默认给 realpath），
 * 因此它排在 DSH_PROFILE_DIR 之后、扫描之前，作为兜底而不是主路径。
 */
function profileDirFromMetaUrl(metaUrl: string): string | null {
  try {
    const here = fileURLToPath(metaUrl);
    const pkgRoot = path.dirname(path.dirname(here)); // .../node_modules/dsh-union-search
    const nodeModules = path.dirname(pkgRoot);
    if (path.basename(nodeModules) !== "node_modules") return null;
    const profile = path.dirname(nodeModules);
    if (path.basename(path.dirname(profile)) !== "profiles") return null;
    return isProfileDir(profile) ? profile : null;
  } catch {
    return null;
  }
}

/** 扫描 <dshHome>/profiles：优先同时装了本插件与 cdp 的那个（link/多 profile 布局的兜底）。 */
function scanProfilesDir(home: string): string | null {
  try {
    const profilesDir = path.join(home, "profiles");
    const names = fs.readdirSync(profilesDir).filter((name) => isProfileDir(path.join(profilesDir, name)));
    const withDep = (dir: string) => fs.existsSync(path.join(dir, "node_modules", DEP_PKG));
    const withSelf = (dir: string) =>
      fs.existsSync(path.join(dir, "node_modules", "dsh-union-search")) ||
      fs.existsSync(path.join(dir, "node_modules", "@drscrewdriver", "dsh-union-search")) ||
      fs.existsSync(path.join(dir, "node_modules", "@drscrewdriver", "dsh-free-search"));
    const both = names.find((name) => withSelf(path.join(profilesDir, name)) && withDep(path.join(profilesDir, name)));
    if (both) return path.join(profilesDir, both);
    const self = names.find((name) => withSelf(path.join(profilesDir, name)));
    if (self) return path.join(profilesDir, self);
    const dep = names.find((name) => withDep(path.join(profilesDir, name)));
    if (dep) return path.join(profilesDir, dep);
    return null;
  } catch {
    return null;
  }
}

/**
 * rc.4（task_4c.1）：显式解析 profile 目录，**不再用 process.cwd()**。
 * 顺序：调用方显式注入 → DSH_PROFILE_DIR（宿主注入，最可信）→ import.meta.url 反推 →
 * DSH_PROFILE 指名的 profile → 扫描 <dshHome>/profiles → detectInstallMode()（历史路径，最后兜底）。
 * 解析失败返回 null，上层写 reason="profile-unresolved"。
 */
export function resolveProfileDir(opts: BrowserDepOptions = {}): string | null {
  const explicit = opts.profileRoot ?? (opts.profileDir === undefined ? null : opts.profileDir);
  if (explicit) return explicit;
  const home = dshHomeDir();
  const fromEnv = typeof process.env.DSH_PROFILE_DIR === "string" ? process.env.DSH_PROFILE_DIR.trim() : "";
  if (fromEnv && isProfileDir(fromEnv)) return fromEnv;
  const fromMeta = profileDirFromMetaUrl(import.meta.url);
  if (fromMeta) return fromMeta;
  const named = typeof process.env.DSH_PROFILE === "string" ? process.env.DSH_PROFILE.trim() : "";
  if (named) {
    const candidate = path.join(home, "profiles", named);
    if (isProfileDir(candidate)) return candidate;
  }
  const scanned = scanProfilesDir(home);
  if (scanned) return scanned;
  try {
    const legacy = detectInstallMode()?.profileDir;
    if (legacy && isProfileDir(legacy)) return legacy;
  } catch {}
  return null;
}

function describeProbe(state: BrowserDepState, version: string | null): string {
  const ver = version || "?";
  switch (state) {
    case "ready":
      return DEP_PKG + " " + ver + " 已装、已启用，browser-fetch 服务在位";
    case "installed-disabled":
      return DEP_PKG + " " + ver + " 已安装，但 cordis.patch.yml 标记 disabled —— 去插件页启用后重启宿主";
    case "installed-not-loaded":
      return DEP_PKG + " " + ver + " 已安装且未禁用，但本次宿主未加载（browser-fetch 服务不在）—— 重启宿主";
    default:
      return DEP_PKG + " 未安装 —— 先执行 pnpm add " + DEP_PKG + "@latest 并重启宿主";
  }
}

function serviceLooksReady(value: unknown): boolean {
  return !!value && typeof (value as { fetchRenderedHtml?: unknown }).fetchRenderedHtml === "function";
}

function runProbe(ctx, opts: BrowserDepOptions): BrowserDepProbe {
  const svc = readService(ctx, SERVICE_NAME);
  const fromReflect = serviceLooksReady(svc);
  // 事件路径兜底：push 已把实例递到手，但 reflect 还没可见（同 tick 内的时序差）。
  const fromEvent = !fromReflect && serviceLooksReady(opts.serviceHint);
  const serviceReady = fromReflect || fromEvent;
  const serviceSource: BrowserDepServiceSource = fromReflect ? "reflect" : fromEvent ? "event" : "none";
  // profile 定位：环境解析一次（不含调用方覆盖），再分别套 profileRoot / profileDir 覆盖——
  // 两个键在 v1 就是两个语义（patch 文件在哪 / 依赖包在哪），合一会让注入式测试与 link 装法失真。
  const ambient = resolveProfileDir();
  const patchRoot = opts.profileRoot ?? ambient;
  const pkgDir = opts.profileDir !== undefined ? opts.profileDir : patchRoot;
  const profileDir = pkgDir ?? patchRoot ?? null;
  const profileResolved = profileDir !== null;
  const version = readDepVersion(pkgDir);
  const installed = version !== null;
  const enabled = patchRoot ? !readPatchFlagFromDisk(patchRoot) : true;
  let state: BrowserDepState;
  if (serviceReady) state = "ready";
  else if (installed && !enabled) state = "installed-disabled";
  else if (installed) state = "installed-not-loaded";
  else state = "not-installed";
  const reason = profileResolved
    ? describeProbe(state, version)
    : "profile-unresolved: 无法定位 profile 目录（DSH_PROFILE_DIR / DSH_PROFILE / <dshHome>/profiles 均未命中），盘面不可信";
  return { state, installed, version, enabled, serviceReady, reason, serviceSource, profileDir, profileResolved };
}

/** 四态判定 + 30s 进程内缓存；force:true 跳过缓存（「重新检测」按钮）。 */
export function probeBrowserDep(ctx, opts: BrowserDepOptions = {}): BrowserDepProbe {
  const now = (opts.now ?? Date.now)();
  if (!opts.force) {
    for (const hit of probeCache.values()) {
      if (now - hit.at < PROBE_TTL_MS) return hit.value;
    }
  }
  const value = runProbe(ctx, opts);
  probeCache.set("last", { at: now, value });
  return value;
}

/**
 * rc.4（task_4c.2）：判定链的可观测入口。
 *   ① 订阅前先跑一次 reflect 首判——cdp 可能已先于本插件 provide（事件早于订阅的兜底）；
 *   ② 之后靠 `internal/service` 推送翻转：必须 `{ global: true }`，否则 emit 以提供方 ctx 为 this
 *      冒泡时会被提供方的 filter 挡掉（findings F20）；
 *   ③ 返回 disposer；回调抛错一律吞掉，判定链不得把宿主挂载拖下去。
 */
export function watchBrowserDep(
  ctx,
  onChange: (probe: BrowserDepProbe) => void,
  opts: BrowserDepOptions = {}
): () => void {
  let disposed = false;
  const emit = (probe: BrowserDepProbe) => {
    if (disposed) return;
    try {
      onChange?.(probe);
    } catch {}
  };
  // ① 首判（强制绕过缓存：这次 boot 的事实优先于上一次的结论）
  emit(probeBrowserDep(ctx, { ...opts, force: true }));
  // ② 订阅
  let disposeEvent = () => {};
  try {
    const on = ctx && typeof ctx.on === "function" ? ctx.on.bind(ctx) : null;
    if (on) {
      const handler = (name, value) => {
        if (String(name) !== SERVICE_NAME || disposed) return;
        emit(probeBrowserDep(ctx, { ...opts, force: true, serviceHint: value }));
      };
      const ret = on("internal/service", handler, { global: true });
      if (typeof ret === "function") disposeEvent = ret;
    }
  } catch {
    // 老宿主没有 internal/service 事件：保留首判 + 上层轮询兜底（R5，不构成正确性风险）
  }
  return () => {
    disposed = true;
    try {
      disposeEvent();
    } catch {}
  };
}

export interface BrowserDepReport {
  at: number;
  pid: number;
  hostVersion: string | null;
  state: BrowserDepState;
  serviceReady: boolean;
  serviceSource: BrowserDepServiceSource;
  installed: boolean;
  version: string | null;
  enabled: boolean;
  profileDir: string | null;
  gateOpen: boolean;
  browserTierEnabled: boolean;
  trip: boolean;
  attemptMs: number | null;
  injectFired: boolean;
  mountAt: number | null;
  reason: string;
}

/** 落盘路径（脚本与测试共用，避免两边各写一份拼接）。 */
export function browserDepReportPath(dshHome?: string): string {
  return path.join(dshHome ?? dshHomeDir(), BROWSER_DEP_REPORT_DIR, BROWSER_DEP_REPORT_FILE);
}

/** 宿主版本：宿主注入的 DSH_INSTALL_DIR/package.json，取不到就 null（不猜）。 */
function readHostVersion(): string | null {
  const envVersion = process.env.DSH_VERSION;
  if (typeof envVersion === "string" && envVersion.trim()) return envVersion.trim();
  const installDir = process.env.DSH_INSTALL_DIR;
  if (!installDir) return null;
  try {
    const parsed = JSON.parse(fs.readFileSync(path.join(installDir, "package.json"), "utf8").replace(/^\uFEFF/, ""));
    return typeof parsed.version === "string" && parsed.version ? parsed.version : null;
  } catch {
    return null;
  }
}

/**
 * rc.4（task_4c.3）：原子写 `<dshHome>/union-search/browser-dep.json`。
 * tmp 后缀带 pid+随机串（并发两次写不互相截断），rename 覆盖；任何失败只返回 null，
 * 由调用方 warn 降级——落盘是证据面，绝不能挡住挂载（spec §8）。
 */
export function writeProbeReport(
  report: BrowserDepReport,
  opts: { dshHome?: string; now?: () => number; hostVersion?: string | null } = {}
): string | null {
  const file = browserDepReportPath(opts.dshHome);
  let tmp: string | null = null;
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const body = JSON.stringify(
      {
        schema: BROWSER_DEP_REPORT_SCHEMA,
        at: opts.now ? opts.now() : Date.now(),
        hostVersion: opts.hostVersion !== undefined ? opts.hostVersion : readHostVersion(),
        ...report,
      },
      null,
      2
    );
    tmp = file + ".tmp-" + process.pid + "-" + Math.random().toString(36).slice(2, 8);
    fs.writeFileSync(tmp, body + "\n", "utf8");
    fs.renameSync(tmp, file);
    return file;
  } catch {
    if (tmp) {
      try {
        fs.unlinkSync(tmp);
      } catch {}
    }
    return null;
  }
}
