#!/usr/bin/env node
// 0.24.0-rc.4（task_4c.8）：两包「仓库 → profile」的部署一致性工具。
//
// 为什么需要它：v1 的坏产物能长期留在 profile 里，是因为「复制成功」被当成了
// 「部署成功」（findings F22：profile 里跑着一个带 BEFORE-BRIDGE-INJECT 的收窄 inject
// 版本，仓库工作树却早已修好）。本脚本把部署变成一次可对拍、可回滚、留回执的事件：
//   ① 备份现盘（<profile>/node_modules/.deploy-backup/<pkg>/<version>-<ts>/）
//   ② 复制 <repo>/lib/** 与 package.json 到 profile
//   ③ 三向核对：sha256（仓库 vs 现盘）、版本串（三处）、标记串（防串版本，见 spec §4.3）
//   ④ 写回执 <dshHome>/union-search/deploy-receipt.json
//   ⑤ 任一步失败 → 自动从备份回滚并非 0 退出
//
// 用法：
//   node bin/deploy-lib.mjs --pkg dsh-browser-cdp
//   node bin/deploy-lib.mjs --pkg union-search
//   node bin/deploy-lib.mjs --pkg cdp --dry-run      # 只跑核对，不动盘
//   node bin/deploy-lib.mjs --pkg cdp --profile <dir> --repo <dir> --dsh-home <dir>
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, "..", ".."); // mine-dsh-plugins/
const SELF_REPO = path.resolve(HERE, ".."); // dsh-union-search/

const ALIASES = {
  "union-search": "dsh-union-search",
  "dsh-union-search": "dsh-union-search",
  union: "dsh-union-search",
  cdp: "dsh-browser-cdp",
  "browser-cdp": "dsh-browser-cdp",
  "dsh-browser-cdp": "dsh-browser-cdp",
};

// 标记串核对（spec §4.3）：防「仓库产物和部署产物不是同一份」这类静默漂移。
const MARKERS = {
  "dsh-union-search": {
    mustNotContain: ["BEFORE-BRIDGE-INJECT"],
    mustContain: ['inject(["webServer", "settings"]'],
  },
  "dsh-browser-cdp": {
    mustNotContain: [],
    mustContain: ["activation.json"],
  },
};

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
const dryRun = args["dry-run"] === true;

function fail(message) {
  process.stderr.write(`FAIL  ${message}\n`);
  process.exit(1);
}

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

function dshHomeDir() {
  if (typeof args["dsh-home"] === "string") return args["dsh-home"];
  const fromEnv = typeof process.env.DSH_HOME === "string" ? process.env.DSH_HOME.trim() : "";
  return fromEnv || path.join(os.homedir(), ".dsh");
}

function isProfileDir(dir) {
  try {
    if (!dir || !fs.statSync(dir).isDirectory()) return false;
    return fs.existsSync(path.join(dir, "cordis.patch.yml")) || fs.existsSync(path.join(dir, "package.json"));
  } catch {
    return false;
  }
}

function resolveProfileDir(dshHome) {
  if (typeof args.profile === "string") {
    if (!isProfileDir(args.profile)) fail(`--profile 不是 profile 目录: ${args.profile}`);
    return args.profile;
  }
  const fromEnv = typeof process.env.DSH_PROFILE_DIR === "string" ? process.env.DSH_PROFILE_DIR.trim() : "";
  if (fromEnv && isProfileDir(fromEnv)) return fromEnv;
  const named = typeof process.env.DSH_PROFILE === "string" ? process.env.DSH_PROFILE.trim() : "";
  if (named && isProfileDir(path.join(dshHome, "profiles", named))) return path.join(dshHome, "profiles", named);
  try {
    const profilesDir = path.join(dshHome, "profiles");
    const names = fs.readdirSync(profilesDir).filter((name) => isProfileDir(path.join(profilesDir, name)));
    const scored = names
      .map((name) => {
        const dir = path.join(profilesDir, name);
        let score = 0;
        if (fs.existsSync(path.join(dir, "node_modules", "dsh-union-search"))) score += 2;
        if (fs.existsSync(path.join(dir, "node_modules", "dsh-browser-cdp"))) score += 1;
        return { dir, score };
      })
      .sort((a, b) => b.score - a.score);
    if (scored[0] && scored[0].score > 0) return scored[0].dir;
  } catch {}
  return null;
}

function copyTree(from, to) {
  const stat = fs.statSync(from);
  if (stat.isDirectory()) {
    fs.mkdirSync(to, { recursive: true });
    for (const entry of fs.readdirSync(from)) copyTree(path.join(from, entry), path.join(to, entry));
    return;
  }
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
}

function listFiles(root) {
  const out = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else out.push(full);
    }
  };
  if (fs.existsSync(root)) walk(root);
  return out;
}

// ── 参数与路径 ──────────────────────────────────────────────────────────
const rawPkg = typeof args.pkg === "string" ? args.pkg : args._[0];
if (!rawPkg) fail("缺少 --pkg <dsh-union-search|dsh-browser-cdp>");
const pkg = ALIASES[rawPkg];
if (!pkg) fail(`未知包名 ${rawPkg}（可用：${Object.keys(ALIASES).join(", ")}）`);

const dshHome = dshHomeDir();
const profileDir = resolveProfileDir(dshHome);
if (!profileDir) fail(`找不到 profile（试过 DSH_PROFILE_DIR / DSH_PROFILE / ${path.join(dshHome, "profiles")}）`);

const repoDir = typeof args.repo === "string" ? args.repo : path.join(REPO_ROOT, pkg);
if (!fs.existsSync(path.join(repoDir, "package.json"))) fail(`仓库目录不像包: ${repoDir}`);

const repoPkgJson = readJson(path.join(repoDir, "package.json"));
const repoVersion = repoPkgJson && repoPkgJson.version ? String(repoPkgJson.version) : null;
if (!repoVersion) fail(`${path.join(repoDir, "package.json")} 没有 version`);

// ── 钉版闸（0.24.2 · G1，task_1.4）──────────────────────────────────────
// findings §一 · L3：手工部署成功之后，宿主启动会按 profile package.json 的钉版跑
// pnpm install 对账，把产物换回旧版——「复制成功」于是不等于「部署生效」。
// 所以 pin 与仓库版本不一致时直接 FAIL（复制前就停），别把假绿留到重启后才暴露。
const profilePkgJson = readJson(path.join(profileDir, "package.json"));
const pinRaw = profilePkgJson && profilePkgJson.dependencies ? profilePkgJson.dependencies[pkg] : undefined;
const pinnedVersion = typeof pinRaw === "string" ? pinRaw.replace(/^[~^]/, "") : null;
if (pinnedVersion !== null && pinnedVersion !== repoVersion) {
  fail(
    `钉版闸：profile 钉 ${pinnedVersion}，仓库是 ${repoVersion}。宿主会按钉版对账安装、把产物换回去。` +
      ` 先改 ${path.join(profileDir, "package.json")} 里 ${pkg} 为 ${repoVersion}，` +
      `关掉宿主后 (cd "${profileDir}" && pnpm install --prefer-offline)，再重跑本脚本。`
  );
}
if (pinnedVersion !== null) process.stdout.write(`pin         : ${pinnedVersion}（与仓库版本一致，闸门放行）\n`);

const deployDir = path.join(profileDir, "node_modules", pkg);
if (!fs.existsSync(deployDir)) fail(`profile 里没有装 ${pkg}（${deployDir} 不存在）—— 先装再部署`);
const deployedPkgJson = readJson(path.join(deployDir, "package.json"));
const deployedVersion = deployedPkgJson && deployedPkgJson.version ? String(deployedPkgJson.version) : null;

const repoLibDir = path.join(repoDir, "lib");
const deployLibDir = path.join(deployDir, "lib");
const mainFile = path.join(deployLibDir, "index.js");
if (!fs.existsSync(path.join(repoLibDir, "index.js"))) fail(`仓库产物缺失: ${path.join(repoLibDir, "index.js")}（先 pnpm run build）`);

const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const backupDir = path.join(profileDir, "node_modules", ".deploy-backup", pkg, `${deployedVersion ?? "unknown"}-${stamp}`);

process.stdout.write(
  [
    `pkg         : ${pkg}`,
    `repo        : ${repoDir} (v${repoVersion})`,
    `profile     : ${profileDir}`,
    `deployed    : ${deployDir} (v${deployedVersion ?? "?"})`,
    `mode        : ${dryRun ? "dry-run（不动盘）" : "deploy"}`,
  ].join("\n") + "\n"
);

// ── ① 备份 ──────────────────────────────────────────────────────────────
if (!dryRun) {
  try {
    copyTree(deployLibDir, path.join(backupDir, "lib"));
    for (const name of ["package.json", "dsh-plugin.json", "cordis.patch.yml"]) {
      const src = path.join(deployDir, name);
      if (fs.existsSync(src)) copyTree(src, path.join(backupDir, name));
    }
    fs.writeFileSync(
      path.join(backupDir, "restore.txt"),
      [
        "恢复一条命令（PowerShell）：",
        `Copy-Item -Recurse -Force "${path.join(backupDir, "lib")}\\*" "${deployLibDir}"`,
        `Copy-Item -Force "${path.join(backupDir, "package.json")}" "${path.join(deployDir, "package.json")}"`,
      ].join("\n") + "\n"
    );
  } catch (error) {
    fail(`备份失败，未改动任何文件: ${error.message}`);
  }
  process.stdout.write(`backup      : ${backupDir}\n`);
}

// ── ② 复制 ──────────────────────────────────────────────────────────────
let copied = 0;
if (!dryRun) {
  try {
    copyTree(repoLibDir, deployLibDir);
    copyTree(path.join(repoDir, "package.json"), path.join(deployDir, "package.json"));
    copied = listFiles(repoLibDir).length;
  } catch (error) {
    rollback(`复制失败: ${error.message}`);
    fail(`复制失败且已回滚: ${error.message}`);
  }
}

function rollback(reason) {
  if (dryRun) return false;
  const backupLib = path.join(backupDir, "lib");
  if (!fs.existsSync(backupLib)) return false;
  try {
    // 先清掉可能复制了一半的 lib，再从备份铺回（旧版 chunk 名残留会让 import 指向错模块）
    fs.rmSync(deployLibDir, { recursive: true, force: true });
    copyTree(backupLib, deployLibDir);
    const backupPkg = path.join(backupDir, "package.json");
    if (fs.existsSync(backupPkg)) fs.copyFileSync(backupPkg, path.join(deployDir, "package.json"));
    process.stdout.write(`rollback    : ${reason} → 已从 ${backupDir} 复原\n`);
    return true;
  } catch (error) {
    process.stdout.write(`rollback    : 复原失败（人工介入）：${error.message}\n`);
    return false;
  }
}

// ── ③ 三向核对 ──────────────────────────────────────────────────────────
const repoMainSha = sha256(path.join(repoLibDir, "index.js"));
const deployMainSha = sha256(mainFile);
const markers = MARKERS[pkg] || { mustNotContain: [], mustContain: [] };
let mainSource = "";
try {
  mainSource = fs.readFileSync(mainFile, "utf8");
} catch {}
const markerResults = {
  mustNotContain: markers.mustNotContain.map((token) => ({ token, absent: !mainSource.includes(token) })),
  mustContain: markers.mustContain.map((token) => ({ token, present: mainSource.includes(token) })),
};
const markersOk =
  markerResults.mustNotContain.every((m) => m.absent) && markerResults.mustContain.every((m) => m.present);
const deployedPkgJsonAfter = readJson(path.join(deployDir, "package.json"));
const deployedVersionAfter = deployedPkgJsonAfter && deployedPkgJsonAfter.version ? String(deployedPkgJsonAfter.version) : null;

const checks = [
  { name: "sha256", ok: !!repoMainSha && repoMainSha === deployMainSha, detail: `repo=${short(repoMainSha)} deploy=${short(deployMainSha)}` },
  { name: "version", ok: repoVersion === deployedVersionAfter, detail: `repo=${repoVersion} deploy=${deployedVersionAfter ?? "?"}` },
  {
    name: "markers",
    ok: markersOk,
    detail: [...markerResults.mustNotContain.map((m) => `!${m.token}=${m.absent}`), ...markerResults.mustContain.map((m) => `${m.token}=${m.present}`)].join(" "),
  },
];

for (const check of checks) process.stdout.write(`${check.ok ? "PASS" : "FAIL"}        ${check.name}: ${check.detail}\n`);

const allOk = checks.every((c) => c.ok);

// ── ④ 回执（失败也写：next 决策需要知道「哪一版没对上」）──────────────────
const receiptPath = path.join(dshHome, "union-search", "deploy-receipt.json");
const prior = readJson(receiptPath);
const priorPackages = prior && Array.isArray(prior.packages) ? prior.packages : [];
const entry = {
  pkg,
  version: deployedVersionAfter,
  repoVersion,
  mainFile,
  sha256: deployMainSha,
  repoSha256: repoMainSha,
  deployDir,
  profileDir,
  backupDir: dryRun ? null : backupDir,
  checks,
  ok: allOk,
  at: Date.now(),
  dryRun,
};
const packages = [...priorPackages.filter((p) => p && p.pkg !== pkg), entry];
if (dryRun) {
  // dry-run 不写回执：回执的语义是「这次真的部署过」，被 dry-run 覆盖会让 probe 误判部署一致性
  process.stdout.write(`receipt     : (dry-run 不写)\n`);
} else {
  try {
    fs.mkdirSync(path.dirname(receiptPath), { recursive: true });
    const tmp = `${receiptPath}.tmp-${process.pid}`;
    fs.writeFileSync(
      tmp,
      JSON.stringify({ schema: 1, at: Date.now(), dshHome, profileDir, packages }, null, 2) + "\n",
      "utf8"
    );
    fs.renameSync(tmp, receiptPath);
    process.stdout.write(`receipt     : ${receiptPath}\n`);
  } catch (error) {
    process.stdout.write(`receipt     : 写失败（不影响部署，但验活会少一件）: ${error.message}\n`);
  }
}

if (!allOk) {
  rollback("三向核对未全 PASS");
  fail(`${pkg} 部署核对失败（已回滚）—— 看上面 FAIL 行`);
}

process.stdout.write(`OK          : ${pkg} v${deployedVersionAfter} 已部署（${dryRun ? "dry-run 未动盘" : `复制 ${copied} 个文件`}）\n`);
