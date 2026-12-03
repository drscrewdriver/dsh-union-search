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

const spec = { file: "src/engines/free/agy.ts" };

test("agy: 注册与等价集合（ALL_ENGINES / ENGINE_TAGS / 客户端表）", () => {
  assert.ok(ALL_ENGINES.includes("agy"));
  assert.ok(ENGINE_TAGS["agy"], "缺标签矩阵条目");
  assert.ok(uiSrc.includes('{ id: "agy"'), "客户端 ENGINES 缺这一行");
});
test("agy: 两处 dispatch 都接线（主搜索 + runEngineTest）", () => {
  assert.ok(hostSrc.includes('engine === "agy"'), "主搜索缺分支");
  assert.ok(hostSrc.includes('case "agy":'), "runEngineTest 缺 case");
  const calls = [...hostSrc.matchAll(/await searchAgy\(/g)].length;
  assert.ok(calls >= 2, `searchAgy 应被调用 >=2 次（实际 ${calls}）`);
});
test("agy: 路由档位（无时间参数 / 显式专用）", () => {
  assert.equal(TIME_ENGINES.includes("agy"), false);
  assert.equal(EXPLICIT_ONLY_ENGINES.includes("agy"), true);


});

test("agy: execFile（非 exec）+ 可用性门控 + 150s 超时 + 三态信封", () => {
  const src = read(spec.file);
  assert.match(src, /execFile/);
  assert.ok(!/[^a-zA-Z]exec\(/.test(src), "不得用 exec（shell 注入面）");
  assert.match(src, /commandOnPath/);
  assert.match(src, /150_000/);
  assert.match(src, /structuredOutput/);
  assert.match(src, /AGY_BIN must be a bare command name/);
});
test("agy: 无 CLI 时 dispatch 跳过（不失败、不进冷却）", () => {
  assert.match(hostSrc, /commandOnPath\(cfg\.agyBin \|\| "agy"\)/);
});
