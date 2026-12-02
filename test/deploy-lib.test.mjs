// 部署一致性工具审计（0.24.0-rc.4 · task_4c.8）
// bin/deploy-lib.mjs 的三件事，全部在临时 profile/仓目录里跑（不碰真机 profile）：
//   ① 三向核对：sha256 / 版本串 / 标记串（仓库产物与部署产物必须同一份）；
//   ② 成功路径：备份 + 复制 + 回执落盘（回执带两侧 sha256）；
//   ③ 失败路径：标记不符 → **自动回滚**（现盘字节复原）并非 0 退出。
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const script = path.join(here, "..", "bin", "deploy-lib.mjs");

const root = fs.mkdtempSync(path.join(os.tmpdir(), "us-deploy-"));
const profileDir = path.join(root, "profiles", "desktop");
const deployDir = path.join(profileDir, "node_modules", "dsh-union-search");
const repoDir = path.join(root, "repo", "dsh-union-search");
const receiptPath = path.join(root, "union-search", "deploy-receipt.json");

const OLD_ARTIFACT = "export const version = '0.1.0';\n// OLD-ARTIFACT (坏产物，部署里长期没换)\n";
const GOOD_ARTIFACT = 'export const x = ctx.inject(["webServer", "settings"], () => {});\n// 0.24.0-rc.4 修好的产物\n';
const BAD_ARTIFACT = 'console.warn("BEFORE-BRIDGE-INJECT");\nexport const x = ctx.inject(["webServer"], () => {});\n';

function seed({ artifact = GOOD_ARTIFACT, version = "0.24.0-rc.4" } = {}) {
  fs.rmSync(profileDir, { recursive: true, force: true });
  fs.rmSync(repoDir, { recursive: true, force: true });
  fs.rmSync(path.dirname(receiptPath), { recursive: true, force: true });
  // 现盘：老版本坏产物
  fs.mkdirSync(path.join(deployDir, "lib"), { recursive: true });
  fs.writeFileSync(path.join(deployDir, "lib", "index.js"), OLD_ARTIFACT);
  fs.writeFileSync(path.join(deployDir, "package.json"), JSON.stringify({ name: "dsh-union-search", version: "0.1.0" }));
  fs.writeFileSync(path.join(profileDir, "cordis.patch.yml"), "- id: dsh-union-search\n");
  // 仓库产物
  fs.mkdirSync(path.join(repoDir, "lib"), { recursive: true });
  fs.writeFileSync(path.join(repoDir, "lib", "index.js"), artifact);
  fs.writeFileSync(path.join(repoDir, "package.json"), JSON.stringify({ name: "dsh-union-search", version }));
}

function deploy(extra = []) {
  const env = { ...process.env, DSH_HOME: root };
  delete env.DSH_PROFILE_DIR;
  delete env.DSH_PROFILE;
  const result = spawnSync(
    process.execPath,
    [script, "--pkg", "union-search", "--profile", profileDir, "--repo", repoDir, "--dsh-home", root, ...extra],
    { encoding: "utf8", env }
  );
  return { code: result.status, stdout: result.stdout || "", stderr: result.stderr || "" };
}

const deployedBytes = () => fs.readFileSync(path.join(deployDir, "lib", "index.js"), "utf8");
const sha = (text) => crypto.createHash("sha256").update(text).digest("hex");

test("成功路径：备份 → 复制 → 三行 PASS → 回执记录两侧 sha256", () => {
  seed();
  const r = deploy();
  assert.equal(r.code, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /PASS\s+sha256: repo=\w{8} deploy=\w{8}/);
  assert.match(r.stdout, /PASS\s+version: repo=0\.24\.0-rc\.4 deploy=0\.24\.0-rc\.4/);
  assert.match(r.stdout, /PASS\s+markers:/);
  assert.equal(deployedBytes(), GOOD_ARTIFACT, "部署件必须与仓库产物逐字节相同");
  const receipt = JSON.parse(fs.readFileSync(receiptPath, "utf8"));
  const entry = receipt.packages.find((p) => p.pkg === "dsh-union-search");
  assert.ok(entry, "回执缺 union-search 条目");
  assert.equal(entry.ok, true);
  assert.equal(entry.sha256, sha(GOOD_ARTIFACT), "回执 sha256 应是现盘 sha");
  assert.equal(entry.repoSha256, sha(GOOD_ARTIFACT));
  assert.equal(entry.version, "0.24.0-rc.4");
  // 备份里躺着旧产物，且给了一条命令复原
  assert.ok(entry.backupDir && fs.existsSync(path.join(entry.backupDir, "lib", "index.js")), "备份缺失");
  assert.equal(fs.readFileSync(path.join(entry.backupDir, "lib", "index.js"), "utf8"), OLD_ARTIFACT, "备份必须是旧产物");
  assert.match(fs.readFileSync(path.join(entry.backupDir, "restore.txt"), "utf8"), /Copy-Item/);
});

test("失败路径：仓库产物含 BEFORE-BRIDGE-INJECT → 自动回滚，现盘复原并非 0 退出", () => {
  seed({ artifact: BAD_ARTIFACT });
  const before = deployedBytes();
  const r = deploy();
  assert.notEqual(r.code, 0, "核对失败必须非 0 退出");
  assert.match(r.stdout, /FAIL\s+markers:/);
  assert.match(r.stdout, /rollback\s+:/, "必须尝试自动回滚");
  assert.equal(deployedBytes(), before, "回滚后现盘必须与部署前逐字节相同");
  const receipt = JSON.parse(fs.readFileSync(receiptPath, "utf8"));
  const entry = receipt.packages.find((p) => p.pkg === "dsh-union-search");
  assert.equal(entry.ok, false, "失败也要留回执，供归因");
});

test("dry-run：只核对不动盘、不写回执", () => {
  seed();
  const before = deployedBytes();
  const r = deploy(["--dry-run"]);
  assert.notEqual(r.code, 0, "坏产物上 dry-run 应报 FAIL");
  assert.match(r.stdout, /dry-run \(模式\)|dry-run（不动盘）/);
  assert.equal(deployedBytes(), before, "dry-run 不得改盘");
  assert.equal(fs.existsSync(receiptPath), false, "dry-run 不得写回执");
});

test("cdp 标记校验：产物缺 activation.json 即 FAIL（防串版本）", () => {
  const cdpDeploy = path.join(profileDir, "node_modules", "dsh-browser-cdp");
  const cdpRepo = path.join(root, "repo", "dsh-browser-cdp");
  fs.rmSync(cdpDeploy, { recursive: true, force: true });
  fs.rmSync(cdpRepo, { recursive: true, force: true });
  fs.mkdirSync(path.join(cdpDeploy, "lib"), { recursive: true });
  fs.writeFileSync(path.join(cdpDeploy, "lib", "index.js"), "// 1.21.4 without activation\n");
  fs.writeFileSync(path.join(cdpDeploy, "package.json"), JSON.stringify({ name: "dsh-browser-cdp", version: "1.21.4" }));
  fs.mkdirSync(path.join(cdpRepo, "lib"), { recursive: true });
  fs.writeFileSync(path.join(cdpRepo, "lib", "index.js"), "// 1.21.5 no marker here\n");
  fs.writeFileSync(path.join(cdpRepo, "package.json"), JSON.stringify({ name: "dsh-browser-cdp", version: "1.21.5" }));
  const env = { ...process.env, DSH_HOME: root };
  delete env.DSH_PROFILE_DIR;
  delete env.DSH_PROFILE;
  const r = spawnSync(
    process.execPath,
    [script, "--pkg", "cdp", "--profile", profileDir, "--repo", cdpRepo, "--dsh-home", root],
    { encoding: "utf8", env }
  );
  assert.notEqual(r.status, 0);
  assert.match(r.stdout || "", /FAIL\s+markers:/);
  assert.equal(fs.readFileSync(path.join(cdpDeploy, "lib", "index.js"), "utf8"), "// 1.21.4 without activation\n", "回滚应复原 1.21.4");
});
