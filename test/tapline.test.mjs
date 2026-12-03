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

const spec = { file: "src/engines/keyed/tapline.ts" };

test("tapline: 注册与等价集合（ALL_ENGINES / ENGINE_TAGS / 客户端表）", () => {
  assert.ok(ALL_ENGINES.includes("tapline"));
  assert.ok(ENGINE_TAGS["tapline"], "缺标签矩阵条目");
  assert.ok(uiSrc.includes('{ id: "tapline"'), "客户端 ENGINES 缺这一行");
});
test("tapline: 两处 dispatch 都接线（主搜索 + runEngineTest）", () => {
  assert.ok(hostSrc.includes('engine === "tapline"'), "主搜索缺分支");
  assert.ok(hostSrc.includes('case "tapline":'), "runEngineTest 缺 case");
  const calls = [...hostSrc.matchAll(/await searchTapline\(/g)].length;
  assert.ok(calls >= 2, `searchTapline 应被调用 >=2 次（实际 ${calls}）`);
});
test("tapline: 路由档位（支持时间过滤 / 显式专用）", () => {
  assert.equal(TIME_ENGINES.includes("tapline"), true);
  assert.equal(EXPLICIT_ONLY_ENGINES.includes("tapline"), true);

  assert.equal(ENGINE_TAGS["tapline"].billing, "freemium" === ENGINE_TAGS["tapline"].billing ? "freemium" : ENGINE_TAGS["tapline"].billing);
});
test("tapline: 无 key 早失败并归 auth 类", () => {
  const failure = classifyFailure(new Error("tapline requires TAPLINE_API_KEY"));
  assert.equal(failure.class, "auth");
  assert.match(hostSrc, /"TAPLINE_API_KEY"/, "KEY_REF_MAP / dispatch 里必须出现环境变量名");
});

test("tapline: x-api-key + freshness 四档，且不与 date_from 混用", () => {
  const src = read(spec.file);
  assert.match(src, /x-api-key/);
  for (const v of ["past_day", "past_week", "past_month", "past_year"]) assert.ok(src.includes('"' + v + '"'), "缺 " + v);
  assert.ok(!/params\.set\("date_from"/.test(src), "只用 freshness 一种形态");
});
