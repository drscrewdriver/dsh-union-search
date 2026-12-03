import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ALL_ENGINES, ENGINE_TAGS, TIME_ENGINES, EXPLICIT_ONLY_ENGINES, NEVER_PROXY_ENGINES, classifyFailure } from "../lib/index.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.join(here, "..");
const read = (rel) => readFileSync(path.join(repo, rel), "utf8");
const hostSrc = read("src/index.ts");
const uiSrc = read("src/client/ui.ts");

const spec = { file: "src/engines/free/toutiao.ts" };

test("toutiao: 注册与等价集合（ALL_ENGINES / ENGINE_TAGS / 客户端表）", () => {
  assert.ok(ALL_ENGINES.includes("toutiao"));
  assert.ok(ENGINE_TAGS["toutiao"], "缺标签矩阵条目");
  assert.ok(uiSrc.includes('{ id: "toutiao"'), "客户端 ENGINES 缺这一行");
});
test("toutiao: 两处 dispatch 都接线（主搜索 + runEngineTest）", () => {
  assert.ok(hostSrc.includes('engine === "toutiao"'), "主搜索缺分支");
  assert.ok(hostSrc.includes('case "toutiao":'), "runEngineTest 缺 case");
  const calls = [...hostSrc.matchAll(/await searchToutiao\(/g)].length;
  assert.ok(calls >= 2, `searchToutiao 应被调用 >=2 次（实际 ${calls}）`);
});
test("toutiao: 路由档位（无时间参数）", () => {
  assert.equal(TIME_ENGINES.includes("toutiao"), false);
  assert.equal(EXPLICIT_ONLY_ENGINES.includes("toutiao"), true);
  assert.equal(ENGINE_TAGS["toutiao"].network, "cn");

});

test("toutiao: JSON island 正反序双扫（article_url + title）", () => {
  const src = read(spec.file);
  assert.match(src, /article_url/);
  assert.match(src, /nearestBefore/);
  assert.match(src, /nearestAfter/);
  assert.ok(NEVER_PROXY_ENGINES.includes("toutiao"));
});
