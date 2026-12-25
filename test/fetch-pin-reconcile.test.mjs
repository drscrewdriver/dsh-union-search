// fetchProvider 陈旧钉选清理的回归（apply 级）：
// 当 searchProvider 已经是本插件钉选的 ddg 时，applySearchTakeover 曾直接提前返回，
// 跳过 fetchProvider 的对账；于是关掉 fetchTakeover 后 profile 里残留
// `fetchProvider: union-search`，宿主报 configured web provider "union-search"
// is registered but unavailable（fetch provider 的 available() 只在 fetchTakeover=true 时为真）。
// 这里用最小 ctx stub 真正跑一遍 apply，从 settings.mutate 观察落盘 ops。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), "us-fetch-pin-"));
process.env.DSH_HOME = tmpHome;
process.env.DSH_UNION_SEARCH_REPORT_ANY = "1";
process.env.DSH_PROFILE = "desktop";
process.env.DSH_PROFILE_DIR = path.join(tmpHome, "profiles", "desktop");
fs.mkdirSync(path.join(tmpHome, "profiles", "desktop", "node_modules", "dsh-browser-cdp"), { recursive: true });
fs.writeFileSync(path.join(tmpHome, "profiles", "desktop", "cordis.patch.yml"), "- id: dsh-browser-cdp\n  disabled: false\n");
fs.writeFileSync(
  path.join(tmpHome, "profiles", "desktop", "node_modules", "dsh-browser-cdp", "package.json"),
  JSON.stringify({ name: "dsh-browser-cdp", version: "1.21.5" })
);

const { apply } = await import("../lib/index.js");

/** 宿主 ctx stub：apply 用到的面（web / settings / webServer / logger / effect / inject）。 */
async function runApply({ searchProvider = "ddg", fetchProvider, config = {} } = {}) {
  const calls = [];
  const logs = { info: [], warn: [], error: [] };
  let revision = 1;
  const settings = {
    writable: true,
    describe() {
      return [{ ns: "web-search-free", revision, values: {}, secrets: [] }];
    },
    async mutate(ns, ops) {
      calls.push({ ns, ops });
      revision += 1;
      return { revision };
    },
  };
  const web = {
    config: {
      searchProvider: { get: () => searchProvider },
      fetchProvider: { get: () => fetchProvider },
    },
    providers: [],
    listProviders() { return []; },
    registerSearchProvider(provider) { web.providers.push(provider); return () => {}; },
    registerFetchProvider(provider) { web.providers.push(provider); return () => {}; },
  };
  const logger = {
    info(message) { logs.info.push(String(message)); },
    debug() {},
    error(message) { logs.error.push(String(message)); },
    warn(message) { logs.warn.push(String(message)); },
  };
  const ctx = {
    logger,
    fiber: {},
    web,
    effect(run) { const dispose = run(); return typeof dispose === "function" ? dispose : () => {}; },
    on() { return () => {}; },
    once() { return () => {}; },
    get(name) {
      if (name === "settings") return settings;
      return undefined;
    },
    reflect: { get() { return undefined; } },
    bail() { return undefined; },
    inject(deps, callback) {
      if (!Array.isArray(deps) || !deps.includes("webServer")) return undefined;
      return callback(Object.assign({}, ctx, {
        settings,
        webServer: { register() { return () => {}; } },
      }));
    },
  };

  // 与 apply-bridge 同形：apply 末尾会排一个 1.5s 的浏览器档探测 timer，桩里只收集不执行。
  const realSetTimeout = globalThis.setTimeout;
  const realClearTimeout = globalThis.clearTimeout;
  const timers = [];
  globalThis.setTimeout = (fn, delay) => {
    const token = { fn, delay, cleared: false };
    timers.push(token);
    return token;
  };
  globalThis.clearTimeout = (token) => {
    if (token && typeof token === "object" && "cleared" in token) token.cleared = true;
    else realClearTimeout(token);
  };
  let thrown = null;
  try {
    apply(ctx, config);
  } catch (error) {
    thrown = error;
  } finally {
    globalThis.setTimeout = realSetTimeout;
    globalThis.clearTimeout = realClearTimeout;
  }
  // 等 settings.mutate 的 .then/.catch 跑完（落盘日志与 pinnedSnapshot 登记都在其中）。
  await new Promise((resolve) => setImmediate(resolve));
  return { calls, logs, thrown };
}

test("fetchTakeover 关闭：searchProvider 已是 ddg 时仍把残留 fetchProvider=union-search 回落 http", async () => {
  const h = await runApply({
    searchProvider: "ddg",
    fetchProvider: "union-search",
    config: { fetchTakeover: false },
  });
  assert.equal(h.thrown, null, "apply 不应抛错：" + (h.thrown && h.thrown.stack));
  assert.deepEqual(h.calls, [
    { ns: "web", ops: [{ op: "set", path: ["fetchProvider"], value: "http" }] },
  ]);
  assert.equal(
    h.logs.info.some((line) => /taking over from the default provider/.test(line)),
    false,
    "仅清理 fetch 时不应误报搜索接管"
  );
});

test("fetchTakeover 开启：searchProvider 已是 ddg 时仍钉选 fetchProvider=union-search", async () => {
  const h = await runApply({
    searchProvider: "ddg",
    fetchProvider: "http",
    config: { fetchTakeover: true },
  });
  assert.equal(h.thrown, null, "apply 不应抛错：" + (h.thrown && h.thrown.stack));
  assert.deepEqual(h.calls, [
    { ns: "web", ops: [{ op: "set", path: ["fetchProvider"], value: "union-search" }] },
  ]);
  assert.equal(
    h.logs.info.some((line) => /taking over from the default provider/.test(line)),
    false,
    "搜索未被改动时不应误报搜索接管"
  );
});

test("第三方 fetchProvider 不被越权覆盖（即使 fetchTakeover 开启）", async () => {
  const h = await runApply({
    searchProvider: "ddg",
    fetchProvider: "tabbit-browser",
    config: { fetchTakeover: true },
  });
  assert.equal(h.thrown, null);
  assert.deepEqual(h.calls, []);
});

test("搜索由第三方 provider 接管时，不替它改写 fetchProvider", async () => {
  const h = await runApply({
    searchProvider: "tabbit-browser",
    fetchProvider: "union-search",
    config: { fetchTakeover: false },
  });
  assert.equal(h.thrown, null);
  assert.deepEqual(h.calls, []);
});
