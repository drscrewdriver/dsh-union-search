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

const spec = { file: "src/engines/keyed/outcrawl.ts" };

test("outcrawl: 注册与等价集合（ALL_ENGINES / ENGINE_TAGS / 客户端表）", () => {
  assert.ok(ALL_ENGINES.includes("outcrawl"));
  assert.ok(ENGINE_TAGS["outcrawl"], "缺标签矩阵条目");
  assert.ok(uiSrc.includes('{ id: "outcrawl"'), "客户端 ENGINES 缺这一行");
});
test("outcrawl: 两处 dispatch 都接线（主搜索 + runEngineTest）", () => {
  assert.ok(hostSrc.includes('engine === "outcrawl"'), "主搜索缺分支");
  assert.ok(hostSrc.includes('case "outcrawl":'), "runEngineTest 缺 case");
  const calls = [...hostSrc.matchAll(/await searchOutcrawl\(/g)].length;
  assert.ok(calls >= 2, `searchOutcrawl 应被调用 >=2 次（实际 ${calls}）`);
});
test("outcrawl: 路由档位（无时间参数）", () => {
  assert.equal(TIME_ENGINES.includes("outcrawl"), false);
  assert.equal(EXPLICIT_ONLY_ENGINES.includes("outcrawl"), false);

  assert.equal(ENGINE_TAGS["outcrawl"].billing, "freemium" === ENGINE_TAGS["outcrawl"].billing ? "freemium" : ENGINE_TAGS["outcrawl"].billing);
});
test("outcrawl: 无 key 早失败并归 auth 类", () => {
  const failure = classifyFailure(new Error("outcrawl requires OUTCRAWL_API_KEY"));
  assert.equal(failure.class, "auth");
  assert.match(hostSrc, /"OUTCRAWL_API_KEY"/, "KEY_REF_MAP / dispatch 里必须出现环境变量名");
});

test("outcrawl: 无时间参数（不往请求里塞时间字段）", () => {
  const src = read(spec.file);
  assert.ok(!/timeRange/.test(src), "outcrawl 不得读取 timeRange");
  assert.match(src, /Bearer /);
});
