// Bocha 响应信封回归（issue #1）：成功码 200 不能被判成失败，错误文本要取 `msg`。
//
// 两处 bug 都在 src/engines/keyed/domestic.ts 的 searchBocha：
//   1. `data.code !== 0` —— 博查成功返回 `{"code":200,...}`，于是每一次成功响应都抛
//      "Bocha API error 200"，引擎恒不可用（且点名时不许回退，调用方只能看到这条错）；
//   2. `data.message` —— API 的错误字段叫 `msg`，取错让错误后半截变成空串，
//      报告人看到的正是 `Bocha API error 200: `。
//
// ⚠️ 断言必须走真实搜索路径（挂载插件 → advanced_search.execute → provider.search →
// searchBocha），而不是正则搜源码：源码里出现 `code !== 200` 也可能只是注释。
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";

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

// 挂载一次插件，返回 advanced_search 工具。config 里带 bochaApiKey，
// 让 resolveBochaKey 走到「config 里有 key」这一级（不需要真的凭据中心）。
async function mountWith(config = {}) {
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
          if (need.every((d) => ["tools"].includes(d))) { try { fn(sctx); } catch {} }
          return () => {};
        };
      }
      // credentials 显式缺席：否则 permissive 代理会让 resolveApiKey 返回代理对象
      if (prop === "get") return (name) => (name === "credentials" ? null : permissive());
      if (prop in obj) return obj[prop];
      return permissive();
    },
  });
  try { await mod.apply(ctx, config); } catch { /* 缺服务面的告警不影响工具注册 */ }
  await new Promise((r) => setTimeout(r, 20));
  return tools.find((t) => t.name === "advanced_search");
}

/** 用给定信封替换全局 fetch，返回还原函数。 */
function stubFetch(envelope, status = 200) {
  const original = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), init });
    return {
      ok: status >= 200 && status < 300,
      status,
      json: async () => envelope,
      text: async () => JSON.stringify(envelope),
    };
  };
  return { restore: () => { globalThis.fetch = original; }, calls };
}

// 博查 /v1/web-search 的真实成功形状（2026-12 实测，见 issue #1 的 curl 输出）
const OK_ENVELOPE = {
  code: 200,
  log_id: "abc",
  msg: null,
  data: {
    webPages: {
      value: [
        { name: "Example 结果", url: "https://example.com/a", snippet: "摘要 A", siteName: "example.com" },
        { name: "第二结果", url: "https://example.com/b", summary: "摘要 B", siteName: "example.com" },
      ],
    },
  },
};

test("bocha: code=200 的成功信封按结果返回，而不是被判成失败", async () => {
  const tool = await mountWith({ bochaApiKey: "test-key" });
  assert.ok(tool, "advanced_search 未注册");
  const stub = stubFetch(OK_ENVELOPE);
  try {
    const out = await tool.execute({ query: "test", engine: "bocha" });
    assert.equal(out.provider, "bocha", "provider 应为 bocha");
    assert.equal(out.sources.length, 2, `应解析出 2 条结果，实际 ${JSON.stringify(out.sources)}`);
    assert.equal(out.sources[0].url, "https://example.com/a");
    assert.equal(out.sources[0].title, "Example 结果");
    assert.equal(out.sources[1].snippet, "摘要 B", "summary 字段要能当 snippet 用");
    assert.equal(stub.calls.length, 1, "只应发一次请求");
  } finally {
    stub.restore();
  }
});

test("bocha: code=0（少数上游用 0 表示成功）同样按成功处理", async () => {
  const tool = await mountWith({ bochaApiKey: "test-key" });
  const stub = stubFetch({ ...OK_ENVELOPE, code: 0 });
  try {
    const out = await tool.execute({ query: "test", engine: "bocha" });
    assert.equal(out.sources.length, 2, "code=0 也必须是成功路径");
  } finally {
    stub.restore();
  }
});

test("bocha: 真错误码带上 msg 文本，不再是空尾巴", async () => {
  const tool = await mountWith({ bochaApiKey: "test-key" });
  const stub = stubFetch({ code: 403, msg: "invalid api key", data: null });
  try {
    await assert.rejects(
      () => tool.execute({ query: "test", engine: "bocha" }),
      (err) => {
        assert.match(String(err.message), /Bocha API error 403/, `错误码要如实带上：${err.message}`);
        assert.match(String(err.message), /invalid api key/, `msg 文本要透出：${err.message}`);
        return true;
      },
    );
  } finally {
    stub.restore();
  }
});
