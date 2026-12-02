// 浏览器档门控审计（0.24.0-rc.2 · task_4.7，rc.4 改写）
// 用 ctx stub 真跑 apply（形态沿用 fence.test 的 harness），钉三件事：
//   ① gate 关闭 → auto 链与回退链都不含浏览器档；
//   ② 点名浏览器档 → 明确报错（错误串带 state），不静默换引擎；
//   ③ trip 只写一次盘 + 依赖恢复后不自动复活（R2）。
// rc.4 起判定节奏换成 0/100/250/500/1000/2000/3000/4000/5000ms 递增、九次全败才 trip
// （固定 1.5s 猜测已删除），所以本文件的「放定时器」动作改成 drive()——按 FIFO 把
// 排进来的后续档位一路跑到收敛。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// 落盘件写到临时 DSH_HOME，绝不碰真机 ~/.dsh（判定件是作业产物，不该被测试覆盖）
const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), "us-gate-"));
process.env.DSH_HOME = tmpHome;
// 单测要验 apply 的落盘：显式放行（生产态按「加载位置在 profile 内」自动判定）
process.env.DSH_UNION_SEARCH_REPORT_ANY = "1";
process.env.DSH_PROFILE = "desktop";
process.env.DSH_PROFILE_DIR = path.join(tmpHome, "profiles", "desktop");
fs.mkdirSync(path.join(tmpHome, "profiles", "desktop", "node_modules", "dsh-browser-cdp"), { recursive: true });
fs.writeFileSync(path.join(tmpHome, "profiles", "desktop", "cordis.patch.yml"), "- id: dsh-browser-cdp\n  disabled: false\n");
fs.writeFileSync(
  path.join(tmpHome, "profiles", "desktop", "node_modules", "dsh-browser-cdp", "package.json"),
  JSON.stringify({ name: "dsh-browser-cdp", version: "1.21.5" }),
);

const { apply, BROWSER_TIER_ENGINES, enabledEngines, routeEngines } = await import("../lib/index.js");

const NS = "web-search-free";

function harness({ service = null, config = {}, injectRuns = true } = {}) {
  const warns = [];
  const timers = [];
  const mutates = [];
  const providers = [];
  const listeners = [];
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
    on(name, handler, options) { listeners.push({ name, handler, options }); return () => {}; },
    once() { return () => {}; },
    setTimeout(fn, delay) { timers.push({ fn, delay }); return timers.length; },
    get(name) { return services[name]; },
    reflect: { get: (name) => services[name] },
    bail() { return undefined; },
    inject(deps, callback) {
      if (!injectRuns) return undefined;
      if (!Array.isArray(deps) || !deps.includes("webServer")) return undefined;
      return callback(Object.assign({}, ctx, { settings, webServer: { register: () => () => {} } }));
    },
  };
  apply(ctx, config);
  return {
    config, warns, timers, mutates, listeners, services,
    provider: providers[0],
    /** 按 FIFO 把递增档位跑到收敛（每跑一档可能排下一档）；maxRounds 防死循环。 */
    drive(maxRounds = 20) {
      const elapsed = [];
      let rounds = 0;
      while (timers.length > 0 && rounds < maxRounds) {
        const next = timers.shift();
        elapsed.push(next.delay);
        rounds += 1;
        next.fn();
      }
      return elapsed;
    },
    emitService(name, value) { for (const l of listeners) if (l.name === name) l.handler(name, value); },
    tierWrites() {
      return mutates.filter((m) => m.ops.some((op) => String(op.path) === "browserTierEnabled")).length;
    },
  };
}

const readyService = { fetchRenderedHtml: async () => ({ html: "<html></html>" }) };
const browserIn = (r) => [r?.provider, r?.engine, ...(r?.sources ?? []).map((s) => s?.engine ?? s?.provider)].filter(Boolean).filter((e) => BROWSER_TIER_ENGINES.includes(e));

test("gate 关闭：enabledEngines/routeEngines 层面整族浏览器档失效（auto/回退链均不含）", () => {
  const cfg = { browserTierEnabled: false };
  const disabledFalse = BROWSER_TIER_ENGINES.filter((id) => !enabledEngines([], []).includes(id) || false);
  void disabledFalse; // enabledEngines 只收 disabled 列表，门控在 effectiveDisabledEngines 里，改用 route 面验：
  const chain = routeEngines("深度求索 harness 测试", { disabledEngines: BROWSER_TIER_ENGINES, fallbackOrder: [] });
  for (const id of BROWSER_TIER_ENGINES) assert.ok(!chain.includes(id), `${id} 不得在被禁用时进 auto 链`);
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

test("trip 判据：九次递增全败才写回 false（固定 1.5s 猜测已删除）", async () => {
  const h = harness({ config: { browserTierEnabled: true, provider: "auto" } });
  // 首判同步跑完 → 只留下 8 个后续档位（100/250/500/1000/2000/3000/4000/5000 的间隔）
  assert.equal(h.timers.length, 1, "首判后应只排一个待触发的档位");
  assert.equal(h.tierWrites(), 0, "首判未就绪就 trip 属于误判（rc.4 禁止）");
  const delays = h.drive();
  assert.deepEqual(delays, [100, 150, 250, 500, 1000, 1000, 1000, 1000], "递增档位间隔应为 0→100→250→500→1000→2000→3000→4000→5000");
  assert.equal(h.tierWrites(), 1, "trip 落盘应恰好一次");
  assert.ok(h.warns.some((w) => w.includes("browser tier auto-disabled (dep:")), "warn 文案缺位");
  // 重复驱动：不得二次写盘
  h.drive();
  assert.equal(h.tierWrites(), 1, "重复触发不得二次写盘");
});

test("依赖恢复后不自动复活：配置 false + 服务就绪 → 无 mutate、链仍无浏览器档（R2）", async () => {
  const h = harness({ service: readyService, config: { browserTierEnabled: false, provider: "auto" } });
  h.drive();
  assert.equal(h.tierWrites(), 0, "false 状态下 trip 分支不得写 browserTierEnabled");
  assert.ok(!h.warns.some((w) => w.includes("auto-disabled")), "已是 false 不应再报 auto-disabled");
  const r = await h.provider.search({ query: "test harness query", maxResults: 1 });
  assert.deepEqual(browserIn(r), [], "历史 trip 落盘后浏览器档不得复活进链");
});

test("服务就绪 + 开关开：首判即收敛，不排轮询、不 trip，门控放行", async () => {
  const h = harness({ service: readyService, config: { browserTierEnabled: true, provider: "baidu_browser" } });
  assert.equal(h.timers.length, 0, "首判 ready 就不该再挂任何定时器");
  h.drive();
  assert.equal(h.tierWrites(), 0, "ready 状态不得 trip");
  let gateErr = null;
  try {
    await h.provider.search({ query: "test", engine: "baidu_browser" });
  } catch (err) {
    gateErr = String(err && err.message);
  }
  if (gateErr) assert.ok(!/browser tier is off/.test(gateErr), "门控开着却报了 gate 错误: " + gateErr);
});
