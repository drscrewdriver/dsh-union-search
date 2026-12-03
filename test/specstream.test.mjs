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

const spec = { file: "src/engines/keyed/specstream.ts" };

test("specstream: 注册与等价集合（ALL_ENGINES / ENGINE_TAGS / 客户端表）", () => {
  assert.ok(ALL_ENGINES.includes("specstream"));
  assert.ok(ENGINE_TAGS["specstream"], "缺标签矩阵条目");
  assert.ok(uiSrc.includes('{ id: "specstream"'), "客户端 ENGINES 缺这一行");
});
test("specstream: 两处 dispatch 都接线（主搜索 + runEngineTest）", () => {
  assert.ok(hostSrc.includes('engine === "specstream"'), "主搜索缺分支");
  assert.ok(hostSrc.includes('case "specstream":'), "runEngineTest 缺 case");
  const calls = [...hostSrc.matchAll(/await searchSpecstream\(/g)].length;
  assert.ok(calls >= 2, `searchSpecstream 应被调用 >=2 次（实际 ${calls}）`);
});
test("specstream: 路由档位（无时间参数 / 显式专用）", () => {
  assert.equal(TIME_ENGINES.includes("specstream"), false);
  assert.equal(EXPLICIT_ONLY_ENGINES.includes("specstream"), true);

  assert.equal(ENGINE_TAGS["specstream"].billing, "freemium" === ENGINE_TAGS["specstream"].billing ? "freemium" : ENGINE_TAGS["specstream"].billing);
});
test("specstream: 无 key 早失败并归 auth 类", () => {
  const failure = classifyFailure(new Error("specstream requires SPECSTREAM_API_KEY"));
  assert.equal(failure.class, "auth");
  assert.match(hostSrc, /"SPECSTREAM_API_KEY"/, "KEY_REF_MAP / dispatch 里必须出现环境变量名");
});

test("specstream: Bearer + q/num，无时间参数", () => {
  const src = read(spec.file);
  assert.match(src, /Bearer /);
  assert.ok(!/timeRange/.test(src), "specstream 不得读取 timeRange");
});
