// G1（0.24.2 · task_1.1）注入型定时器门禁。
// 为什么要有它：`ctx.setTimeout` 是 Cordis 的**注入型**能力（inject: ['timer']），
// 本插件 apply 的 inject 只有 ['web']。真机上 `ctx.setTimeout(...)` 直接抛
//   `cannot get property "timer" without inject`
// → apply 抛错 → Cordis 撤销该插件上下文 → apply 期注册的桥路由一并消失
// → 设置卡「桥接未暴露」、star 行不渲染、dep 探测拿到纯文本 not found（findings §二·补）。
// 这条门禁把「别再写回去」变成一次可复现的红/绿：源码与产物都必须零命中。
//
// 破坏自证（本文件第一组用例）：扫描器必须能抓到活代码里的 `ctx.setTimeout`；
// 手工往 src/index.ts 加回一行 → 本文件必须红；删掉 → 必须绿。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.join(here, "..");

const TIMER_RE = /\bctx\s*\.\s*(setTimeout|setInterval|setImmediate)\b/g;

/**
 * 去掉注释与字符串内容（保留换行与引号位置），避免：
 *   - 注释里提到 `ctx.setTimeout` 造成假红；
 *   - 文案/URL/模板串里出现同样的字面量造成假红；
 *   - 行号漂移（注释换行也要占位）。
 */
function stripCommentsAndStrings(source) {
  let out = "";
  let i = 0;
  const n = source.length;
  let state = "code";
  while (i < n) {
    const ch = source[i];
    const next = source[i + 1];
    if (state === "code") {
      if (ch === "/" && next === "/") { state = "line"; i += 2; continue; }
      if (ch === "/" && next === "*") { state = "block"; i += 2; continue; }
      if (ch === "'" || ch === '"' || ch === "\u0060") { state = ch; out += ch; i += 1; continue; }
      out += ch; i += 1; continue;
    }
    if (state === "line") {
      if (ch === "\n") { state = "code"; out += "\n"; }
      i += 1; continue;
    }
    if (state === "block") {
      if (ch === "*" && next === "/") { state = "code"; i += 2; continue; }
      out += ch === "\n" ? "\n" : " ";
      i += 1; continue;
    }
    // 字符串 / 模板串：内容清成空格，保留换行
    if (ch === "\\") { out += "  "; i += 2; continue; }
    if (ch === state) { state = "code"; out += ch; i += 1; continue; }
    out += ch === "\n" ? "\n" : " ";
    i += 1;
  }
  return out;
}

/** 返回命中 [{ file, line, text }]；line 是 1 起的源码行号。 */
function scanSource(source, file = "<inline>") {
  const cleaned = stripCommentsAndStrings(source);
  const hits = [];
  for (const match of cleaned.matchAll(TIMER_RE)) {
    const index = match.index ?? 0;
    const line = cleaned.slice(0, index).split("\n").length;
    hits.push({ file, line, text: String(match[1]) });
  }
  return hits;
}

function listFiles(root, predicate) {
  const out = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (predicate(full)) out.push(full);
    }
  };
  walk(root);
  return out;
}

test("破坏自证：扫描器必须抓到活代码里的 ctx.setTimeout/setInterval/setImmediate", () => {
  assert.deepEqual(scanSource("await ctx.setTimeout(() => {}, 10);").map((h) => h.text), ["setTimeout"]);
  assert.deepEqual(scanSource("ctx.setInterval(fn, 1);").map((h) => h.text), ["setInterval"]);
  assert.deepEqual(scanSource("ctx . setImmediate(fn);").map((h) => h.text), ["setImmediate"]);
  // 注释与字符串里的字面量不算：它们不会在运行时读取注入能力
  assert.deepEqual(scanSource("// ctx.setTimeout(() => {}, 1)\n/* ctx.setInterval(fn) */"), []);
  assert.deepEqual(scanSource('const s = "ctx.setTimeout"; const t = \u0060ctx.setInterval\u0060;'), []);
  // 行号必须与源码一致（便于直接跳过去改）
  const two = scanSource("const a = 1;\nctx.setTimeout(fn, 0);\n");
  assert.equal(two.length, 1);
  assert.equal(two[0].line, 2);
});

test("src/**/*.ts 零注入型定时器调用（ctx.setTimeout / setInterval / setImmediate）", () => {
  const files = listFiles(path.join(repoRoot, "src"), (f) => f.endsWith(".ts"));
  assert.ok(files.length > 20, "src 文件数异常，扫描目标可能选错目录");
  const hits = files.flatMap((file) => scanSource(fs.readFileSync(file, "utf8"), path.relative(repoRoot, file)));
  assert.deepEqual(
    hits.map((h) => `${h.file}:${h.line} ${h.text}`),
    [],
    "源码里出现了 Cordis 注入型定时器（真机 apply 会抛 cannot get property \"timer\" without inject）。" +
      "改用全局 setTimeout + 句柄集合 + dispose 清理（见 src/index.ts 的 scheduleGateAttempt）。"
  );
});

test("产物 lib/index.js、lib/client.js 零注入型定时器调用", () => {
  const targets = ["lib/index.js", "lib/client.js"]
    .map((rel) => path.join(repoRoot, rel))
    .filter((file) => fs.existsSync(file));
  assert.ok(targets.includes(path.join(repoRoot, "lib", "index.js")), "lib/index.js 不存在（先 pnpm run build）");
  const hits = targets.flatMap((file) => scanSource(fs.readFileSync(file, "utf8"), path.relative(repoRoot, file)));
  assert.deepEqual(
    hits.map((h) => `${h.file}:${h.line} ${h.text}`),
    [],
    "构建产物里出现了注入型定时器：源码门禁被绕过或产物陈旧，先 pnpm run build 再复核"
  );
});
