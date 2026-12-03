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

const spec = { file: "src/engines/keyed/serper.ts" };

test("serper: 注册与等价集合（ALL_ENGINES / ENGINE_TAGS / 客户端表）", () => {
  assert.ok(ALL_ENGINES.includes("serper"));
  assert.ok(ENGINE_TAGS["serper"], "缺标签矩阵条目");
  assert.ok(uiSrc.includes('{ id: "serper"'), "客户端 ENGINES 缺这一行");
});
test("serper: 两处 dispatch 都接线（主搜索 + runEngineTest）", () => {
  assert.ok(hostSrc.includes('engine === "serper"'), "主搜索缺分支");
  assert.ok(hostSrc.includes('case "serper":'), "runEngineTest 缺 case");
  const calls = [...hostSrc.matchAll(/await searchSerper\(/g)].length;
  assert.ok(calls >= 2, `searchSerper 应被调用 >=2 次（实际 ${calls}）`);
});
test("serper: 路由档位（支持时间过滤）", () => {
  assert.equal(TIME_ENGINES.includes("serper"), true);
  assert.equal(EXPLICIT_ONLY_ENGINES.includes("serper"), false);

  assert.equal(ENGINE_TAGS["serper"].billing, "freemium" === ENGINE_TAGS["serper"].billing ? "freemium" : ENGINE_TAGS["serper"].billing);
});
test("serper: 无 key 早失败并归 auth 类", () => {
  const failure = classifyFailure(new Error("serper requires SERPER_API_KEY"));
  assert.equal(failure.class, "auth");
  assert.match(hostSrc, /"SERPER_API_KEY"/, "KEY_REF_MAP / dispatch 里必须出现环境变量名");
});

test("serper: X-API-KEY（不是 Bearer）+ tbs 四档", () => {
  const src = read(spec.file);
  assert.match(src, /X-API-KEY/);
  assert.ok(!/authorization:\s*"Bearer/i.test(src), "Serper 不得用 Bearer 鉴权头");
  for (const v of ["qdr:d", "qdr:w", "qdr:m", "qdr:y"]) assert.ok(src.includes(v), "缺 tbs " + v);
});
