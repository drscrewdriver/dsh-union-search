// 「代理与浏览器」面板文案的 key 集合对拍。
//
// 为什么是源码级比对：client 半被 tsdown 打成单文件 lib/client.js（ModuleLoader
// 形态，只导出 apply/inject），I18N / PROXY_COPY 都不是运行时可达的导出面。
// 文案的真相在 src/client/proxy-panel.ts，产物是派生物——所以直接对源码取 key。
// 这挡住的是最常见的一类事故：只给中文加了 key，英文界面回落成中文或空白。
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const src = readFileSync(path.join(here, "..", "src", "client", "proxy-panel.ts"), "utf8");

/** 抽出 `const ZH/EN: Record<string, string> = { ... }` 块里的 key 列表（保持出现顺序）。 */
function keysOf(name) {
  const start = src.indexOf("const " + name + ": Record<string, string> = {");
  assert.ok(start >= 0, "找不到文案块 " + name);
  const open = src.indexOf("{", start);
  const close = src.indexOf("\n}", open);
  assert.ok(close > open, "文案块 " + name + " 没有闭合");
  const body = src.slice(open + 1, close);
  const found = [];
  for (const line of body.split("\n")) {
    const m = /^\s{4}([A-Za-z_][\w]*):\s/.exec(line);
    if (m) found.push(m[1]);
  }
  return found;
}

const zhKeys = keysOf("ZH");
const enKeys = keysOf("EN");

test("代理面板文案：中英 key 集合逐字一致", () => {
  assert.ok(zhKeys.length >= 40, "文案条数过少，抽取逻辑可能失效：" + zhKeys.length);
  assert.deepEqual([...zhKeys].sort(), [...enKeys].sort());
  assert.equal(new Set(zhKeys).size, zhKeys.length, "中文块里有重复 key");
  assert.equal(new Set(enKeys).size, enKeys.length, "英文块里有重复 key");
});

test("代理面板文案：区块标题与四态文案都在", () => {
  for (const key of ["sec_proxy", "probeStateBoth", "probeStateDirectOnly", "probeStateProxyOnly", "probeStateNone", "poolOpenWindow", "hardGate"]) {
    assert.ok(zhKeys.includes(key), "缺 key " + key);
  }
});
/** 从源码里抽一个 `export const NAME: string[] = [...]` 的字符串数组。 */
function listOf(name) {
  const m = new RegExp("export const " + name + ": string\\[\\] = \\[([^\\]]*)\\]").exec(src);
  assert.ok(m, "找不到清单 " + name);
  return [...m[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]);
}

test("代理面板清单：与宿主常量逐字一致（幽灵 id 回归闸）", async () => {
  const host = await import("../lib/index.js");
  assert.deepEqual(listOf("EGRESS_HTTP_HARD_GATE"), host.NEVER_PROXY_ENGINES);
  assert.deepEqual(listOf("EGRESS_BROWSER_HARD_GATE"), host.NEVER_PROXY_BROWSER_ENGINES);
  assert.deepEqual(listOf("EGRESS_BROWSER_DEFAULT_PROXY"), host.OFFSHORE_BROWSER_ENGINES);
  assert.deepEqual([...listOf("EGRESS_HTTP_DEFAULT_PROXY")].sort(), Object.keys(host.DEFAULT_EGRESS).filter((k) => host.DEFAULT_EGRESS[k] === "proxy").sort());
  assert.deepEqual([...listOf("EGRESS_BROWSER_DEFAULT_PROXY")].sort(), Object.keys(host.DEFAULT_BROWSER_EGRESS).filter((k) => host.DEFAULT_BROWSER_EGRESS[k] === "proxy").sort());
});
