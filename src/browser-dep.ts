// 0.24.0-rc.1（task_3.1/3.2）：dsh-browser-cdp 依赖探测——双通道判四态。
//   · 服务面：readService(ctx, "browser-fetch")（fence.ts，不依赖 inject 声明）；
//   · 落盘面：profile 的 node_modules/dsh-browser-cdp/package.json（装了没、哪个版本）
//     + cordis.patch.yml 行级 disabled: true（装了但被停用）。
// 只靠服务总线分不清「没装」和「装了被禁用」，动作指引会指向错的方向（spec §2）。
import fs from "node:fs";
import path from "node:path";
import { readService } from "./fence";
import { detectInstallMode } from "./provider-update";

export type BrowserDepState = "ready" | "installed-disabled" | "installed-not-loaded" | "not-installed";

export interface BrowserDepProbe {
  state: BrowserDepState;
  installed: boolean;
  version: string | null;
  enabled: boolean;
  serviceReady: boolean;
  reason: string;
}

export interface BrowserDepOptions {
  /** 跳过 30s 缓存（设置页「重新检测」按钮）。 */
  force?: boolean;
  /** profile 根目录（cordis.patch.yml 所在层）；缺省 process.cwd()，测试注入用。 */
  profileRoot?: string;
  /** 显式指定依赖所在 profile（缺省走 detectInstallMode()）；测试与 link 安装场景注入用。 */
  profileDir?: string | null;
  now?: () => number;
}

const DEP_PKG = "dsh-browser-cdp";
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

function runProbe(ctx, opts: BrowserDepOptions): BrowserDepProbe {
  const svc = readService(ctx, "browser-fetch");
  const serviceReady = !!svc && typeof svc.fetchRenderedHtml === "function";
  const profileDir = opts.profileDir !== undefined ? opts.profileDir : (detectInstallMode()?.profileDir ?? null);
  const version = readDepVersion(profileDir);
  const installed = version !== null;
  const profileRoot = opts.profileRoot ?? process.cwd();
  const enabled = !readPatchFlagFromDisk(profileRoot);
  let state: BrowserDepState;
  if (serviceReady) state = "ready";
  else if (installed && !enabled) state = "installed-disabled";
  else if (installed) state = "installed-not-loaded";
  else state = "not-installed";
  return { state, installed, version, enabled, serviceReady, reason: describeProbe(state, version) };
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
