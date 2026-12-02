#!/usr/bin/env node
// 0.24.0-rc.4（task_4c.7）：browser-free 激活/部署的**离线**一键判定件。
//
// 读三件、复算盘面、给唯一结论；不读宿主日志、不要鉴权、不连端口（findings F24）：
//   ① <dshHome>/union-search/browser-dep.json        —— 本插件本次 boot 的判定件
//   ② <egoStateDir>/activation.json                  —— dsh-browser-cdp 1.21.5 的 provide 结果
//   ③ <dshHome>/union-search/deploy-receipt.json     —— 两包部署回执（sha256 对拍）
//
// 退出码（spec §4.3）：
//   0 ready / 3 installed-not-loaded / 4 installed-disabled / 5 not-installed
//   6 部署不一致或与 --expect 断言不符 / 2 无判定件
//
// 用法：
//   node bin/probe-browser-dep.mjs
//   node bin/probe-browser-dep.mjs --expect installed-not-loaded   # 重启前预检
//   node bin/probe-browser-dep.mjs --json
//   node bin/probe-browser-dep.mjs --dsh-home <dir> --profile <dir> --ego-dir <dir>
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";

const EXIT_NO_REPORT = 2;
const EXIT_STATE = { ready: 0, "installed-not-loaded": 3, "installed-disabled": 4, "not-installed": 5 };
const EXIT_MISMATCH = 6;

const DEP_PKG = "dsh-browser-cdp";
const SELF_PKG = "dsh-union-search";

function parseArgs(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith("--")) {
      out._.push(token);
      continue;
    }
    const eq = token.indexOf("=");
    if (eq > 0) {
      out[token.slice(2, eq)] = token.slice(eq + 1);
      continue;
    }
    const key = token.slice(2);
    const next = argv[i + 1];
    if (next !== undefined && !next.startsWith("--")) {
      out[key] = next;
      i += 1;
    } else {
      out[key] = true;
    }
  }
  return out;
}

const args = parseArgs(process.argv.slice(2));

const readJson = (file) => {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
  } catch {
    return null;
  }
};

const sha256 = (file) => {
  try {
    return crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
  } catch {
    return null;
  }
};

const short = (sha) => (sha ? sha.slice(0, 8) : "-");
const atIso = (ms) => (typeof ms === "number" && ms > 0 ? new Date(ms).toISOString() : "-");

function dshHomeDir() {
  const fromArg = typeof args["dsh-home"] === "string" ? args["dsh-home"] : null;
  if (fromArg) return fromArg;
  const fromEnv = typeof process.env.DSH_HOME === "string" ? process.env.DSH_HOME.trim() : "";
  if (fromEnv) return fromEnv;
  return path.join(os.homedir(), ".dsh");
}

/** 与 dsh-browser-cdp/src/login-import.ts 的 resolveEgoStateDir 同口径（离线复算，不 import 对方包）。 */
function egoStateDir() {
  if (typeof args["ego-dir"] === "string") return args["ego-dir"];
  if (process.env.EGO_LINUX_STATE_DIR) return process.env.EGO_LINUX_STATE_DIR;
  const home = process.env.HOME || process.env.USERPROFILE || os.homedir();
  return process.platform === "win32"
    ? (process.env.LOCALAPPDATA || path.join(home, "AppData", "Local")) + "\\ego-lite-linux"
    : path.join(process.env.XDG_STATE_HOME || path.join(home, ".local", "state"), "ego-lite-linux");
}

function isProfileDir(dir) {
  try {
    if (!dir || !fs.statSync(dir).isDirectory()) return false;
    return fs.existsSync(path.join(dir, "cordis.patch.yml")) || fs.existsSync(path.join(dir, "package.json"));
  } catch {
    return false;
  }
}

/** profile 定位：显式 → DSH_PROFILE_DIR → DSH_PROFILE → 扫描（与插件内 resolveProfileDir 同序）。 */
function resolveProfileDir(dshHome, hint) {
  if (typeof args.profile === "string" && isProfileDir(args.profile)) return args.profile;
  const fromEnv = typeof process.env.DSH_PROFILE_DIR === "string" ? process.env.DSH_PROFILE_DIR.trim() : "";
  if (fromEnv && isProfileDir(fromEnv)) return fromEnv;
  const named = typeof process.env.DSH_PROFILE === "string" ? process.env.DSH_PROFILE.trim() : "";
  if (named) {
    const candidate = path.join(dshHome, "profiles", named);
    if (isProfileDir(candidate)) return candidate;
  }
  if (hint && isProfileDir(hint)) return hint;
  try {
    const profilesDir = path.join(dshHome, "profiles");
    const names = fs.readdirSync(profilesDir).filter((name) => isProfileDir(path.join(profilesDir, name)));
    const score = (name) => {
      const dir = path.join(profilesDir, name);
      let s = 0;
      if (fs.existsSync(path.join(dir, "node_modules", SELF_PKG))) s += 2;
      if (fs.existsSync(path.join(dir, "node_modules", DEP_PKG))) s += 1;
      return s;
    };
    const best = names.map((name) => ({ name, s: score(name) })).sort((a, b) => b.s - a.s)[0];
    if (best && best.s > 0) return path.join(profilesDir, best.name);
  } catch {}
  return null;
}

function readDepVersion(profileDir) {
  const pkg = readJson(path.join(profileDir, "node_modules", DEP_PKG, "package.json"));
  return pkg && typeof pkg.version === "string" ? pkg.version : null;
}

/** 与插件内 readPatchDisabledFlag 同语义（整键 disabled: 才命中，他行/注释/干扰键不算）。 */
function readPatchDisabledFlag(patchYml, depName = DEP_PKG) {
  const lines = String(patchYml || "").split(/\r?\n/);
  const hit = new RegExp("^\\s*(?:-\\s+)?(?:id|name):\\s*['\"]?" + depName + "['\"]?\\s*$");
  for (let i = 0; i < lines.length; i += 1) {
    if (!hit.test(lines[i])) continue;
    const baseIndent = /^( *)/.exec(lines[i])[1].length;
    for (let j = i + 1; j < lines.length; j += 1) {
      const line = lines[j];
      if (!line.trim() || line.trim().startsWith("#")) continue;
      const cur = /^( *)/.exec(line)[1].length;
      if (cur <= baseIndent) break;
      const m = /^\s*disabled:\s*(\S+)/.exec(line);
      if (m) return m[1] === "true";
    }
    return false;
  }
  return false;
}

// ── 三件 ────────────────────────────────────────────────────────────────
const dshHome = dshHomeDir();
const reportPath = path.join(dshHome, "union-search", "browser-dep.json");
const receiptPath = path.join(dshHome, "union-search", "deploy-receipt.json");
const egoDir = egoStateDir();
const activationPath = path.join(egoDir, "activation.json");

const report = readJson(reportPath);
const receipt = readJson(receiptPath);
const activation = readJson(activationPath);

const profileDir = resolveProfileDir(dshHome, report && report.profileDir ? String(report.profileDir) : null);

// ── 复算盘面（不信判定件自述的装/版本，独立读一次盘）─────────────────────
const diskVersion = profileDir ? readDepVersion(profileDir) : null;
let diskDisabled = false;
if (profileDir) {
  try {
    diskDisabled = readPatchDisabledFlag(fs.readFileSync(path.join(profileDir, "cordis.patch.yml"), "utf8"));
  } catch {}
}

// ── 部署一致性（回执 sha vs 现在盘上的文件）─────────────────────────────
const deployProblems = [];
if (receipt && Array.isArray(receipt.packages)) {
  for (const entry of receipt.packages) {
    const file = entry && typeof entry.mainFile === "string" ? entry.mainFile : null;
    if (!file) continue;
    const now = sha256(file);
    if (!now) deployProblems.push(`${entry.pkg}: 部署件不存在 ${file}`);
    else if (entry.sha256 && now !== entry.sha256) deployProblems.push(`${entry.pkg}: sha256 不符（回执 ${short(entry.sha256)} / 现盘 ${short(now)}）`);
  }
}

// ── 结论 ────────────────────────────────────────────────────────────────
const state = report ? String(report.state) : null;
const serviceReady = report ? report.serviceReady === true : false;
const gateOpen = report ? report.gateOpen === true : false;
const trip = report ? report.trip === true : false;
const provided = activation && Array.isArray(activation.provided) ? activation.provided : null;
const failed = activation && Array.isArray(activation.failed) ? activation.failed : null;

const lines = [];
lines.push(`report      : ${report ? reportPath : "MISSING"} ${report ? `(${atIso(report.at)}, state=${state}, serviceReady=${serviceReady}, source=${report.serviceSource ?? "-"}, attemptMs=${report.attemptMs ?? "-"})` : ""}`.trimEnd());
lines.push(
  `activation  : ${activation ? activationPath : "MISSING"}` +
    (activation ? ` (provideApi=${activation.provideApi ?? "-"}, provided=[${(provided || []).join(", ")}], failed=[${(failed || []).join(", ")}])` : "")
);
lines.push(
  `receipt     : ${receipt ? receiptPath : "MISSING"}` +
    (receipt && Array.isArray(receipt.packages)
      ? " (" + receipt.packages.map((p) => `${p.pkg}@${p.version ?? "?"} ${short(p.sha256)}`).join(", ") + ")"
      : "")
);
lines.push(
  `disk        : profile=${profileDir ?? "UNRESOLVED"} ${DEP_PKG}=${diskVersion ?? "missing"} patch.disabled=${diskDisabled}`
);
const verdictBits = report
  ? [`state=${state}`, `serviceReady=${serviceReady}`, `gateOpen=${gateOpen}`, `trip=${trip}`]
  : ["state=no-report", "serviceReady=false", "gateOpen=false", "trip=false"];
lines.push(`verdict     : ${verdictBits.join(" ")}`);
if (deployProblems.length > 0) lines.push(`DEPLOY      : ${deployProblems.join(" | ")}`);

// 盘面与判定件互相矛盾时点名（不是 gate 判据，但归因树要用）
const contradictions = [];
if (report && diskVersion === null && report.installed === true) contradictions.push("判定件说已安装，盘上找不到 " + DEP_PKG);
if (report && report.installed === true && diskVersion !== null && report.version !== diskVersion) {
  contradictions.push(`判定件版本 ${report.version} ≠ 盘上 ${diskVersion}`);
}
if (report && diskDisabled === true && report.enabled === true) contradictions.push("判定件说 enabled，patch 却标 disabled");
if (report && provided && !provided.includes("browser-fetch") && report.serviceReady === true) {
  contradictions.push("判定件说服务就绪，cdp 激活件里却没有 browser-fetch");
}
for (const c of contradictions) lines.push(`CONFLICT    : ${c}`);

const want = typeof args.expect === "string" ? args.expect : null;
if (want) lines.push(`expect      : ${want} → actual ${state ?? "no-report"} ${state === want ? "OK" : "MISMATCH"}`);

// ── 归因树（spec §5）：只在非 ready 时给下一步，ready 时不啰嗦 ──────────────
const nextSteps = [];
if (!report) {
  nextSteps.push(`没有判定件：union-search 没进 apply，或落盘失败。先确认 ${reportPath} 可写、插件已部署（见回执）。`);
} else if (state !== "ready") {
  if (!activation) nextSteps.push("cdp 无激活件 → dsh-browser-cdp 未加载（或不是 1.21.5+）。");
  else if (provided && !provided.includes("browser-fetch")) {
    nextSteps.push(failed && failed.length > 0 ? `cdp provide 抛错（failed=${failed.join(", ")}）→ 修 cdp。` : "cdp 激活件里没有 browser-fetch 也没记录 failed → 检查 provide 分支是否被执行。");
  }
  if (!serviceReady && provided && provided.includes("browser-fetch")) nextSteps.push("cdp 已 provide 但判定件看不到服务 → 看 serviceSource（reflect/event）。");
  if (serviceReady && !gateOpen) nextSteps.push("服务就绪但 gateOpen=false → 总开关关闭或 trip 落盘过；手动重开开关。");
  if (report.injectFired === false) nextSteps.push("injectFired=false → 宿主未触发 inject（记版本，不改判定链）。");
  if (diskVersion === null) nextSteps.push(`profile 下没装 ${DEP_PKG} → pnpm add ${DEP_PKG}@latest 后重启。`);
  else if (diskDisabled) nextSteps.push("patch 里 disabled: true → 去插件页启用后重启。");
}
if (deployProblems.length > 0) nextSteps.push("回执与现盘不符 → 重新跑 bin/deploy-lib.mjs（部署被覆盖或只更新了单包）。");
for (const step of nextSteps) lines.push(`next        : ${step}`);

const exitCode = !report
  ? EXIT_NO_REPORT
  : deployProblems.length > 0 || (want && state !== want)
    ? EXIT_MISMATCH
    : EXIT_STATE[state] ?? EXIT_NO_REPORT;

if (args.json) {
  process.stdout.write(
    JSON.stringify(
      {
        dshHome,
        profileDir,
        paths: { report: reportPath, activation: activationPath, receipt: receiptPath },
        report,
        activation,
        receipt: receipt ? { at: receipt.at, packages: receipt.packages } : null,
        disk: { depVersion: diskVersion, patchDisabled: diskDisabled },
        deployProblems,
        contradictions,
        expect: want,
        exitCode,
      },
      null,
      2
    ) + "\n"
  );
} else {
  process.stdout.write(lines.join("\n") + "\n");
}
process.exit(exitCode);
