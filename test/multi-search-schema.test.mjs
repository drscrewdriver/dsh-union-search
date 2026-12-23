// Regression: multi_search output schema must declare the optional numeric score/authority
// fields emitted by deepseek-tools (strict additionalProperties: false remains).
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { validateJsonSchemaValue } from "@deepseek-ai/dsh-tools";

const here = path.dirname(fileURLToPath(import.meta.url));
const mod = await import("file://" + path.join(here, "..", "lib", "index.js").replace(/\\/g, "/"));

function permissive() {
  const fn = function () { return permissive(); };
  return new Proxy(fn, {
    get(t, p) {
      if (typeof p === "symbol") return Reflect.get(t, p);
      if (p === "then" || p === "catch" || p === "finally") return undefined;
      if (p === "toString" || p === "valueOf") return () => "";
      return permissive();
    },
    set: () => true,
    has: () => true,
    apply: () => permissive(),
  });
}

const tools = [];
const sctx = {
  effect: (fn) => { try { fn(); } catch {} return () => {}; },
  tools: { register: (t) => { tools.push(t); return () => {}; } },
  systemPrompt: { section: () => () => {}, getSectionOrder: () => 100 },
  logger: { info() {}, warn() {}, error() {}, debug() {} },
};
const ctx = new Proxy(sctx, {
  get(obj, prop) {
    if (prop === "inject") {
      return (deps, fn) => {
        const need = Array.isArray(deps) ? deps : [deps];
        if (need.every((d) => ["tools", "systemPrompt"].includes(d))) { try { fn(sctx); } catch {} }
        return () => {};
      };
    }
    if (prop in obj) return obj[prop];
    return permissive();
  },
});
try { await mod.apply(ctx, {}); } catch (e) { console.log(`apply threw: ${e.message}`); }

const multi = tools.find((t) => t.name === "multi_search");
const schema = multi?.output?.schema;
const makeValue = (sources) => ({
  provider: "multi_search",
  content: "Note: enginesUsed: [deepseek-tools]",
  sources,
});

test("multi_search 输出 schema 在 strict 校验下接受 deepseek-tools 的 score/authority", () => {
  assert.ok(multi, "multi_search 未注册");
  assert.deepEqual(validateJsonSchemaValue(schema, makeValue([
    { url: "https://a.example/", title: "A", snippet: "s", publishedAt: "2026-12-22", seenIn: ["deepseek-tools"], score: 2.5, authority: 4 },
    { url: "https://b.example/", seenIn: ["deepseek-tools"], score: 0, authority: -1 },
    { url: "https://c.example/", seenIn: ["bing"] },
  ])), []);
});

test("score/authority 可选且必须是 number；未知字段仍被拒绝", () => {
  assert.ok(schema, "multi_search 缺少 output.schema");
  assert.deepEqual(validateJsonSchemaValue(schema, makeValue([{ url: "https://x.example/", seenIn: ["bing"] }])), []);
  const rejected = [
    ["score string", { url: "https://x.example/", seenIn: ["bing"], score: "2.5" }],
    ["authority string", { url: "https://x.example/", seenIn: ["bing"], authority: "4" }],
    ["authority null", { url: "https://x.example/", seenIn: ["bing"], authority: null }],
    ["undeclared rerank_score", { url: "https://x.example/", seenIn: ["bing"], rerank_score: 2.5 }],
  ];
  for (const [label, src] of rejected) {
    const errors = validateJsonSchemaValue(schema, makeValue([src]));
    assert.ok(errors.length > 0, `${label} 应被 strict schema 拒绝`);
  }
});
