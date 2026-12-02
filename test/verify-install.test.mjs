// G1（0.24.2 · task_1.4）verify-install 的三行判定必须真的能红。
// 为什么测它：核验脚本自己假绿是最坏的情况（它存在的意义就是拦 L3 回退）。
// 全部在临时目录里跑 --profile / --repo，不碰真机 profile。
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const script = path.join(here, "..", "bin", "verify-install.mjs");

const root = fs.mkdtempSync(path.join(os.tmpdir(), "us-verify-"));
const profileDir = path.join(root, "profiles", "desktop");
const repoDir = path.join(root, "repo");
const installedDir = path.join(profileDir, "node_modules", "dsh-union-search");

function seed({ repoVersion = "0.24.2-rc.1", pin = "0.24.2-rc.1", installedVersion = "0.24.2-rc.1", repoBody = "export const x = 1;\n", installedBody } = {}) {
  fs.rmSync(root, { recursive: true, force: true });
  fs.mkdirSync(path.join(repoDir, "lib"), { recursive: true });
  fs.mkdirSync(path.join(installedDir, "lib"), { recursive: true });
  fs.writeFileSync(path.join(repoDir, "package.json"), JSON.stringify({ name: "dsh-union-search", version: repoVersion }));
  fs.writeFileSync(path.join(repoDir, "lib", "index.js"), repoBody);
  fs.writeFileSync(path.join(installedDir, "package.json"), JSON.stringify({ name: "dsh-union-search", version: installedVersion }));
  fs.writeFileSync(path.join(installedDir, "lib", "index.js"), installedBody ?? repoBody);
  fs.writeFileSync(
    path.join(profileDir, "package.json"),
    JSON.stringify({ name: "desktop-profile", dependencies: pin === null ? {} : { "dsh-union-search": pin } })
  );
}

function verify(extra = []) {
  const result = spawnSync(
    process.execPath,
    [script, "--profile", profileDir, "--repo", repoDir, "--dsh-home", root, ...extra],
    { encoding: "utf8" }
  );
  return { code: result.status, stdout: result.stdout || "", stderr: result.stderr || "" };
}

test("全一致 → 退出 0，三行含 pin/repo/installed 与 PASS 结论", () => {
  seed();
  const r = verify();
  assert.equal(r.code, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /pin\s+: 0\.24\.2-rc\.1/);
  assert.match(r.stdout, /repo\s+: 0\.24\.2-rc\.1\s+sha=\w{8}/);
  assert.match(r.stdout, /installed\s+: 0\.24\.2-rc\.1\s+sha=\w{8}/);
  assert.match(r.stdout, /PASS\s+pin==repo/);
  assert.match(r.stdout, /verdict\s+: PASS/);
});

test("钉版落后（L3 回退态）→ 退出 1 并点名 pin", () => {
  seed({ pin: "0.24.0-rc.2", installedVersion: "0.24.0-rc.2" });
  const r = verify();
  assert.equal(r.code, 1, r.stdout + r.stderr);
  assert.match(r.stdout, /FAIL\s+pin==repo: pin=0\.24\.0-rc\.2 repo=0\.24\.2-rc\.1/);
  assert.match(r.stdout, /verdict\s+: FAIL/);
  assert.match(r.stdout, /pnpm install --prefer-offline/, "FAIL 结论必须给出修复命令");
});

test("钉版一致但装机件是旧字节 → 退出 1（复制成功不等于部署生效）", () => {
  seed({ installedBody: "export const x = 0;\n" });
  const r = verify();
  assert.equal(r.code, 1, r.stdout + r.stderr);
  assert.match(r.stdout, /FAIL\s+sha==installed/);
});

test("没有 profile → 退出 2（环境错误，不与版本不一致混淆）", () => {
  seed();
  fs.rmSync(profileDir, { recursive: true, force: true });
  const r = verify();
  assert.equal(r.code, 2, r.stdout + r.stderr);
  assert.match(r.stderr, /找不到 profile/);
});
