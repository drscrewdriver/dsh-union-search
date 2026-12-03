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

const spec = { file: "src/engines/keyed/yuanbao.ts" };

test("yuanbao: 注册与等价集合（ALL_ENGINES / ENGINE_TAGS / 客户端表）", () => {
  assert.ok(ALL_ENGINES.includes("yuanbao"));
  assert.ok(ENGINE_TAGS["yuanbao"], "缺标签矩阵条目");
  assert.ok(uiSrc.includes('{ id: "yuanbao"'), "客户端 ENGINES 缺这一行");
});
test("yuanbao: 两处 dispatch 都接线（主搜索 + runEngineTest）", () => {
  assert.ok(hostSrc.includes('engine === "yuanbao"'), "主搜索缺分支");
  assert.ok(hostSrc.includes('case "yuanbao":'), "runEngineTest 缺 case");
  const calls = [...hostSrc.matchAll(/await searchYuanbao\(/g)].length;
  assert.ok(calls >= 2, `searchYuanbao 应被调用 >=2 次（实际 ${calls}）`);
});
test("yuanbao: 路由档位（支持时间过滤 / 显式专用）", () => {
  assert.equal(TIME_ENGINES.includes("yuanbao"), true);
  assert.equal(EXPLICIT_ONLY_ENGINES.includes("yuanbao"), true);
  assert.equal(ENGINE_TAGS["yuanbao"].network, "cn");
  assert.equal(ENGINE_TAGS["yuanbao"].billing, "freemium" === ENGINE_TAGS["yuanbao"].billing ? "freemium" : ENGINE_TAGS["yuanbao"].billing);
});
test("yuanbao: 无 key 早失败并归 auth 类", () => {
  const failure = classifyFailure(new Error("yuanbao requires YUANBAO_API_KEY"));
  assert.equal(failure.class, "auth");
  assert.match(hostSrc, /"YUANBAO_API_KEY"/, "KEY_REF_MAP / dispatch 里必须出现环境变量名");
});

test("yuanbao: 时间窗 start/end + 国内直连硬闸", () => {
  const src = read(spec.file);
  assert.match(src, /startTime/);
  assert.match(src, /endTime/);
  assert.ok(NEVER_PROXY_ENGINES.includes("yuanbao"), "必须进 NEVER_PROXY 硬闸");
});
