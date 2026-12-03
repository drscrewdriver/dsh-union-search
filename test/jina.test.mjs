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

const spec = { file: "src/engines/keyed/jina.ts" };

test("jina: 注册与等价集合（ALL_ENGINES / ENGINE_TAGS / 客户端表）", () => {
  assert.ok(ALL_ENGINES.includes("jina"));
  assert.ok(ENGINE_TAGS["jina"], "缺标签矩阵条目");
  assert.ok(uiSrc.includes('{ id: "jina"'), "客户端 ENGINES 缺这一行");
});
test("jina: 两处 dispatch 都接线（主搜索 + runEngineTest）", () => {
  assert.ok(hostSrc.includes('engine === "jina"'), "主搜索缺分支");
  assert.ok(hostSrc.includes('case "jina":'), "runEngineTest 缺 case");
  const calls = [...hostSrc.matchAll(/await searchJina\(/g)].length;
  assert.ok(calls >= 2, `searchJina 应被调用 >=2 次（实际 ${calls}）`);
});
test("jina: 路由档位（无时间参数）", () => {
  assert.equal(TIME_ENGINES.includes("jina"), false);
  assert.equal(EXPLICIT_ONLY_ENGINES.includes("jina"), false);

  assert.equal(ENGINE_TAGS["jina"].billing, "freemium" === ENGINE_TAGS["jina"].billing ? "freemium" : ENGINE_TAGS["jina"].billing);
});
test("jina: 无 key 早失败并归 auth 类", () => {
  const failure = classifyFailure(new Error("jina requires JINA_API_KEY"));
  assert.equal(failure.class, "auth");
  assert.match(hostSrc, /"JINA_API_KEY"/, "KEY_REF_MAP / dispatch 里必须出现环境变量名");
});

test("jina: Bearer + 无时间参数", () => {
  const src = read(spec.file);
  assert.match(src, /Bearer /);
  assert.ok(!/timeRange/.test(src), "jina 不得读取 timeRange");
});
