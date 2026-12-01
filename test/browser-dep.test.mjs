// 依赖探测四态审计（0.24.0-rc.1 · task_3.4）
// tmp 目录伪造 profile（node_modules/dsh-browser-cdp/package.json + cordis.patch.yml），
// 服务面用 ctx stub；顺带钉 30s 缓存与 force 重探、patch 行解析的缩进边界。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { probeBrowserDep, readDepVersion, readPatchDisabledFlag } from "../lib/index.js";

const root = fs.mkdtempSync(path.join(os.tmpdir(), "us-dep-"));
const profileDir = path.join(root, "profiles", "desktop");
fs.mkdirSync(path.join(profileDir, "node_modules", "dsh-browser-cdp"), { recursive: true });
const writePkg = (version) => fs.writeFileSync(
  path.join(profileDir, "node_modules", "dsh-browser-cdp", "package.json"),
  "\uFEFF" + JSON.stringify({ name: "dsh-browser-cdp", version }), // 带 BOM，验证剥离
);
const writePatch = (body) => fs.writeFileSync(path.join(root, "cordis.patch.yml"), body);

const svcOn = { reflect: { get: (name) => (name === "browser-fetch" ? { fetchRenderedHtml: async () => "" } : undefined) } };
const svcOff = { reflect: { get: () => undefined } };
const ENABLED_PATCH = [
  "- id: dsh-browser-cdp",
  "  name: dsh-browser-cdp",
  "  disabled: false",
  "- id: beauticode-bridge",
  "  disabled: true",
  "",
].join("\n");

let clock = 1_000_000;
const opts = (extra) => ({ now: () => clock, profileRoot: root, profileDir, ...extra });

test("state=ready：服务在位（装了且启用）", () => {
  writePkg("1.21.4");
  writePatch(ENABLED_PATCH);
  clock += 60_000; // 越过上一条缓存窗口
  const r = probeBrowserDep(svcOn, opts());
  assert.equal(r.state, "ready");
  assert.equal(r.installed, true);
  assert.equal(r.version, "1.21.4");
  assert.equal(r.enabled, true);
  assert.equal(r.serviceReady, true);
});

test("state=installed-disabled：行 disabled: true 且服务不在", () => {
  writePatch(["- id: dsh-browser-cdp", "  disabled: true", "- id: web-search-free", "  config:", "    provider: bing", ""].join("\n"));
  const r = probeBrowserDep(svcOff, opts({ force: true }));
  assert.equal(r.state, "installed-disabled");
  assert.equal(r.enabled, false);
  assert.match(r.reason, /disabled/);
});

test("state=installed-not-loaded：装了没禁用但服务不在", () => {
  writePatch(ENABLED_PATCH);
  const r = probeBrowserDep(svcOff, opts({ force: true }));
  assert.equal(r.state, "installed-not-loaded");
  assert.equal(r.installed, true);
  assert.equal(r.enabled, true);
});

test("state=not-installed：包目录不存在", () => {
  const r = probeBrowserDep(svcOff, { force: true, now: () => clock, profileRoot: root, profileDir: path.join(root, "nope") });
  assert.equal(r.state, "not-installed");
  assert.equal(r.installed, false);
  assert.equal(r.version, null);
});

test("30s 缓存命中同对象；force 跳过缓存重探", () => {
  clock += 60_000;
  const first = probeBrowserDep(svcOff, opts());
  assert.equal(first.state, "installed-not-loaded");
  // 服务恢复了，但缓存未过期 → 仍旧值
  const cached = probeBrowserDep(svcOn, opts());
  assert.equal(cached, first, "TTL 内应返回同一缓存对象");
  const forced = probeBrowserDep(svcOn, opts({ force: true }));
  assert.equal(forced.state, "ready");
});

test("patch 解析边界：他行 disabled 不串位 / 注释行不算命中 / 干扰键不误判", () => {
  assert.equal(readPatchDisabledFlag("- id: dsh-browser-cdp\n- id: other\n  disabled: true\n"), false,
    "下一条条目才有的 disabled 不得被前一 id 行借去");
  assert.equal(readPatchDisabledFlag("# - id: dsh-browser-cdp\n  disabled: true\n"), false,
    "注释行不得当条目命中");
  assert.equal(readPatchDisabledFlag("- id: dsh-browser-cdp\n  config:\n    disabledClips:\n      - 4.mp4\n    disabledEngines: []\n"), false,
    "disabledClips/disabledEngines 干扰键不得误判为停用");
  assert.equal(readPatchDisabledFlag("- id: 'dsh-browser-cdp'\n  disabled: true\n"), true,
    "引号变体同样命中");
  assert.equal(readDepVersion(null), null);
  assert.equal(readDepVersion(root), null, "无 node_modules 的目录 = 未安装，不抛");
});
