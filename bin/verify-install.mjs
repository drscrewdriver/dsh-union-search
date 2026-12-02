#!/usr/bin/env node
// G1（0.24.2 · task_1.4）装机三向核验：钉版 / 仓库版本+sha / 装机版本+sha。
//
// 为什么必须核验（findings §一 · L3）：手工把 lib 复制进 profile 后，宿主启动会按
// profile package.json 的钉版跑一次 pnpm install 对账，把产物静默换回旧版。
// 「复制成功」于是不等于「部署生效」——只有 pin == 仓库版本 == 装机版（且 lib/index.js
// 字节一致）才是稳定态。本脚本把这件事变成一次可退出码判定的核验。
//
// 用法：
//   node bin/verify-install.mjs                       # 真机 profile（DSH_PROFILE_DIR / DSH_PROFILE / desktop）
//   node bin/verify-install.mjs --profile <dir> --repo <dir> --dsh-home <dir>
// 退出码：0 全一致；1 任一项不一致；2 环境/用法错误（找不到 profile 或仓库产物）。
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_REPO = path.resolve(HERE, "..");
const PKG = "dsh-union-search";

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith("--")) continue;
    const eq = token.indexOf("=");
    if (eq > 0) { out[token.slice(2, eq)] = token.slice(eq + 1); continue; }
    const key = token.slice(2);
    const next = argv[i + 1];
    if (next !== undefined && !next.startsWith("--")) { out[key] = next; i += 1; } else out[key] = true;
  }
  return out;
}

const args = parseArgs(process.argv.slice(2));
const dshHome = typeof args["dsh-home"] === "string" ? args["dsh-home"] : (process.env.DSH_HOME || path.join(os.homedir(), ".dsh"));

const readJson = (file) => {
  try { return JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "")); } catch { return null; }
};
const sha256 = (file) => {
  try { return crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex"); } catch { return null; }
};
const short = (sha) => (sha ? sha.slice(0, 8) : "-");
const versionOf = (pkgJson) => (pkgJson && pkgJson.version ? String(pkgJson.version) : null);

function resolveProfile() {
  if (typeof args.profile === "string") return args.profile;
  if (typeof process.env.DSH_PROFILE_DIR === "string" && process.env.DSH_PROFILE_DIR.trim()) return process.env.DSH_PROFILE_DIR.trim();
  const name = (process.env.DSH_PROFILE || "desktop").trim();
  const direct = path.join(dshHome, "profiles", name);
  if (fs.existsSync(path.join(direct, "package.json"))) return direct;
  try {
    for (const entry of fs.readdirSync(path.join(dshHome, "profiles"), { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const dir = path.join(dshHome, "profiles", entry.name);
      if (fs.existsSync(path.join(dir, "node_modules", PKG, "package.json"))) return dir;
    }
  } catch {}
  return null;
}

const repoDir = typeof args.repo === "string" ? args.repo : DEFAULT_REPO;
const repoPkg = readJson(path.join(repoDir, "package.json"));
const repoVersion = versionOf(repoPkg);
if (!repoVersion) {
  process.stderr.write(`FAIL 仓库 package.json 读不到版本: ${path.join(repoDir, "package.json")}\n`);
  process.exit(2);
}

const profileDir = resolveProfile();
if (!profileDir) {
  process.stderr.write(`FAIL 找不到 profile（试过 --profile / DSH_PROFILE_DIR / DSH_PROFILE / ${path.join(dshHome, "profiles")}）\n`);
  process.exit(2);
}

if (!fs.existsSync(path.join(profileDir, "package.json"))) {
  process.stderr.write(`FAIL 找不到 profile：${profileDir} 里没有 package.json\n`);
  process.exit(2);
}

const profilePkg = readJson(path.join(profileDir, "package.json"));
const pinnedRaw = profilePkg && profilePkg.dependencies ? profilePkg.dependencies[PKG] : undefined;
const pinned = typeof pinnedRaw === "string" ? pinnedRaw.replace(/^[~^]/, "") : null;

const installedDir = path.join(profileDir, "node_modules", PKG);
const installedPkg = readJson(path.join(installedDir, "package.json"));
const installedVersion = versionOf(installedPkg);

const repoMain = path.join(repoDir, "lib", "index.js");
const installedMain = path.join(installedDir, "lib", "index.js");
if (!fs.existsSync(repoMain)) {
  process.stderr.write(`FAIL 仓库产物缺失: ${repoMain}（先 pnpm run build）\n`);
  process.exit(2);
}
const repoSha = sha256(repoMain);
const installedSha = sha256(installedMain);

const checks = [
  { name: "pin==repo", ok: pinned !== null && pinned === repoVersion, detail: `pin=${pinned ?? "(未钉版)"} repo=${repoVersion}` },
  { name: "pin==installed", ok: pinned !== null && installedVersion !== null && pinned === installedVersion, detail: `pin=${pinned ?? "(未钉版)"} installed=${installedVersion ?? "(未安装)"}` },
  { name: "sha==installed", ok: !!repoSha && repoSha === installedSha, detail: `repo=${short(repoSha)} installed=${short(installedSha)}` },
];
const ok = checks.every((check) => check.ok);

process.stdout.write(
  [
    `pin        : ${pinned ?? "(未钉版)"}`,
    `repo       : ${repoVersion}  sha=${short(repoSha)}`,
    `installed  : ${installedVersion ?? "(未安装)"}  sha=${short(installedSha)}`,
    ...checks.map((check) => `${check.ok ? "PASS" : "FAIL"}${check.ok ? "       " : "       "} ${check.name}: ${check.detail}`),
    ok
      ? "verdict    : PASS（pin == repo == installed，lib/index.js 字节一致）"
      : `verdict    : FAIL —— 修复：把 ${path.join(profileDir, "package.json")} 里 ${PKG} 钉到 ${repoVersion}，关掉宿主后 (cd "${profileDir}" && pnpm install --prefer-offline)，再重跑本脚本`,
  ].join("\n") + "\n"
);

if (!ok) process.exit(1);
