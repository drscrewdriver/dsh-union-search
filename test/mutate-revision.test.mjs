// G2（0.24.3 · task_2.2 的宿主半）mutate 的乐观锁语义门禁。
// 判据：带**过期** revision 的写必须被宿主拒成 settings-conflict；带**当前** revision
// 的写必须成功并把新 revision 回给调用方（client 侧据此前进）。这条链一断，即改即存
// 要么覆盖别人的字段，要么永远卡在第一次冲突里。
//
// 与 apply-bridge.test.mjs 的分工：那边钉「桥可达 + 冲突判定分支」，这边钉「语义正确性」
// （用一份带 revision 计数的假 settings 服务，模拟真机 mutate 的前置校验）。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), "us-rev-"));
process.env.DSH_HOME = tmpHome;
process.env.DSH_UNION_SEARCH_REPORT_ANY = "1";
process.env.DSH_PROFILE = "desktop";
process.env.DSH_PROFILE_DIR = path.join(tmpHome, "profiles", "desktop");

const { apply } = await import("../lib/index.js");

const NS = "web-search-free";

/** 最小真机形状：settings 服务带 revision 计数与乐观锁前置校验。 */
function runApply() {
  const routes = [];
  const store = { revision: 3, value: { provider: "ddg" } };
  const settings = {
    writable: true,
    describe() {
      return [{ ns: NS, revision: store.revision, schema: {}, value: { ...store.value }, secrets: [] }];
    },
    async mutate(ns, ops, expectedRevision) {
      if (typeof expectedRevision === "number" && expectedRevision !== store.revision) {
        const error = new Error(`settings revision mismatch: expected ${expectedRevision}, actual ${store.revision}`);
        error.code = "settings-conflict";
        throw error;
      }
      for (const op of ops) {
        if (op && op.op === "set" && Array.isArray(op.path)) store.value[op.path[0]] = op.value;
      }
      store.revision += 1;
      return { revision: store.revision };
    },
  };
  const ctx = {
    logger: { info() {}, debug() {}, error() {}, warn() {} },
    fiber: {},
    web: { config: {}, providers: [], listProviders: () => [], registerSearchProvider: () => () => {}, registerFetchProvider: () => () => {} },
    effect(run) { const dispose = run(); return typeof dispose === "function" ? dispose : () => {}; },
    on: () => () => {},
    once: () => () => {},
    get: () => undefined,
    reflect: { get: () => undefined },
    bail: () => undefined,
    inject(deps, callback) {
      if (!Array.isArray(deps) || !deps.includes("webServer")) return undefined;
      return callback(Object.assign({}, ctx, { settings, webServer: { register(route) { routes.push(route); return () => {}; } } }));
    },
  };
  apply(ctx, { browserTierEnabled: false });
  return { routes, store };
}

function makeRequest(body) {
  const chunks = body === undefined ? [] : [Buffer.from(JSON.stringify(body))];
  return {
    method: "POST",
    url: "/api/dsh-union-search-settings/mutate",
    socket: { remoteAddress: "127.0.0.1", destroyed: false },
    headers: { host: "127.0.0.1:4481", "content-type": "application/json" },
    async *[Symbol.asyncIterator]() {
      for (const chunk of chunks) yield chunk;
    },
  };
}

function callRoute(route, req) {
  const captured = { status: 0, body: undefined };
  const res = {
    writeHead(status, headers) { captured.status = status; },
    setHeader() {},
    end(payload) { try { captured.body = JSON.parse(String(payload)); } catch { captured.body = String(payload); } },
  };
  return Promise.resolve(route.handler(req, res)).then(() => captured);
}

const mutateRoute = (routes) => routes.find((route) => route.path.endsWith("/mutate"));

test("带当前 revision 的写：ok，且回新的 revision", async () => {
  const h = runApply();
  const captured = await callRoute(
    mutateRoute(h.routes),
    makeRequest({ ns: NS, ops: [{ op: "set", path: ["provider"], value: "bing" }], expectedRevision: 3 })
  );
  assert.equal(captured.status, 200);
  assert.equal(captured.body.ok, true, JSON.stringify(captured.body));
  assert.equal(captured.body.value.revision, 4, "成功后必须回新 revision");
  assert.equal(captured.body.value.value.provider, "bing");
  assert.equal(h.store.value.provider, "bing");
});

test("带过期 revision 的写：settings-conflict（不落盘、revision 不动）", async () => {
  const h = runApply();
  const before = h.store.revision;
  const captured = await callRoute(
    mutateRoute(h.routes),
    makeRequest({ ns: NS, ops: [{ op: "set", path: ["provider"], value: "bing" }], expectedRevision: 1 })
  );
  assert.equal(captured.body.ok, false);
  assert.equal(captured.body.code, "settings-conflict", JSON.stringify(captured.body));
  assert.equal(h.store.revision, before, "冲突的写不得推进 revision");
  assert.equal(h.store.value.provider, "ddg", "冲突的写不得落盘");
});

test("不带 revision 的写：保持 last-write-wins（老调用方零回归）", async () => {
  const h = runApply();
  const captured = await callRoute(
    mutateRoute(h.routes),
    makeRequest({ ns: NS, ops: [{ op: "set", path: ["lang"], value: "en" }] })
  );
  assert.equal(captured.body.ok, true);
  assert.equal(h.store.value.lang, "en");
});
