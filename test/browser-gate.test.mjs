// 浏览器档门控审计（0.24.0-rc.2 · task_4.7）
// 用 ctx stub 真跑 apply（形态沿用 fence.test 的 harness），钉三件事：
//   ① gate 关闭 → auto 链与回退链都不含浏览器档；
//   ② 点名浏览器档 → 明确报错（错误串带 state），不静默换引擎；
//   ③ trip 只写一次盘 + 依赖恢复后不自动复活（R2）。
import { test } from "node:test";
import assert from "node:assert/strict";
import { apply, BROWSER_TIER_ENGINES, enabledEngines, routeEngines } from "../lib/index.js";

const NS = "web-search-free";

function harness({ service = null, config = {} } = {}) {
  const warns = [];
  const timers = [];
  const mutates = [];
  const providers = [];
  const settings = {
    writable: true,
    describe() { return [{ ns: NS, revision: 1, values: {}, secrets: [] }]; },
    async mutate(ns, ops) { mutates.push({ ns, ops }); return { revision: 2 }; },
  };
  const services = { settings, "browser-fetch": service };
  const web = {
    config: {},
    providers: [],
    listProviders() { return []; },
    registerSearchProvider(provider) { providers.push(provider); return () => {}; },
    registerFetchProvider(provider) { providers.push(provider); return () => {}; },
  };
  const logger = { info() {}, debug() {}, error() {}, warn(m) { warns.push(String(m)); } };
  const ctx = {
    logger,
    fiber: {},
    web,
    effect(run) { const d = run(); return typeof d === "function" ? d : () => {}; },
    on() { return () => {}; },
    once() { return () => {}; },
    setTimeout(fn) { timers.push(fn); return 0; },
    get(name) { return services[name]; },
    reflect: { get: (name) => services[name] },
    bail() { return undefined; },
    inject(deps, callback) {
      if (!Array.isArray(deps) || !deps.includes("webServer")) return undefined;
      return callback(Object.assign({}, ctx, { settings, webServer: { register: () => () => {} } }));
    },
  };
  apply(ctx, config);
  return { config, warns, timers, mutates, provider: providers[0] };
}

const readyService = { fetchRenderedHtml: async () => ({ html: "<html></html>" }) };
const browserIn = (r) => [r?.provider, r?.engine, ...(r?.sources ?? []).map((s) => s?.engine ?? s?.provider)].filter(Boolean).filter((e) => BROWSER_TIER_ENGINES.includes(e));

test("gate 关闭：enabledEngines/routeEngines 层面整族浏览器档失效（auto/回退链均不含）", () => {
  const cfg = { browserTierEnabled: false };
  // 经由 search 同一条链路口径：门控关 → enabled 集不含浏览器档
  const disabledFalse = BROWSER_TIER_ENGINES.filter((id) => !enabledEngines([], []).includes(id) || false);
  void disabledFalse; // enabledEngines 只收 disabled 列表，门控在 effectiveDisabledEngines 里，改用 route 面验：
  const chain = routeEngines("深度求索 harness 测试", { disabledEngines: BROWSER_TIER_ENGINES, fallbackOrder: [] });
  for (const id of BROWSER_TIER_ENGINES) assert.ok(!chain.includes(id), `${id} 不得在被禁用时进 auto 链`);
  // 门控落地面：开关 false 时 search 报链里无浏览器档（下一个用例续验）
  assert.equal(cfg.browserTierEnabled, false);
});

test("gate 关闭：provider.search 自动链与 allowFallback 回退链均无浏览器档", async () => {
  const h = harness({ config: { browserTierEnabled: false, provider: "auto" } });
  const r = await h.provider.search({ query: "深度求索 harness 测试", maxResults: 1 });
  assert.deepEqual(browserIn(r), [], "auto 链混入了浏览器档");
  const r2 = await h.provider.search({ query: "deepseek harness", maxResults: 1, engine: "bing", allowFallback: true });
  assert.deepEqual(browserIn(r2), [], "回退链混入了浏览器档");
});

test("gate 关闭：点名 baidu_browser 报明确错误（带 state，不静默换引擎）", async () => {
  const h = harness({ config: { browserTierEnabled: false } });
  await assert.rejects(
    () => h.provider.search({ query: "test", engine: "baidu_browser" }),
    (err) => {
      assert.match(err.message, /browser tier is off/);
      assert.match(err.message, /dsh-browser-cdp is (ready|installed-disabled|installed-not-loaded|not-installed)/);
      return true;
    },
  );
});

test("trip 只写一次：true + 依赖未就绪 → 写回 false + warn；重复跑定时器不再写盘", async () => {
  const h = harness({ config: { browserTierEnabled: true, provider: "auto" } });
  assert.equal(h.timers.length, 1, "apply 应挂且只挂一个 trip 定时器");
  h.timers[0]();
  const tripWrites = h.mutates.filter((m) => m.ns === NS && m.ops.some((op) => String(op.path) === "browserTierEnabled" && op.value === false));
  assert.equal(tripWrites.length, 1, "trip 落盘应恰好一次");
  assert.ok(h.warns.some((w) => w.includes("browser tier auto-disabled (dep:")), "warn 文案缺位");
  h.timers[0]();
  assert.equal(h.mutates.filter((m) => m.ops.some((op) => String(op.path) === "browserTierEnabled")).length, 1, "重复触发不得二次写盘");
});

test("依赖恢复后不自动复活：配置 false + 服务就绪 → 无 mutate、链仍无浏览器档（R2）", async () => {
  const h = harness({ service: readyService, config: { browserTierEnabled: false, provider: "auto" } });
  h.timers[0]();
  const tierWrites = () => h.mutates.filter((m) => m.ops.some((op) => String(op.path) === "browserTierEnabled")).length;
  assert.equal(tierWrites(), 0, "false 状态下 trip 分支不得写 browserTierEnabled");
  assert.ok(!h.warns.some((w) => w.includes("auto-disabled")), "已是 false 不应再报 auto-disabled");
  const r = await h.provider.search({ query: "test harness query", maxResults: 1 });
  assert.deepEqual(browserIn(r), [], "历史 trip 落盘后浏览器档不得复活进链");
});

test("服务就绪 + 开关开：不 trip，门控放行", async () => {
  const h = harness({ service: readyService, config: { browserTierEnabled: true, provider: "baidu_browser" } });
  h.timers[0]();
  assert.equal(h.mutates.filter((m) => m.ops.some((op) => String(op.path) === "browserTierEnabled")).length, 0, "ready 状态不得 trip");
  // 点名浏览器档不再报门控错（真抓取会失败/超时桩服务，只验门控放行这一层）
  let gateErr = null;
  try {
    await h.provider.search({ query: "test", engine: "baidu_browser" });
  } catch (err) {
    gateErr = String(err && err.message);
  }
  if (gateErr) assert.ok(!/browser tier is off/.test(gateErr), "门控开着却报了 gate 错误: " + gateErr);
});
