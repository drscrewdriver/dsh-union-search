// 判定链可观测审计（0.24.0-rc.4 · task_4c.9）
// 钉四件事（对应 checklist「判定语义」「可观测性」两节）：
//   ① watchBrowserDep 首判走 reflect、事件走 internal/service，且订阅必须带 {global:true}；
//   ② 事件携带实例但 reflect 尚未可见 → 仍判 ready，且 serviceSource="event"；
//   ③ 事件不到达时 5s 递增轮询仍能收敛（模拟 cdp 3s 后才 provide → 不 trip）；
//   ④ 落盘件原子写、字段齐全、无 .tmp- 残留；injectFired=false 也能拿到 ready。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// 判定件写临时 DSH_HOME（绝不覆盖真机 ~/.dsh/union-search/browser-dep.json）
const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), "us-watch-"));
const profileDir = path.join(tmpHome, "profiles", "desktop");
fs.mkdirSync(path.join(profileDir, "node_modules", "dsh-browser-cdp"), { recursive: true });
fs.writeFileSync(path.join(profileDir, "cordis.patch.yml"), "- id: dsh-browser-cdp\n  disabled: false\n");
fs.writeFileSync(
  path.join(profileDir, "node_modules", "dsh-browser-cdp", "package.json"),
  JSON.stringify({ name: "dsh-browser-cdp", version: "1.21.5" }),
);
process.env.DSH_HOME = tmpHome;
// 单测要验 apply 的落盘：显式放行（生产态按「加载位置在 profile 内」自动判定）
process.env.DSH_UNION_SEARCH_REPORT_ANY = "1";
process.env.DSH_PROFILE = "desktop";
process.env.DSH_PROFILE_DIR = profileDir;

const { apply, watchBrowserDep, writeProbeReport, browserDepReportPath, probeBrowserDep } = await import("../lib/index.js");

const NS = "web-search-free";
const reportFile = browserDepReportPath();
const readyService = { fetchRenderedHtml: async () => ({ html: "<html></html>" }) };
const readReport = () => JSON.parse(fs.readFileSync(reportFile, "utf8"));

/** 最小 ctx：只为 watchBrowserDep 服务（不跑 apply）。 */
function watchCtx(service = null) {
  const listeners = [];
  let removed = false;
  const ctx = {
    reflect: { get: (name) => (name === "browser-fetch" ? service ?? undefined : undefined) },
    get(name) { return name === "browser-fetch" ? service ?? undefined : undefined; },
    on(name, handler, options) {
      listeners.push({ name, handler, options });
      return () => { removed = true; };
    },
  };
  return { ctx, listeners, isRemoved: () => removed };
}

// ── ① + ② 订阅形状与事件翻转 ────────────────────────────────────────────
test("watchBrowserDep：首判 reflect、订阅 internal/service 且必须 global:true", () => {
  const svc = readyService;
  const { ctx, listeners } = watchCtx(svc);
  const seen = [];
  const dispose = watchBrowserDep(ctx, (probe) => seen.push(probe));
  const sub = listeners.filter((l) => l.name === "internal/service");
  assert.equal(sub.length, 1, "应恰好订阅一次 internal/service");
  assert.equal(sub[0].options?.global, true, "internal/service 订阅必须带 { global: true }（否则被提供方 filter 挡掉）");
  assert.equal(seen.length, 1, "订阅前必须先跑一次 reflect 首判");
  assert.equal(seen[0].state, "ready");
  assert.equal(seen[0].serviceSource, "reflect");
  dispose();
});

test("watchBrowserDep：事件带实例、reflect 尚未可见 → 仍判 ready 且 serviceSource=event", () => {
  const { ctx, listeners } = watchCtx(null);
  const seen = [];
  const dispose = watchBrowserDep(ctx, (probe) => seen.push(probe));
  assert.equal(seen[0].state, "installed-not-loaded", "首判时服务不在，盘面应为 installed-not-loaded");
  const sub = listeners.find((l) => l.name === "internal/service");
  sub.handler("browser-fetch", readyService);
  assert.equal(seen.length, 2, "事件应触发一次重判");
  assert.equal(seen[1].state, "ready");
  assert.equal(seen[1].serviceSource, "event", "reflect 不可见时必须标 event（归因树 §5 靠它定位 reflect/事件）");
  assert.equal(seen[1].serviceReady, true);
  // 无关服务名不得触发重判
  sub.handler("browser-quick-search", readyService);
  assert.equal(seen.length, 2, "非 browser-fetch 事件应被忽略");
  dispose();
  sub.handler("browser-fetch", readyService);
  assert.equal(seen.length, 2, "dispose 后不得再回调");
});

// ── ④ 落盘件形状 ────────────────────────────────────────────────────────
test("writeProbeReport：原子写、字段齐全、无 .tmp- 残留", () => {
  const probe = probeBrowserDep({ reflect: { get: () => undefined } }, { force: true });
  const written = writeProbeReport({
    at: Date.now(),
    pid: process.pid,
    hostVersion: null,
    state: probe.state,
    serviceReady: probe.serviceReady,
    serviceSource: probe.serviceSource,
    installed: probe.installed,
    version: probe.version,
    enabled: probe.enabled,
    profileDir: probe.profileDir,
    gateOpen: false,
    browserTierEnabled: false,
    trip: true,
    attemptMs: 4000,
    injectFired: false,
    mountAt: Date.now(),
    reason: probe.reason,
  });
  assert.equal(written, reportFile, "落盘路径应为 <dshHome>/union-search/browser-dep.json");
  const report = readReport();
  for (const key of ["schema", "at", "pid", "state", "serviceReady", "serviceSource", "installed", "version", "enabled", "profileDir", "gateOpen", "browserTierEnabled", "trip", "attemptMs", "injectFired", "mountAt", "reason"]) {
    assert.ok(key in report, `判定件缺字段 ${key}`);
  }
  assert.equal(report.schema, 1);
  assert.equal(report.attemptMs, 4000);
  const leftovers = fs.readdirSync(path.dirname(reportFile)).filter((name) => name.includes(".tmp-"));
  assert.deepEqual(leftovers, [], "原子写不得留下 .tmp- 残留");
});

// ── ③ apply 场景：无事件时轮询收敛 + injectFired=false 也能 ready ────────
function applyHarness({ service = null, config = {}, injectRuns = true } = {}) {
  const warns = [];
  const timers = [];
  // 同 browser-gate：真机根 ctx 没有 ctx.setTimeout（那是 inject:['timer']）；
  // 判定链走全局定时器，这里换成可驱动的 spy。桩里不得再补假的 ctx.setTimeout。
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
  const mutates = [];
  const providers = [];
  const listeners = [];
  const services = { "browser-fetch": service };
  const settings = {
    writable: true,
    describe() { return [{ ns: NS, revision: 1, values: {}, secrets: [] }]; },
    async mutate(ns, ops) { mutates.push({ ns, ops }); return { revision: 2 }; },
  };
  services.settings = settings;
  const logger = { info() {}, debug() {}, error() {}, warn(m) { warns.push(String(m)); } };
  const ctx = {
    logger,
    fiber: {},
    web: {
      config: {},
      providers: [],
      listProviders() { return []; },
      registerSearchProvider(p) { providers.push(p); return () => {}; },
      registerFetchProvider(p) { providers.push(p); return () => {}; },
    },
    effect(run) { const d = run(); return typeof d === "function" ? d : () => {}; },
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
  return {
    warns, timers, mutates, listeners, services, ctx,
    restore() { uninstallSpy(); },
    pending() { return timers.filter((t) => !t.cleared); },
    /** 按 FIFO 跑档位；before(n) 在每档 fn 前回调（n 从 1 起），返回已跑间隔。 */
    drive(before) {
      const elapsed = [];
      let n = 0;
      installSpy();
      try {
        while (this.pending().length > 0) {
          const next = this.pending()[0];
          next.cleared = true;
          n += 1;
          elapsed.push(next.delay);
          before?.(n);
          next.fn();
        }
      } finally { uninstallSpy(); }
      return elapsed;
    },
    tierWrites() {
      return mutates.filter((m) => m.ops.some((op) => String(op.path) === "browserTierEnabled")).length;
    },
  };
}

test("无事件时递增轮询收敛：cdp 第 6 档（3000ms）才 provide → 不 trip 且判定件记 attemptMs=3000", (t) => {
  try { fs.unlinkSync(reportFile); } catch {}
  const h = applyHarness({ config: { browserTierEnabled: true, provider: "auto" }, injectRuns: false });
  t.after(() => h.restore());
  assert.ok(!("setTimeout" in h.ctx), "桩 ctx 不得提供 setTimeout（真机只有 inject:['timer'] 才有）");
  const first = readReport();
  assert.equal(first.attemptMs, 0, "首判应留下 attemptMs=0 的记录");
  assert.equal(first.state, "installed-not-loaded");
  assert.equal(first.injectFired, false, "injectRuns=false 时 injectFired 必须是 false");
  // 第 6 档（累计 3000ms）之前把服务给上：模拟 cdp 挂载晚
  const totals = h.drive((n) => {
    if (n === 6) h.services["browser-fetch"] = readyService; // 第 6 档（累计 3000ms）探测前就位
  });
  assert.deepEqual(totals, [100, 150, 250, 500, 1000, 1000], "递增档位间隔不符（第 6 档累计 3000ms 即收敛，后续档位不再排）");
  assert.equal(h.tierWrites(), 0, "依赖在 5s 预算内恢复 → 不得 trip");
  const report = readReport();
  assert.equal(report.state, "ready");
  assert.equal(report.serviceReady, true);
  assert.equal(report.gateOpen, true, "开关开 + 服务就绪 → gateOpen 必须为 true");
  assert.equal(report.attemptMs, 3000, "收敛档位应被记下（供误 trip 归因）");
  assert.equal(report.injectFired, false, "证明判定链不依赖 inject（Should Pass）");
  assert.ok(h.listeners.some((l) => l.name === "internal/service" && l.options?.global === true), "apply 里必须挂 global 的 internal/service 订阅");
});

test("事件先于轮询到达：直接收敛，不写 trip、不留后续档位", (t) => {
  try { fs.unlinkSync(reportFile); } catch {}
  const h = applyHarness({ config: { browserTierEnabled: true, provider: "auto" } });
  t.after(() => h.restore());
  const sub = h.listeners.find((l) => l.name === "internal/service");
  assert.ok(sub, "apply 必须订阅 internal/service");
  sub.handler("browser-fetch", readyService);
  const report = readReport();
  assert.equal(report.state, "ready");
  assert.equal(report.serviceSource, "event");
  assert.equal(report.injectFired, true, "inject 跑过时判定件必须记 true");
  // 后续档位被 watchdogReady 短路：跑完也不再 trip
  h.drive();
  assert.equal(h.tierWrites(), 0, "事件已证明 ready → 不得 trip");
});

test("profile 解析失败：reason=profile-unresolved（禁 process.cwd() 兜底）", () => {
  const savedProfile = process.env.DSH_PROFILE;
  const savedDir = process.env.DSH_PROFILE_DIR;
  const emptyHome = fs.mkdtempSync(path.join(os.tmpdir(), "us-noprofile-"));
  const savedHome = process.env.DSH_HOME;
  process.env.DSH_HOME = emptyHome;
  delete process.env.DSH_PROFILE;
  delete process.env.DSH_PROFILE_DIR;
  try {
    const probe = probeBrowserDep({ reflect: { get: () => undefined } }, { force: true });
    // 仓库工作树不是 profile：三条解析路径都不该命中（import.meta.url 反推、扫描、历史 detectInstallMode）
    if (probe.profileDir === null) {
      assert.match(probe.reason, /^profile-unresolved/);
      assert.equal(probe.profileResolved, false);
    } else {
      // 若运行环境本身把 cwd 摆进了 profile（CI 例外），至少不得判成「cwd 就是 profile」以外的假 ready
      assert.equal(probe.serviceReady, false);
    }
  } finally {
    process.env.DSH_HOME = savedHome;
    if (savedProfile !== undefined) process.env.DSH_PROFILE = savedProfile;
    if (savedDir !== undefined) process.env.DSH_PROFILE_DIR = savedDir;
  }
});
