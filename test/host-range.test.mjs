// 宿主版本区间：**双端**（>=0.1.0-rc.2 <0.5.0-0）。
//
// 0.4.0 适配（2026-12-27）：engines.dsh 上界抬到 <0.5.0-0（0.4.0 线 alpha.1..rc.1 放行，
// 0.5.0 起仍拒载）。枚举式 dsh-* peer 同步追加 0.4.0-alpha.1/alpha.2/alpha.3/rc.1；
// 新增 optional peer @deepseek-ai/dsh-client-commands 承接 0.4.0-alpha.2+ 的 commandUi 服务。
//
// 自带 semver 比较：这里断言的是区间语义本身，不引依赖。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(fs.readFileSync(path.join(here, "..", "package.json"), "utf8"));

function parse(v) {
  const [core, pre = ""] = v.split("-", 2);
  const nums = core.split(".").map(Number);
  return { nums: [nums[0] ?? 0, nums[1] ?? 0, nums[2] ?? 0], pre: pre === "" ? [] : pre.split(".") };
}

function cmp(a, b) {
  const x = parse(a);
  const y = parse(b);
  for (let i = 0; i < 3; i += 1) {
    const d = x.nums[i] - y.nums[i];
    if (d !== 0) return d < 0 ? -1 : 1;
  }
  if (x.pre.length === 0 && y.pre.length === 0) return 0;
  if (x.pre.length === 0) return 1;
  if (y.pre.length === 0) return -1;
  const n = Math.max(x.pre.length, y.pre.length);
  for (let i = 0; i < n; i += 1) {
    const p = x.pre[i];
    const q = y.pre[i];
    if (p === undefined) return -1;
    if (q === undefined) return 1;
    if (p === q) continue;
    const pn = /^\d+$/.test(p);
    const qn = /^\d+$/.test(q);
    if (pn && qn) return Number(p) < Number(q) ? -1 : 1;
    if (pn) return -1;
    if (qn) return 1;
    return p < q ? -1 : 1;
  }
  return 0;
}

/** 只支持本仓实际使用的那一种区间：">=lo <hi"（两端均可带预发布）。 */
function admits(range, version) {
  const m = /^>=(\S+)\s+<(\S+)$/.exec(range.trim());
  assert.ok(m, `不支持的区间写法: ${range}`);
  return cmp(version, m[1]) >= 0 && cmp(version, m[2]) < 0;
}

test("engines.dsh 是双端区间，两处一致", () => {
  assert.equal(pkg.engines.dsh, ">=0.1.0-rc.2 <0.5.0-0");
  assert.equal(pkg.dsh.engines?.dsh ?? pkg.engines.dsh, pkg.engines.dsh);
});

test("真实语义：0.1.0-rc.2 / 0.2.x / 0.3.x / 0.4.0-alpha.1..rc.1 放行；0.5.0 起拒", () => {
  const r = pkg.engines.dsh;
  assert.equal(admits(r, "0.1.0-rc.1"), false);
  assert.equal(admits(r, "0.1.0-rc.2"), true);
  assert.equal(admits(r, "0.2.3-alpha.3"), true);
  assert.equal(admits(r, "0.2.2-rc.5"), true);
  assert.equal(admits(r, "0.3.0-alpha.1"), true);
  assert.equal(admits(r, "0.3.0-rc.1"), true);
  assert.equal(admits(r, "0.3.0-rc.2"), true);
  assert.equal(admits(r, "0.3.0"), true);
  assert.equal(admits(r, "0.4.0-alpha.1"), true);
  assert.equal(admits(r, "0.4.0-alpha.2"), true);
  assert.equal(admits(r, "0.4.0-alpha.3"), true);
  assert.equal(admits(r, "0.4.0-rc.1"), true);
  assert.equal(admits(r, "0.4.0"), true);
  assert.equal(admits(r, "0.5.0-alpha.1"), false);
  assert.equal(admits(r, "0.5.0"), false);
});

test("dshReleases 显式登记 0.3 的三条（experimental）", () => {
  const rel = pkg.dsh.compatibility.dshReleases;
  assert.equal(rel["0.3.0-alpha.1"], "experimental");
  assert.equal(rel["0.3.0-rc.1"], "experimental");
  assert.equal(rel["0.3.0-rc.2"], "experimental");
  assert.equal(rel["0.2.2-rc.5"], "compatible");
});

test("枚举式 peer 已补 0.3.0-rc.2 与 0.4.0 线四条（alpha.1/alpha.2/alpha.3/rc.1）", () => {
  const peers = pkg.peerDependencies;
  for (const name of [
    "@deepseek-ai/dsh-client-ui-commands",
    "@deepseek-ai/dsh-client-ui-plugin-manager",
    "@deepseek-ai/dsh-client-ui-renderer",
    "@deepseek-ai/dsh-settings",
    "@deepseek-ai/dsh-tools",
  ]) {
    assert.ok(typeof peers[name] === "string", `缺少 peer: ${name}`);
    assert.ok(peers[name].includes("0.2.2-rc.5"), `${name} 丢了 0.2.2-rc.5`);
    assert.ok(peers[name].includes("0.3.0-rc.1"), `${name} 未枚举 0.3.0-rc.1`);
    assert.ok(peers[name].includes("0.3.0-rc.2"), `${name} 未枚举 0.3.0-rc.2`);
    for (const tag of ["0.4.0-alpha.1", "0.4.0-alpha.2", "0.4.0-alpha.3", "0.4.0-rc.1"]) {
      assert.ok(peers[name].includes(tag), `${name} 未枚举 ${tag}`);
    }
    assert.ok(!peers[name].includes("0.5.0"), `${name} 不应越到 0.5`);
  }
  // 0.4.0-alpha.2+ moved commandUi to dsh-client-commands; declared as an optional peer.
  const cmds = peers["@deepseek-ai/dsh-client-commands"];
  assert.equal(typeof cmds, "string", "缺少 peer: @deepseek-ai/dsh-client-commands");
  for (const tag of ["0.4.0-alpha.1", "0.4.0-alpha.2", "0.4.0-alpha.3", "0.4.0-rc.1"]) {
    assert.ok(cmds.includes(tag), `dsh-client-commands 未枚举 ${tag}`);
  }
  assert.equal(pkg.peerDependenciesMeta?.["@deepseek-ai/dsh-client-commands"]?.optional, true);
});

// 注册形状：6 个工具必须是**单参**注册（`tools.register(defineTool({...}))`）。
//
// 为什么锁这条：本仓在 0.3 线上不装门控，靠的正是"单参注册、无 when"这一事实。
// 一旦有人给它补上 `, { when }`，就落进和 taskboard / workspace-lifecycle 同一个缺口
// ——0.2.3-alpha.3 之后注册面换成 `register(tool)` + `include(registry)`，第二参会被静默忽略，
// 收窄直接失效（fail-open 到全量可见）。这条断言让"加 when"在测试里立刻变红。
test("7 个工具注册调用均为单参（无 when），0.3 线不依赖门控收窄", () => {
  const srcPath = path.join(here, "..", "src", "index.ts");
  const src = fs.readFileSync(srcPath, "utf8");
  const needle = "tools.register(";
  const calls = [];
  let from = 0;
  for (;;) {
    const at = src.indexOf(needle, from);
    if (at === -1) break;
    from = at + needle.length;
    // 从 needle 的 '(' 开始配平括号，取出实参文本
    let depth = 0;
    let end = at + needle.length - 1;
    for (; end < src.length; end += 1) {
      const c = src[end];
      if (c === "(") depth += 1;
      else if (c === ")") {
        depth -= 1;
        if (depth === 0) break;
      }
    }
    const args = src.slice(at + needle.length, end);
    const line = src.slice(0, at).split("\n").length;
    calls.push({ line, args });
  }
  // 0.41.94：+ image_search → 7 处 tools.register(。
  assert.equal(calls.length, 7, `期望 7 处 tools.register(，实际 ${calls.length}`);
  for (const { line, args } of calls) {
    // 深度 0 的逗号 = 真的传了第二个参数
    let depth = 0;
    let topLevelComma = -1;
    for (let i = 0; i < args.length; i += 1) {
      const c = args[i];
      if (c === "(" || c === "[" || c === "{") depth += 1;
      else if (c === ")" || c === "]" || c === "}") depth -= 1;
      else if (c === "," && depth === 0) {
        topLevelComma = i;
        break;
      }
    }
    assert.equal(
      topLevelComma,
      -1,
      `src/index.ts:${line} 的 tools.register( 传了第二个参数（疑似 when）：0.3 线会被静默忽略，收窄失效`,
    );
  }
});
