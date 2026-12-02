// 离线判定件审计（0.24.0-rc.4 · task_4c.7）
// bin/probe-browser-dep.mjs 的六种退出码各跑一条实测（checklist「可观测性」）：
//   0 ready / 3 installed-not-loaded / 4 installed-disabled / 5 not-installed
//   6 部署不一致（或 --expect 不符）/ 2 无判定件
// 全部在临时 DSH_HOME 里造盘面，绝不碰真机 ~/.dsh（判定件是作业产物）。
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const script = path.join(here, "..", "bin", "probe-browser-dep.mjs");

const root = fs.mkdtempSync(path.join(os.tmpdir(), "us-probe-"));
const profileDir = path.join(root, "profiles", "desktop");
const egoDir = path.join(root, "ego");
const reportPath = path.join(root, "union-search", "browser-dep.json");
const receiptPath = path.join(root, "union-search", "deploy-receipt.json");

fs.mkdirSync(path.join(profileDir, "node_modules", "dsh-browser-cdp"), { recursive: true });
fs.writeFileSync(path.join(profileDir, "cordis.patch.yml"), "- id: dsh-browser-cdp\n  disabled: false\n");
fs.writeFileSync(path.join(profileDir, "node_modules", "dsh-browser-cdp", "package.json"), JSON.stringify({ name: "dsh-browser-cdp", version: "1.21.5" }));
fs.mkdirSync(egoDir, { recursive: true });
fs.mkdirSync(path.join(root, "union-search"), { recursive: true });

const report = (over = {}) => ({
  schema: 1,
  at: Date.now(),
  pid: 4242,
  hostVersion: "0.2.3-alpha.2",
  state: "ready",
  serviceReady: true,
  serviceSource: "reflect",
  installed: true,
  version: "1.21.5",
  enabled: true,
  profileDir,
  gateOpen: true,
  browserTierEnabled: true,
  trip: false,
  attemptMs: 0,
  injectFired: true,
  mountAt: Date.now(),
  reason: "ok",
  ...over,
});

const writeReport = (value) => {
  if (value === null) fs.rmSync(reportPath, { force: true });
  else fs.writeFileSync(reportPath, JSON.stringify(value, null, 2));
};
const writeReceipt = (value) => {
  if (value === null) fs.rmSync(receiptPath, { force: true });
  else fs.writeFileSync(receiptPath, JSON.stringify(value, null, 2));
};

function runProbe(extraArgs = []) {
  const env = { ...process.env, DSH_HOME: root };
  delete env.DSH_PROFILE_DIR;
  delete env.DSH_PROFILE;
  delete env.EGO_LINUX_STATE_DIR;
  const result = spawnSync(
    process.execPath,
    [script, "--dsh-home", root, "--profile", profileDir, "--ego-dir", egoDir, ...extraArgs],
    { encoding: "utf8", env }
  );
  return { code: result.status, stdout: result.stdout || "", stderr: result.stderr || "" };
}

test("退出码 2：没有判定件（union-search 没进 apply / 落盘失败）", () => {
  writeReport(null);
  writeReceipt(null);
  const r = runProbe();
  assert.equal(r.code, 2, r.stdout + r.stderr);
  assert.match(r.stdout, /verdict\s+: state=no-report/);
  assert.match(r.stdout, /next\s+: 没有判定件/);
});

test("退出码 0：state=ready 且三件齐（含 activation provided 列表）", () => {
  writeReport(report());
  writeReceipt(null);
  fs.writeFileSync(
    path.join(egoDir, "activation.json"),
    JSON.stringify({ schema: 1, provideApi: "function", provided: ["browser-fetch", "browser-quick-search"], failed: [] })
  );
  const r = runProbe();
  assert.equal(r.code, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /verdict\s+: state=ready serviceReady=true gateOpen=true trip=false/);
  assert.match(r.stdout, /provided=\[browser-fetch, browser-quick-search\]/);
});

test("退出码 3：installed-not-loaded（--expect 断言同码）", () => {
  writeReport(report({ state: "installed-not-loaded", serviceReady: false, gateOpen: false, reason: "loaded?" }));
  const r = runProbe();
  assert.equal(r.code, 3, r.stdout + r.stderr);
  const expected = runProbe(["--expect", "installed-not-loaded"]);
  assert.equal(expected.code, 3, expected.stdout + expected.stderr);
  assert.match(expected.stdout, /expect\s+: installed-not-loaded → actual installed-not-loaded OK/);
});

test("退出码 4：installed-disabled（patch 标 disabled 也由盘面复算确认）", () => {
  writeReport(report({ state: "installed-disabled", serviceReady: false, gateOpen: false, enabled: false }));
  fs.writeFileSync(path.join(profileDir, "cordis.patch.yml"), "- id: dsh-browser-cdp\n  disabled: true\n");
  const r = runProbe();
  assert.equal(r.code, 4, r.stdout + r.stderr);
  assert.match(r.stdout, /patch\.disabled=true/);
  fs.writeFileSync(path.join(profileDir, "cordis.patch.yml"), "- id: dsh-browser-cdp\n  disabled: false\n");
});

test("退出码 5：not-installed", () => {
  writeReport(report({ state: "not-installed", serviceReady: false, gateOpen: false, installed: false, version: null }));
  const r = runProbe();
  assert.equal(r.code, 5, r.stdout + r.stderr);
});

test("退出码 6：回执 sha256 与现盘不符（部署被覆盖）", () => {
  const fakeMain = path.join(root, "deployed-index.js");
  fs.writeFileSync(fakeMain, "// deployed artifact\n");
  writeReport(report());
  writeReceipt({
    schema: 1,
    at: Date.now(),
    packages: [{ pkg: "dsh-union-search", version: "0.24.0-rc.4", mainFile: fakeMain, sha256: "0".repeat(64) }],
  });
  const r = runProbe();
  assert.equal(r.code, 6, r.stdout + r.stderr);
  assert.match(r.stdout, /DEPLOY\s+:.*sha256 不符/);
  // 回执如实对得上时回到状态码
  writeReceipt({
    schema: 1,
    at: Date.now(),
    packages: [
      { pkg: "dsh-union-search", version: "0.24.0-rc.4", mainFile: fakeMain, sha256: crypto.createHash("sha256").update(fs.readFileSync(fakeMain)).digest("hex") },
    ],
  });
  assert.equal(runProbe().code, 0, "回执对上时不得再判 6");
});

test("退出码 6：--expect 与实测状态不符（断言失败要响亮）", () => {
  writeReceipt(null);
  writeReport(report());
  const r = runProbe(["--expect", "installed-not-loaded"]);
  assert.equal(r.code, 6, r.stdout + r.stderr);
  assert.match(r.stdout, /MISMATCH/);
});

test("--json：机器可读，字段与退出码一致", () => {
  writeReceipt(null);
  writeReport(report({ state: "installed-not-loaded", serviceReady: false, gateOpen: false }));
  const r = runProbe(["--json"]);
  assert.equal(r.code, 3, r.stderr);
  const parsed = JSON.parse(r.stdout);
  assert.equal(parsed.report.state, "installed-not-loaded");
  assert.equal(parsed.exitCode, 3);
  assert.equal(parsed.disk.depVersion, "1.21.5");
  assert.equal(parsed.disk.patchDisabled, false);
  assert.deepEqual(parsed.deployProblems, []);
});

test("盘面与判定件矛盾时点名（CONFLICT 行，供归因树定位）", () => {
  writeReceipt(null);
  writeReport(report({ installed: true, version: "1.21.4", enabled: true }));
  const r = runProbe();
  assert.match(r.stdout, /CONFLICT\s+: 判定件版本 1\.21\.4 ≠ 盘上 1\.21\.5/);
});
