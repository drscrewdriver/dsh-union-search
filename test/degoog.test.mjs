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

const spec = { file: "src/engines/free/degoog.ts" };

test("degoog: 注册与等价集合（ALL_ENGINES / ENGINE_TAGS / 客户端表）", () => {
  assert.ok(ALL_ENGINES.includes("degoog"));
  assert.ok(ENGINE_TAGS["degoog"], "缺标签矩阵条目");
  assert.ok(uiSrc.includes('{ id: "degoog"'), "客户端 ENGINES 缺这一行");
});
test("degoog: 两处 dispatch 都接线（主搜索 + runEngineTest）", () => {
  assert.ok(hostSrc.includes('engine === "degoog"'), "主搜索缺分支");
  assert.ok(hostSrc.includes('case "degoog":'), "runEngineTest 缺 case");
  const calls = [...hostSrc.matchAll(/await searchDegoog\(/g)].length;
  assert.ok(calls >= 2, `searchDegoog 应被调用 >=2 次（实际 ${calls}）`);
});
test("degoog: 路由档位（支持时间过滤）", () => {
  assert.equal(TIME_ENGINES.includes("degoog"), true);
  assert.equal(EXPLICIT_ONLY_ENGINES.includes("degoog"), false);


});

test("degoog: 实例地址规范化（host / host/api 都归一到 /api/search）", () => {
  const src = read(spec.file);
  assert.match(src, /\/api\/search/, "必须归一到 /api/search");
  assert.match(src, /instanceCooldowns/, "必须有实例级冷却表");
  assert.match(src, /time_range/, "时间参数用 time_range");
});
test("degoog: 无实例=不可用（dispatch 里跳过而非失败）", () => {
  assert.match(hostSrc, /resolveDegoogInstances\(cfg\)/, "主 dispatch 必须前置判定实例池");
  assert.match(hostSrc, /degoogInstances is not configured/);
});
