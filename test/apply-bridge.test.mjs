// G1（0.24.2 · task_1.2）apply 与设置桥的可达性门禁。
// 判据升级（findings §二·补）：timer 报错不是旁支噪声 —— apply 抛错会让 Cordis 撤销
// 插件上下文，连带撤销 apply 期注册的 `ctx.inject(["webServer","settings"])` 桥路由，
// 于是设置卡「桥接未暴露」、star 行不渲染、dep 探测拿到 not found。
// 所以本文件钉三件事：
//   ① 桩 ctx 上**根本没有** ctx.setTimeout（与真机同形，绝不补假能力）；
//   ② apply(ctx, config) 不抛，且 webServer.register 收到全部桥路由；
//   ③ mutate 的冲突判定按 error.name / error.code 两分支工作（不再静态 import
//      @deepseek-ai/dsh-settings——那是加载期硬依赖）。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), "us-bridge-"));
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

const NS = "web-search-free";
// 桥路由条数：与 src/index.ts makeBridgeRoutes 的 return 数组逐条对齐（漂移即红）。
const ROUTE_COUNT = 19;

function runApply({ mutate } = {}) {
  const routes = [];
  const warns = [];
  const effects = [];
  const timers = [];
  // describe 回的 revision 必须随 mutate 前进（真机 settings 服务就是这样），
  // 否则 mutate 路由的断言会读到 mutate 之前的旧 revision。
  let revision = 7;
  const settings = {
    writable: true,
    describe() {
      return [{ ns: NS, revision, values: {}, secrets: [] }];
    },
    async mutate(ns, ops, expectedRevision) {
      const explicit = typeof mutate === "function" ? await mutate(ns, ops, expectedRevision) : undefined;
      revision += 1;
      return explicit ?? { revision };
    },
  };
  const web = {
    config: {},
    providers: [],
    listProviders() { return []; },
    registerSearchProvider(provider) { web.providers.push(provider); return () => {}; },
    registerFetchProvider(provider) { web.providers.push(provider); return () => {}; },
  };
  const logger = { info() {}, debug() {}, error() {}, warn(m) { warns.push(String(m)); } };
  const ctx = {
    logger,
    fiber: {},
    web,
    // 真机根 ctx 没有 setTimeout（inject: ['timer'] 才有）。这里必须保持缺失，
    // 任何「补一个假 ctx.setTimeout」的桩都会把真机故障重新抹平（findings L2）。
    effect(run) { const dispose = run(); effects.push(dispose); return typeof dispose === "function" ? dispose : () => {}; },
    on() { return () => {}; },
    once() { return () => {}; },
    get() { return undefined; },
    reflect: { get() { return undefined; } },
    bail() { return undefined; },
    inject(deps, callback) {
      if (!Array.isArray(deps) || !deps.includes("webServer")) return undefined;
      return callback(Object.assign({}, ctx, {
        settings,
        webServer: { register(route) { routes.push(route); return () => {}; } },
      }));
    },
  };

  const realSetTimeout = globalThis.setTimeout;
  const realClearTimeout = globalThis.clearTimeout;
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
    apply(ctx, { browserTierEnabled: false });
  } catch (error) {
    thrown = error;
  } finally {
    globalThis.setTimeout = realSetTimeout;
    globalThis.clearTimeout = realClearTimeout;
  }
  return { ctx, routes, warns, effects, timers, settings, thrown };
}

/** 造一个过闸的合成请求：回环地址 + 同源 Host（admission 探测在本桩里恒为 none → 强制回环）。 */
function makeRequest(method, body) {
  const chunks = body === undefined ? [] : [Buffer.from(JSON.stringify(body))];
  return {
    method,
    url: "/api/dsh-union-search-settings/mutate",
    socket: { remoteAddress: "127.0.0.1", destroyed: false },
    headers: { host: "127.0.0.1:4481", "content-type": "application/json" },
    async *[Symbol.asyncIterator]() {
      for (const chunk of chunks) yield chunk;
    },
  };
}

function makeResponse() {
  const captured = { status: 0, body: undefined, headers: {} };
  return {
    captured,
    writeHead(status, headers) { captured.status = status; Object.assign(captured.headers, headers ?? {}); },
    setHeader(name, value) { captured.headers[name] = value; },
    end(payload) {
      try { captured.body = JSON.parse(String(payload)); } catch { captured.body = String(payload); }
    },
  };
}

function callRoute(route, req) {
  const res = makeResponse();
  return Promise.resolve(route.handler(req, res)).then(() => res.captured);
}

const mutateRoute = (routes) => routes.find((route) => route.path.endsWith("/mutate"));

test("桩 ctx 与真机同形：没有 ctx.setTimeout / setInterval / setImmediate", () => {
  const h = runApply();
  for (const name of ["setTimeout", "setInterval", "setImmediate"]) {
    assert.equal(name in h.ctx, false, `桩 ctx 不该有 ${name}——补假能力正是 rc.2~rc.4 的假绿来源`);
  }
});

test("apply() 不抛错，webServer.register 收到全部桥路由（桥可达）", () => {
  const h = runApply();
  assert.equal(h.thrown, null, "apply 抛错会让 Cordis 撤销插件上下文，桥路由随之消失：" + (h.thrown && h.thrown.stack));
  assert.equal(h.routes.length, ROUTE_COUNT, `桥路由条数漂移：期望 ${ROUTE_COUNT}，实际 ${h.routes.length}`);
  for (const route of h.routes) {
    assert.equal(typeof route.path, "string");
    assert.equal(typeof route.handler, "function");
    assert.ok(route.path.startsWith("/api/dsh-union-search-settings/"), "桥路由前缀不对：" + route.path);
  }
  const paths = h.routes.map((route) => route.path.split("/").pop()).sort();
  for (const required of ["describe", "mutate", "check-update", "browser-dep", "raw-search", "test-engines", "browser-search"]) {
    assert.ok(paths.includes(required), `缺少关键桥路由 ${required}：${paths.join(", ")}`);
  }
  assert.deepEqual(
    h.warns.filter((w) => /cannot get property "timer" without inject|browser-dep watch failed/.test(w)),
    [],
    "apply 期出现 timer / watch 失败告警：" + h.warns.join(" | ")
  );
});

test("describe 路由可达且回 revision（client 侧的乐观锁依赖它）", async () => {
  const h = runApply();
  const route = h.routes.find((r) => r.path.endsWith("/describe"));
  const captured = await callRoute(route, makeRequest("POST"));
  assert.equal(captured.status, 200);
  assert.equal(captured.body.ok, true);
  assert.equal(captured.body.value.namespaces[0].ns, NS);
  assert.equal(typeof captured.body.value.namespaces[0].revision, "number");
});

test("mutate：expectedRevision 原样透传给宿主 settings 服务", async () => {
  let seen;
  const h = runApply({
    mutate: async (ns, ops, expectedRevision) => { seen = { ns, ops, expectedRevision }; return { revision: 9 }; },
  });
  const captured = await callRoute(mutateRoute(h.routes), makeRequest("POST", { ns: NS, ops: [{ op: "set", path: ["safeSearch"], value: "strict" }], expectedRevision: 7 }));
  assert.equal(captured.status, 200);
  assert.equal(captured.body.ok, true);
  assert.equal(captured.body.value.revision, 8);
  assert.equal(seen.expectedRevision, 7, "expectedRevision 未透传，乐观锁在 client 侧失效");
  assert.equal(seen.ns, NS);
});

test("mutate：冲突判定按 error.name 分支（不依赖 @deepseek-ai/dsh-settings 的 instanceof）", async () => {
  const h = runApply({
    mutate: async () => {
      const error = new Error("settings revision mismatch: expected 7, actual 8");
      error.name = "SettingsConflictError";
      throw error;
    },
  });
  const captured = await callRoute(mutateRoute(h.routes), makeRequest("POST", { ns: NS, ops: [{ op: "set", path: ["safeSearch"], value: "off" }], expectedRevision: 7 }));
  assert.equal(captured.body.ok, false);
  assert.equal(captured.body.code, "settings-conflict", "按 error.name 判定失败：" + JSON.stringify(captured.body));
});

test("mutate：冲突判定按 error.code 分支（宿主另一代的打标方式）", async () => {
  const h = runApply({
    mutate: async () => {
      const error = new Error("stale revision");
      error.code = "settings-conflict";
      throw error;
    },
  });
  const captured = await callRoute(mutateRoute(h.routes), makeRequest("POST", { ns: NS, ops: [{ op: "set", path: ["safeSearch"], value: "off" }] }));
  assert.equal(captured.body.ok, false);
  assert.equal(captured.body.code, "settings-conflict", "按 error.code 判定失败：" + JSON.stringify(captured.body));
});

test("mutate：普通错误仍是 internal（不得把一切错误都吞成冲突）", async () => {
  const h = runApply({ mutate: async () => { throw new Error("boom"); } });
  const captured = await callRoute(mutateRoute(h.routes), makeRequest("POST", { ns: NS, ops: [{ op: "set", path: ["safeSearch"], value: "off" }] }));
  assert.equal(captured.body.ok, false);
  assert.equal(captured.body.code, "internal");
  assert.match(captured.body.message, /boom/);
});

test("mutate：未暴露的 ns 与非对象请求分别被拒（settings-not-exposed / settings-rejected）", async () => {
  const h = runApply();
  const route = mutateRoute(h.routes);
  const notExposed = await callRoute(route, makeRequest("POST", { ns: "someone-else", ops: [] }));
  assert.equal(notExposed.body.code, "settings-not-exposed");
  const malformed = await callRoute(route, makeRequest("POST", { ns: NS, ops: "nope" }));
  assert.equal(malformed.body.code, "settings-rejected");
});
