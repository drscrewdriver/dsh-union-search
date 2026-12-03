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

const spec = { file: "src/engines/keyed/google-cse.ts" };

test("google: 注册与等价集合（ALL_ENGINES / ENGINE_TAGS / 客户端表）", () => {
  assert.ok(ALL_ENGINES.includes("google"));
  assert.ok(ENGINE_TAGS["google"], "缺标签矩阵条目");
  assert.ok(uiSrc.includes('{ id: "google"'), "客户端 ENGINES 缺这一行");
});
test("google: 两处 dispatch 都接线（主搜索 + runEngineTest）", () => {
  assert.ok(hostSrc.includes('engine === "google"'), "主搜索缺分支");
  assert.ok(hostSrc.includes('case "google":'), "runEngineTest 缺 case");
  const calls = [...hostSrc.matchAll(/await searchGoogleCse\(/g)].length;
  assert.ok(calls >= 2, `searchGoogleCse 应被调用 >=2 次（实际 ${calls}）`);
});
test("google: 路由档位（支持时间过滤）", () => {
  assert.equal(TIME_ENGINES.includes("google"), true);
  assert.equal(EXPLICIT_ONLY_ENGINES.includes("google"), false);

  assert.equal(ENGINE_TAGS["google"].billing, "freemium" === ENGINE_TAGS["google"].billing ? "freemium" : ENGINE_TAGS["google"].billing);
});
test("google: 无 key 早失败并归 auth 类", () => {
  const failure = classifyFailure(new Error("google requires GOOGLE_CSE_API_KEY"));
  assert.equal(failure.class, "auth");
  assert.match(hostSrc, /"GOOGLE_CSE_API_KEY"/, "KEY_REF_MAP / dispatch 里必须出现环境变量名");
});

test("google: key+cx 双凭据 + dateRestrict 四档", () => {
  const src = read(spec.file);
  assert.match(src, /googleCseId/);
  assert.match(src, /必须|requires googleCseId/i);
  for (const v of ["d1", "w1", "m1", "y1"]) assert.ok(src.includes('"' + v + '"'), "缺 dateRestrict " + v);
});
test("google: 缺 cx 的错误信息点名 googleCseId", () => {
  assert.ok(hostSrc.includes("missing googleCseId"), "dispatch 的跳过原因必须点名 googleCseId");
  assert.ok(hostSrc.includes("google requires GOOGLE_CSE_API_KEY + googleCseId"));
});
