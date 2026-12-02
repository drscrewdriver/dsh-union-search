// G1（0.24.2 · task_1.4）部署钉版闸：pin != 仓库版本时必须在复制前 FAIL。
// 背景（findings §一 · L3）：手工部署成功之后，宿主启动按 profile 钉版对账安装会把
// 产物换回旧版。让 deploy-lib 只看「复制是否成功」就是把假绿留到重启后，所以闸门
// 上移到复制之前，并给出可复制的修复命令。
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const script = path.join(here, "..", "bin", "deploy-lib.mjs");

const root = fs.mkdtempSync(path.join(os.tmpdir(), "us-deploy-pin-"));
const profileDir = path.join(root, "profiles", "desktop");
const deployDir = path.join(profileDir, "node_modules", "dsh-union-search");
const repoDir = path.join(root, "repo", "dsh-union-search");

const GOOD_ARTIFACT = 'export const x = ctx.inject(["webServer", "settings"], () => {});\n';
const OLD_ARTIFACT = "export const version = '0.1.0';\n";

function seed(pin) {
  fs.rmSync(profileDir, { recursive: true, force: true });
  fs.rmSync(repoDir, { recursive: true, force: true });
  fs.mkdirSync(path.join(deployDir, "lib"), { recursive: true });
  fs.writeFileSync(path.join(deployDir, "lib", "index.js"), OLD_ARTIFACT);
  fs.writeFileSync(path.join(deployDir, "package.json"), JSON.stringify({ name: "dsh-union-search", version: "0.1.0" }));
  fs.mkdirSync(path.join(repoDir, "lib"), { recursive: true });
  fs.writeFileSync(path.join(repoDir, "lib", "index.js"), GOOD_ARTIFACT);
  fs.writeFileSync(path.join(repoDir, "package.json"), JSON.stringify({ name: "dsh-union-search", version: "0.24.2-rc.1" }));
  fs.writeFileSync(path.join(profileDir, "package.json"), JSON.stringify({ dependencies: { "dsh-union-search": pin } }));
}

function deploy() {
  const env = { ...process.env, DSH_HOME: root };
  delete env.DSH_PROFILE_DIR;
  delete env.DSH_PROFILE;
  const result = spawnSync(
    process.execPath,
    [script, "--pkg", "union-search", "--profile", profileDir, "--repo", repoDir, "--dsh-home", root],
    { encoding: "utf8", env }
  );
  return { code: result.status, stdout: result.stdout || "", stderr: result.stderr || "" };
}

test("pin 与仓库版本不一致 → 复制前 FAIL，现盘字节不变，并打印修复命令", () => {
  seed("0.24.0-rc.2");
  const r = deploy();
  assert.notEqual(r.code, 0, "钉版不一致必须是非 0 退出");
  assert.match(r.stderr, /钉版闸：profile 钉 0\.24\.0-rc\.2，仓库是 0\.24\.2-rc\.1/);
  assert.match(r.stderr, /pnpm install --prefer-offline/, "必须给出修复命令");
  assert.equal(
    fs.readFileSync(path.join(deployDir, "lib", "index.js"), "utf8"),
    OLD_ARTIFACT,
    "闸门必须在复制之前生效（现盘不得被改）"
  );
  assert.equal(fs.existsSync(path.join(profileDir, "node_modules", ".deploy-backup")), false, "闸门拦下时不该产生备份");
});

test("pin == 仓库版本 → 闸门放行，正常部署", () => {
  seed("0.24.2-rc.1");
  const r = deploy();
  assert.equal(r.code, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /pin\s+: 0\.24\.2-rc\.1（与仓库版本一致，闸门放行）/);
  assert.equal(fs.readFileSync(path.join(deployDir, "lib", "index.js"), "utf8"), GOOD_ARTIFACT);
});
