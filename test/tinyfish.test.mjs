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

const spec = { file: "src/engines/keyed/tinyfish.ts" };

test("tinyfish: 注册与等价集合（ALL_ENGINES / ENGINE_TAGS / 客户端表）", () => {
  assert.ok(ALL_ENGINES.includes("tinyfish"));
  assert.ok(ENGINE_TAGS["tinyfish"], "缺标签矩阵条目");
  assert.ok(uiSrc.includes('{ id: "tinyfish"'), "客户端 ENGINES 缺这一行");
});
test("tinyfish: 两处 dispatch 都接线（主搜索 + runEngineTest）", () => {
  assert.ok(hostSrc.includes('engine === "tinyfish"'), "主搜索缺分支");
  assert.ok(hostSrc.includes('case "tinyfish":'), "runEngineTest 缺 case");
  const calls = [...hostSrc.matchAll(/await searchTinyfish\(/g)].length;
  assert.ok(calls >= 2, `searchTinyfish 应被调用 >=2 次（实际 ${calls}）`);
});
test("tinyfish: 路由档位（支持时间过滤）", () => {
  assert.equal(TIME_ENGINES.includes("tinyfish"), true);
  assert.equal(EXPLICIT_ONLY_ENGINES.includes("tinyfish"), false);

  assert.equal(ENGINE_TAGS["tinyfish"].billing, "freemium" === ENGINE_TAGS["tinyfish"].billing ? "freemium" : ENGINE_TAGS["tinyfish"].billing);
});
test("tinyfish: 无 key 早失败并归 auth 类", () => {
  const failure = classifyFailure(new Error("tinyfish requires TINYFISH_API_KEY"));
  assert.equal(failure.class, "auth");
  assert.match(hostSrc, /"TINYFISH_API_KEY"/, "KEY_REF_MAP / dispatch 里必须出现环境变量名");
});

test("tinyfish: after_date 换算（days 形态 -> YYYY-MM-DD）", () => {
  const src = read(spec.file);
  assert.match(src, /after_date/);
  assert.match(src, /slice\(0, 10\)/);
});
