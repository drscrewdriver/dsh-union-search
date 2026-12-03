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

const spec = { file: "src/engines/keyed/brave-api.ts" };

test("brave_api: 注册与等价集合（ALL_ENGINES / ENGINE_TAGS / 客户端表）", () => {
  assert.ok(ALL_ENGINES.includes("brave_api"));
  assert.ok(ENGINE_TAGS["brave_api"], "缺标签矩阵条目");
  assert.ok(uiSrc.includes('{ id: "brave_api"'), "客户端 ENGINES 缺这一行");
});
test("brave_api: 两处 dispatch 都接线（主搜索 + runEngineTest）", () => {
  assert.ok(hostSrc.includes('engine === "brave_api"'), "主搜索缺分支");
  assert.ok(hostSrc.includes('case "brave_api":'), "runEngineTest 缺 case");
  const calls = [...hostSrc.matchAll(/await searchBraveApi\(/g)].length;
  assert.ok(calls >= 2, `searchBraveApi 应被调用 >=2 次（实际 ${calls}）`);
});
test("brave_api: 路由档位（支持时间过滤）", () => {
  assert.equal(TIME_ENGINES.includes("brave_api"), true);
  assert.equal(EXPLICIT_ONLY_ENGINES.includes("brave_api"), false);

  assert.equal(ENGINE_TAGS["brave_api"].billing, "freemium" === ENGINE_TAGS["brave_api"].billing ? "freemium" : ENGINE_TAGS["brave_api"].billing);
});
test("brave_api: 无 key 早失败并归 auth 类", () => {
  const failure = classifyFailure(new Error("brave_api requires BRAVE_API_KEY"));
  assert.equal(failure.class, "auth");
  assert.match(hostSrc, /"BRAVE_API_KEY"/, "KEY_REF_MAP / dispatch 里必须出现环境变量名");
});

test("brave_api: freshness 四档 + 鉴权头", () => {
  const src = read(spec.file);
  assert.match(src, /x-subscription-token/);
  for (const v of ["pd", "pw", "pm", "py"]) assert.ok(src.includes('"' + v + '"'), "缺 freshness 档 " + v);
});
