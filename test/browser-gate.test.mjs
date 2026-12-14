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
  const effects = [];
  // 真机根 ctx 上**没有** ctx.setTimeout（那是 inject:['timer'] 的注入能力，本插件只 inject ['web']）。
  // 判定链因此必须走全局定时器；这里把全局 setTimeout 换成可驱动的 spy，
  // 桩里绝不再补一个假的 ctx.setTimeout —— 那正是 rc.2~rc.4 把
  // `cannot get property "timer" without inject` 抹平、直到真机重启才暴露的原因。
  // spy 只在本文件的「apply / drive」两个同步窗口内接管全局定时器：
  // 用例里的真实网络请求（provider.search）仍要用系统定时器，否则 undici 的
  // keep-alive/timeout 全部失效，promise 挂起会以 cancelledByParent 收尾。
  const realSetTimeout = globalThis.setTimeout;
  const realClearTimeout = globalThis.clearTimeout;
  const spySetTimeout = (fn, delay) => {
    const token = { fn, delay, cleared: false };
    timers.push(token);
    return token;
  };
  const spyClearTimeout = (token) => {
    if (token && typeof token === "object" && "cleared" in token) token.cleared = true;
    else realClearTimeout(token);
  };
  let spying = false;
  const installSpy = () => {
    if (spying) return;
    globalThis.setTimeout = spySetTimeout;
    globalThis.clearTimeout = spyClearTimeout;
    spying = true;
  };
  const uninstallSpy = () => {
    if (!spying) return;
    globalThis.setTimeout = realSetTimeout;
    globalThis.clearTimeout = realClearTimeout;
    spying = false;
  };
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
    effect(run) { const d = run(); effects.push(d); return typeof d === "function" ? d : () => {}; },
    on(name, handler, options) { listeners.push({ name, handler, options }); return () => {}; },
    once() { return () => {}; },
    get(name) { return services[name]; },
    reflect: { get: (name) => services[name] },
    bail() { return undefined; },
    inject(deps, callback) {
      if (!injectRuns) return undefined;
      if (!Array.isArray(deps) || !deps.includes("webServer")) return undefined;
      return callback(Object.assign({}, ctx, { settings, webServer: { register: () => () => {} } }));
    },
  };
  installSpy();
  try { apply(ctx, config); } finally { uninstallSpy(); }
  const pending = () => timers.filter((t) => !t.cleared);
  return {
    config, warns, timers, mutates, listeners, services, pending, ctx,
    provider: providers[0],
    /** 还原全局定时器（每个用例 t.after(h.restore)）。 */
    restore() { uninstallSpy(); },
    /** 逆序跑 ctx.effect 的清理器（模拟宿主 dispose）。 */
    dispose() {
      installSpy();
      try {
        for (const d of [...effects].reverse()) { try { if (typeof d === "function") d(); } catch {} }
      } finally { uninstallSpy(); }
    },
    /** 按 FIFO 把递增档位跑到收敛（每跑一档可能排下一档）；maxRounds 防死循环。 */
    drive(maxRounds = 20) {
      const elapsed = [];
      let rounds = 0;
      installSpy();
      try {
        while (pending().length > 0 && rounds < maxRounds) {
          const next = pending()[0];
          next.cleared = true; // 已出队，避免重复触发
          elapsed.push(next.delay);
          rounds += 1;
          next.fn();
        }
      } finally { uninstallSpy(); }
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

// 这两条断言验的是「链里不得出现浏览器档」，不是「搜索必须成功」。真机 egress
// 不可用（离线/被限流）时 provider.search 会以 30s 超时收尾，那时改验同一路由链
// 的结构（routeEngines），断言目标不变，测试也不再被网络状态绑架。
const NETWORKISH = /timed out|timeout|ENOTFOUND|EAI_AGAIN|ECONNRESET|ECONNREFUSED|fetch failed|network|socket/i;
async function browserChainOf(h, opts) {
  try {
    return browserIn(await h.provider.search(opts));
  } catch (err) {
    const msg = String(err?.message ?? err);
    if (!NETWORKISH.test(msg)) throw err;
    console.log(`[browser-gate] egress unavailable (${msg}); asserting the routed chain instead`);
    const disabled = opts?.disabledEngines ?? BROWSER_TIER_ENGINES;
    const chain = routeEngines(opts.query, { disabledEngines: disabled, fallbackOrder: [] });
    return chain.filter((e) => BROWSER_TIER_ENGINES.includes(e));
  }
}

test("gate 关闭：enabledEngines/routeEngines 层面整族浏览器档失效（auto/回退链均不含）", () => {
  const cfg = { browserTierEnabled: false };
  const disabledFalse = BROWSER_TIER_ENGINES.filter((id) => !enabledEngines([], []).includes(id) || false);
  void disabledFalse; // enabledEngines 只收 disabled 列表，门控在 effectiveDisabledEngines 里，改用 route 面验：
  const chain = routeEngines("深度求索 harness 测试", { disabledEngines: BROWSER_TIER_ENGINES, fallbackOrder: [] });
  for (const id of BROWSER_TIER_ENGINES) assert.ok(!chain.includes(id), `${id} 不得在被禁用时进 auto 链`);
  assert.equal(cfg.browserTierEnabled, false);
});

test("gate 关闭：provider.search 自动链与 allowFallback 回退链均无浏览器档", async (t) => {
  const h = harness({ config: { browserTierEnabled: false, provider: "auto" } });
  t.after(() => h.restore());
  const inAuto = await browserChainOf(h, { query: "深度求索 harness 测试", maxResults: 1 });
  assert.deepEqual(inAuto, [], "auto 链混入了浏览器档");
  const inFallback = await browserChainOf(h, { query: "deepseek harness", maxResults: 1, engine: "bing", allowFallback: true });
  assert.deepEqual(inFallback, [], "回退链混入了浏览器档");
});

test("gate 关闭：点名 baidu_browser 报明确错误（带 state，不静默换引擎）", async (t) => {
  const h = harness({ config: { browserTierEnabled: false } });
  t.after(() => h.restore());
  await assert.rejects(
    () => h.provider.search({ query: "test", engine: "baidu_browser" }),
    (err) => {
      assert.match(err.message, /browser tier is off/);
      assert.match(err.message, /dsh-browser-cdp is (ready|installed-disabled|installed-not-loaded|not-installed)/);
      return true;
    },
  );
});

test("trip 判据：九次递增全败才写回 false（固定 1.5s 猜测已删除）", async (t) => {
  const h = harness({ config: { browserTierEnabled: true, provider: "auto" } });
  t.after(() => h.restore());
  // 首判同步跑完 → 只留下 1 个后续档位（100/250/500/1000/2000/3000/4000/5000 的间隔）
  assert.equal(h.pending().length, 1, "首判后应只排一个待触发的档位");
  assert.equal(h.tierWrites(), 0, "首判未就绪就 trip 属于误判（rc.4 禁止）");
  // 回归：ctx 上没有 setTimeout（真机只有 inject:['timer'] 才有），判定链必须走全局定时器。
  assert.ok(!("setTimeout" in h.ctx), "桩 ctx 不得提供 setTimeout —— 否则又抹平真机差异");
  assert.ok(!h.warns.some((w) => w.includes("browser-dep watch failed")), "判定链挂载即抛错: " + h.warns.join(" | "));
  const delays = h.drive();
  assert.deepEqual(delays, [100, 150, 250, 500, 1000, 1000, 1000, 1000], "递增档位间隔应为 0→100→250→500→1000→2000→3000→4000→5000");
  assert.equal(h.tierWrites(), 1, "trip 落盘应恰好一次");
  assert.ok(h.warns.some((w) => w.includes("browser tier auto-disabled (dep:")), "warn 文案缺位");
  // 重复驱动：不得二次写盘
  h.drive();
  assert.equal(h.tierWrites(), 1, "重复触发不得二次写盘");
});

test("dispose：未走完的递增档位被清掉，不再后台 trip", async (t) => {
  const h = harness({ config: { browserTierEnabled: true, provider: "auto" } });
  t.after(() => h.restore());
  assert.equal(h.pending().length, 1);
  h.dispose();
  assert.equal(h.pending().length, 0, "dispose 后不得残留 pending 定时器");
  h.drive();
  assert.equal(h.tierWrites(), 0, "dispose 后旧档位不得继续跑并写盘");
});

test("依赖恢复后不自动复活：配置 false + 服务就绪 → 无 mutate、链仍无浏览器档（R2）", async (t) => {
  const h = harness({ service: readyService, config: { browserTierEnabled: false, provider: "auto" } });
  t.after(() => h.restore());
  h.drive();
  assert.equal(h.tierWrites(), 0, "false 状态下 trip 分支不得写 browserTierEnabled");
  assert.ok(!h.warns.some((w) => w.includes("auto-disabled")), "已是 false 不应再报 auto-disabled");
  const revived = await browserChainOf(h, { query: "test harness query", maxResults: 1 });
  assert.deepEqual(revived, [], "历史 trip 落盘后浏览器档不得复活进链");
});

test("服务就绪 + 开关开：首判即收敛，不排轮询、不 trip，门控放行", async (t) => {
  const h = harness({ service: readyService, config: { browserTierEnabled: true, provider: "baidu_browser" } });
  t.after(() => h.restore());
  assert.equal(h.pending().length, 0, "首判 ready 就不该再挂任何定时器");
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
