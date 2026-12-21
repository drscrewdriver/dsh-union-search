// 浏览器层出口（0.23.0 · 段 5 / egress Phase 2）回归。
//
// 为什么要单开一个文件：`httpsProxy`（Node 进程内 fetch 的 CONNECT 隧道，热生效）与
// `browserProxy`（Chrome 进程的 `--proxy-server`，冷启动生效）是**两个**代理。混用不会
// 报错，只会安静地走错出口——这类错误跑通主流程是看不出来的。
//
// 本文件覆盖三件事：
//   ① rc.1：settings schema 往返 + 「有头不是配置项」这条决策；
//   ② rc.2：resolveBrowserEgress 的优先级链（硬闸 > 显式 > 默认表 > 空代理）；
//   ③ rc.3：egress 结果真的传到了 browser-fetch 的请求体里。
import { test } from "node:test";
import assert from "node:assert/strict";
import { Config, resolveBrowserEgress, NEVER_PROXY_BROWSER_ENGINES, OFFSHORE_BROWSER_ENGINES, DEFAULT_BROWSER_EGRESS, BROWSER_TIER_ENGINES, isBrowserProvider, browserSearch, searchBrowserProvider } from "../lib/index.js";

// 与 src/settings.ts 的 resolveConfig 同构：volatile 字段读出来是 {get()} 包装。
const unwrap = (v) => (v !== null && typeof v === "object" && typeof v.get === "function" ? v.get() : v);
const resolve = (raw) => Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, unwrap(v)]));

// ── rc.1 / task_2.1：settings schema ────────────────────────────────────
test("browserProxy / browserEgress：缺省值存在且为空（不改既有默认行为）", () => {
  const cfg = resolve(Config({}));
  assert.equal(cfg.browserProxy, "", "browserProxy 缺省必须是空串（= 直连）");
  assert.deepEqual(cfg.browserEgress, {}, "browserEgress 缺省必须是空表（= 全 direct）");
});

test("browserProxy / browserEgress：读→写→读 值不变（schema 往返）", () => {
  const written = {
    browserProxy: " http://127.0.0.1:7890 ",
    browserEgress: { brave_browser: "proxy", baidu_browser: "proxy" },
  };
  const first = resolve(Config(written));
  // schema 不做 trim/裁剪：规范化属于解析层（resolveBrowserEgress），配置层原样保存，
  // 否则用户改一个空格就丢信息，且「面板显示的值」与「实际存的值」会不一致。
  assert.equal(first.browserProxy, written.browserProxy);
  assert.deepEqual(first.browserEgress, written.browserEgress);

  // 再写一次不同值 → 读到的是新值（设置页 commit → Loader 重新 apply 的往返）。
  // 注意：**不能**把 resolve() 的结果直接喂回 Config()——volatile 字典返回的是冻结的
  // 活引用，schema 会尝试写回并抛 "Cannot assign to read only property"。
  // 往返必须以「面板提交的普通对象」为输入，这也正是 Loader 的实际调用方式。
  const next = {
    browserProxy: "http://127.0.0.1:7891",
    browserEgress: { ...first.browserEgress }, // 纯对象副本（活引用是冻结的）
  };
  const second = resolve(Config(next));
  assert.equal(second.browserProxy, "http://127.0.0.1:7891");
  assert.deepEqual(second.browserEgress, written.browserEgress, "只改 proxy 时出口表必须原样保留");
});

test("browserEgress：只接受字符串值的字典，非字符串值不得静默通过", () => {
  // 与 httpsProxy/engineEgress 同一档：值域是 "direct"|"proxy" 的字符串，交给解析层判。
  assert.throws(() => Config({ browserEgress: { brave_browser: 1 } }));
});

test("没有 browserHeaded 配置项 —— 有头是运行时接管，不是静态开关", () => {
  const cfg = resolve(Config({}));
  assert.equal("browserHeaded" in cfg, false, "有头只能由 escalateQuickSearchChromeToHeaded 进入");
});


// ── rc.2 / task_2.2：resolveBrowserEgress 优先级链 ────────────────────────
// 链：硬闸（国内三家）> browserEgress 显式项 > DEFAULT_BROWSER_EGRESS > 直连。
// 注意这是**浏览器层**出口（喂 Chrome 的 --proxy-server），与 httpsProxy/engineEgress 是两套。

test("硬闸优先：国内浏览器档即使显式写 proxy 也落 direct", () => {
  const domestic = ["baidu_browser", "so360_browser", "sogou_browser", "bing_browser",
    // 0.41.85：6 个国内垂直浏览器档一律直连硬闸（经海外代理更易撞百度/搜狗风控）
    "baidu_news_browser", "baidu_baike_browser", "baidu_image_browser", "baidu_video_browser",
    "sogou_news_browser", "so360_video_browser"];
  const cfg = { browserProxy: "http://127.0.0.1:7890", browserEgress: Object.fromEntries(domestic.map((id) => [id, "proxy"])) };
  for (const id of domestic) {
    // 1.22.0：形态从布尔改成三态；国内档 = "auto"（无头起步、撞墙可升级）。
    // 语义与旧的 `true` 等价，但「钉死无头」现在用 "headless" 单独表达。
    assert.deepEqual(resolveBrowserEgress(cfg, id), { slotKey: "direct", proxy: "", headless: "auto" }, id + " 必须被硬闸按住");
  }
  // 0.41.4：+bing_browser（落 cn.bing.com，国内直连可达；经代理反而更易拿到降级页）
  assert.deepEqual(NEVER_PROXY_BROWSER_ENGINES, domestic);
});

test("默认表：全部外网浏览器档配了 browserProxy 就走 proxy 槽", () => {
  const cfg = { browserProxy: " http://127.0.0.1:7890 " }; // 故意留空格：解析层负责 trim
  // rc.10 曾把 brave_browser 当幽灵 id 移出；rc.11 它是真引擎了（resolveUrl 通路），重新进表。
  assert.deepEqual(OFFSHORE_BROWSER_ENGINES, ["brave_browser", "ecosia_browser", "mojeek_browser", "yandex_browser", "google_browser", "google_hk_browser", "google_video_browser", "google_shorts_browser", "google_image_browser", "google_news_browser"]);
  for (const id of OFFSHORE_BROWSER_ENGINES) {
    assert.equal(DEFAULT_BROWSER_EGRESS[id], "proxy", id + " 默认应为 proxy");
    // 外网档 = **有头**（rc.13 的档位决策）：无头下 yandex 直接超时，没有可升级的信号
    // 1.22.0：外网档的「有头」从布尔 false 改成三态 "headed"（同一个意思，说得更直白）。
    assert.deepEqual(resolveBrowserEgress(cfg, id), { slotKey: "proxy", proxy: "http://127.0.0.1:7890", headless: "headed" }, id);
  }
});

test("空代理 / 空白代理：mode=proxy 也退回 direct（绝不把空串当代理传下去）", () => {
  for (const raw of ["", "   ", undefined, null, 42]) {
    // ⚠️ rc.10 修正期望值：这里原来是 headless:true，那是**把 bug 钉进了契约**——
    // headless 属于档位（mojeek_browser 是外网档 → 恒有头），不该随出口是直连还是代理翻转。
    // 无头 + 直连 = 一定撞验证码且看不到窗口，是最坏的组合。
    assert.deepEqual(resolveBrowserEgress({ browserProxy: raw }, "mojeek_browser"), { slotKey: "direct", proxy: "", headless: "headed" }, JSON.stringify(raw));
  }
});

test("显式配置覆盖默认表：browserEgress.mojeek_browser='direct' → 直连", () => {
  const cfg = { browserProxy: "http://127.0.0.1:7890", browserEgress: { mojeek_browser: "direct", yandex_browser: "proxy" } };
  // 显式 direct 只改出口，不改档位：mojeek_browser 仍是有头（rc.10 修正，见上一条注释）
  assert.deepEqual(resolveBrowserEgress(cfg, "mojeek_browser"), { slotKey: "direct", proxy: "", headless: "headed" });
  assert.deepEqual(resolveBrowserEgress(cfg, "yandex_browser"), { slotKey: "proxy", proxy: "http://127.0.0.1:7890", headless: "headed" });
  // 表里没提到的引擎仍按默认表（此例用 ecosia：mojeek 已在上面被显式改成 direct）
  assert.equal(resolveBrowserEgress(cfg, "ecosia_browser").slotKey, "proxy");
});

test("未知引擎 / 畸形 cfg：一律 direct，且不抛", () => {
  for (const cfg of [undefined, null, {}, { browserEgress: null }, { browserEgress: { x: "proxy" } }, { browserProxy: "http://127.0.0.1:7890" }]) {
    assert.deepEqual(resolveBrowserEgress(cfg, "no_such_browser"), { slotKey: "direct", proxy: "", headless: "auto" }, JSON.stringify(cfg));
  }
});

test("headless 按档位（1.22.0 三态）：外网档 headed、国内/未知档 auto；browserHeaded 配置项不存在", () => {
  const cfg = { browserProxy: "http://127.0.0.1:7890", browserHeaded: true };
  assert.equal(resolveBrowserEgress(cfg, "mojeek_browser").headless, "headed", "外网档要有头（无头必撞验证码且无信号）");
  assert.equal(resolveBrowserEgress(cfg, "yandex_browser").headless, "headed");
  // 1.22.0：国内档从布尔 true 改成 "auto"——同样是「无头起步」，但保留撞墙升级的路，
  // 与「钉死无头」("headless") 区分开。
  assert.equal(resolveBrowserEgress(cfg, "baidu_browser").headless, "auto", "国内档 = auto（无头起步、可升级）");
  assert.equal(resolveBrowserEgress(cfg, "no_such_browser").headless, "auto", "未知档按 auto");
  // 有头不是配置项：配了 browserHeaded 也不改判
  assert.equal("browserHeaded" in Config({}), false);
});

test("rc.7：外网档的 egress 让 serp 真的下发 headless:false（按档位转有头）", async () => {
  const YANDEX_HTML = '<html><body><div id="search"><li class="serp-item"><a href="https://example.com/a"><h2>DeepSeek</h2></a><div class="OrganicTextContentSpan">摘要</div></li></div></body></html>';
  const calls = [];
  const svc = { fetchRenderedHtml: async (req) => { calls.push(req); return { ok: true, finalUrl: req.url, statusCode: 200, html: YANDEX_HTML, truncated: false, humanCheck: { detected: false, kind: null } }; } };
  const egress = resolveBrowserEgress({ browserProxy: "http://127.0.0.1:7890" }, "yandex_browser");
  await searchBrowserProvider("yandex", svc, "deepseek", 10, undefined, egress);
  assert.deepEqual(calls[0].quickSearchOptions, { slotKey: "proxy", proxy: "http://127.0.0.1:7890", headless: "headed" });
});

// ── rc.3 / task_2.3：出口透传到 browser-fetch ─────────────────────────────
// 断言的是「browserSearch 发给 transport 的 quickSearchOptions」，不是解析结果本身
// （解析已在 rc.2 钉住）——这一层错的典型症状是「配了代理但 Chrome 还是直连」，
// 因为字段名写错不会报错，只会被 transport 忽略。
const BAIDU_HTML =
  '<html><body><div id="content_left">' +
  '<div class="c-container" mu="https://example.com/a"><h3 class="t">标题甲</h3><div class="c-abstract">摘要甲</div></div>' +
  '<div class="c-container" mu="https://example.com/b"><h3 class="t">标题乙</h3><div class="c-abstract">摘要乙</div></div>' +
  "</div></body></html>";

const stubSvc = () => {
  const calls = [];
  return {
    calls,
    svc: {
      fetchRenderedHtml: async (req) => {
        calls.push(req);
        return { ok: true, finalUrl: req.url, statusCode: 200, html: BAIDU_HTML, truncated: false, humanCheck: { detected: false, kind: null } };
      },
    },
  };
};

test("browserSearch：proxy/slotKey 透传到 quickSearchOptions（trim 后）", async () => {
  const { calls, svc } = stubSvc();
  const res = await browserSearch(svc, { engine: "baidu", query: "deepseek", proxy: " http://127.0.0.1:7890 ", slotKey: "proxy" });
  assert.equal(res.ok, true, JSON.stringify(res).slice(0, 200));
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].quickSearchOptions, { slotKey: "proxy", proxy: "http://127.0.0.1:7890" });
  assert.equal(calls[0].quickSearch, true, "quickSearch 默认仍为 true（Phase 1 行为不变）");
});

test("browserSearch：没有出口时不下发 quickSearchOptions（保留 1.18 行为）", async () => {
  const { calls, svc } = stubSvc();
  await browserSearch(svc, { engine: "baidu", query: "deepseek" });
  assert.equal("quickSearchOptions" in calls[0], false, "空出口不得写成 proxy:''（会和「没配代理」混为一谈）");
});

test("browserSearch：headless:false 是显式请求才下发（1.22.0 起转成 \"headed\"）", async () => {
  const { calls, svc } = stubSvc();
  await browserSearch(svc, { engine: "baidu", query: "q", proxy: "http://127.0.0.1:7890", slotKey: "proxy", headless: false });
  // 1.22.0：布尔 legacy 在传下去之前归一化成三态——transport 那边只认三态 + 布尔兼容，
  // 本插件统一发字符串，避免两个插件各有一套布尔语义。
  assert.deepEqual(calls[0].quickSearchOptions, { slotKey: "proxy", proxy: "http://127.0.0.1:7890", headless: "headed" });
  const second = stubSvc();
  await browserSearch(second.svc, { engine: "baidu", query: "q", headless: true });
  assert.equal("headless" in (second.calls[0].quickSearchOptions ?? {}), false, "headless:true = 1.20 默认，不显式下发");
});

test("browserSearch：三态形态整条透传（\"headless\" 不再被静默丢掉）", async () => {
  const cases = ["auto", "headless", "headed"];
  for (const mode of cases) {
    const { calls, svc } = stubSvc();
    await browserSearch(svc, { engine: "baidu", query: "q", headless: mode });
    assert.deepEqual(calls[0].quickSearchOptions, { headless: mode }, mode + " 必须原样到达 transport");
  }
});

test("searchBrowserProvider：egress 一路传到 transport（含硬闸的国内档=direct）", async () => {
  const { calls, svc } = stubSvc();
  const egress = resolveBrowserEgress({ browserProxy: "http://127.0.0.1:7890" }, "yandex_browser");
  assert.deepEqual(egress, { slotKey: "proxy", proxy: "http://127.0.0.1:7890", headless: "headed" });
  await searchBrowserProvider("baidu", svc, "deepseek", 10, undefined, egress);
  assert.equal(calls[0].quickSearchOptions.slotKey, "proxy");
  assert.equal(calls[0].quickSearchOptions.proxy, "http://127.0.0.1:7890");

  // 国内档被硬闸按住：即使 browserEgress 显式写 proxy，也只落 direct 槽
  const cn = stubSvc();
  await searchBrowserProvider("baidu", cn.svc, "deepseek", 10, undefined,
    resolveBrowserEgress({ browserProxy: "http://127.0.0.1:7890", browserEgress: { baidu: "proxy" } }, "baidu_browser"));
  // 1.22.0：国内档的形态是 "auto"，所以哪怕出口被硬闸按回 direct，形态仍会作为
  // 三态之一被显式下发（旧行为是布尔 false 时不下发——那时「无头」是缺省值，不用传）。
  assert.deepEqual(cn.calls[0].quickSearchOptions, { slotKey: "direct", headless: "auto" });
});

// ── 0.24.11（task_C.6）：按引擎窗口形态 ──────────────────────────────────────
test("browserWindowMode：显式值压过档位默认，三档都认", () => {
  const proxy = "http://127.0.0.1:30987";
  const base = { browserProxy: proxy };
  // 外网档默认 headed，国内档默认 auto —— 显式值必须两边都能改
  assert.equal(resolveBrowserEgress({ ...base, browserWindowMode: { yandex_browser: "headless" } }, "yandex_browser").headless, "headless");
  assert.equal(resolveBrowserEgress({ ...base, browserWindowMode: { baidu_browser: "headed" } }, "baidu_browser").headless, "headed");
  assert.equal(resolveBrowserEgress({ ...base, browserWindowMode: { google_browser: "auto" } }, "google_browser").headless, "auto");
});

test("browserWindowMode：空表/空串/非法值都不推翻档位默认，非法值留 note", () => {
  const proxy = "http://127.0.0.1:30987";
  const base = { browserProxy: proxy };
  assert.equal(resolveBrowserEgress({ ...base }, "yandex_browser").headless, "headed", "空表 = 档位默认");
  assert.equal(resolveBrowserEgress({ ...base, browserWindowMode: { yandex_browser: "" } }, "yandex_browser").headless, "headed", "空串不覆盖");
  const bad = resolveBrowserEgress({ ...base, browserWindowMode: { yandex_browser: "on" } }, "yandex_browser");
  assert.equal(bad.headless, "headed", "认不出的值不推翻默认");
  assert.match(bad.note ?? "", /browserWindowMode\["yandex_browser"\] ignored/, "但必须留 note");
});

test("browserWindowMode：键与值都归一化（大小写/空白）", () => {
  const proxy = "http://127.0.0.1:30987";
  assert.equal(resolveBrowserEgress({ browserProxy: proxy, browserWindowMode: { " YANDEX_BROWSER ": " Headless " } }, "yandex_browser").headless, "headless");
  assert.equal(resolveBrowserEgress({ browserProxy: proxy, browserWindowMode: { yandex_browser: "HEADED" } }, "yandex_browser").headless, "headed");
});

test("槽键不受窗口形态影响：形态是进程参数，不是出口", () => {
  const proxy = "http://127.0.0.1:30987";
  assert.equal(resolveBrowserEgress({ browserProxy: proxy, browserWindowMode: { yandex_browser: "headless" } }, "yandex_browser").slotKey, "proxy");
  assert.equal(resolveBrowserEgress({ browserProxy: proxy, browserWindowMode: { yandex_browser: "headed" } }, "yandex_browser").slotKey, "proxy");
});

// ── 0.38.0 回归锁：google_browser 默认有头（实测无头新 profile 3/3 被 /sorry/ 拦）──────────
// 依据①（代码）：src/engines/common.ts 的 OFFSHORE_BROWSER_ENGINES 把 google_browser 归到
//   外网浏览器档，resolveBrowserEgress 对该档的 tierDefault 给 "headed"
//   （tierDefault = OFFSHORE_BROWSER_ENGINES.includes(id) ? "headed" : "auto"）。
// 依据②（实测）：E:/test/rewrite-agently/.tmp-shots/google-cookie-findings.md（同一出口、交错 arm）：
//   有头 6/6 出结果；无头（全新 profile + 注入有头 cookie）3/3 被 /sorry/ 拦，CDP 抓包证实
//   cookie 确实上了 /search；profile 隔 7–35 分钟再启动 1/1 被拦；唯一能过的无头组合是
//   「有头刚热过的整份 profile 立刻无头」4/4，但会衰减。→ 决定因素是窗口形态，不是 cookie，
//   所以「默认有头」不是口味，是能不能出结果的硬前提。
// 这三条只锁**已经正确**的默认值，防的是「有人把 google_browser 从外网档删掉/改成 auto」
// 这种静默回归——它不会让任何既有用例变红，只会让线上每次都撞 /sorry/。
test("google_browser：空配置下默认就有头（出口是 direct 也不影响形态）", () => {
  // 传空 cfg 是刻意的：档位默认与出口（direct/proxy）无关，只由 OFFSHORE 表决定。
  assert.deepEqual(resolveBrowserEgress({}, "google_browser"), { slotKey: "direct", proxy: "", headless: "headed" });
  assert.equal(OFFSHORE_BROWSER_ENGINES.includes("google_browser"), true, "google_browser 必须留在外网档（有头的前提）");
});

test("google_browser：用户 browserWindowMode 显式写 headless 时用户赢", () => {
  assert.equal(resolveBrowserEgress({ browserWindowMode: { google_browser: "headless" } }, "google_browser").headless, "headless");
  // 形态可被用户改，但档位（有头默认）本身不被写坏：换个引擎实例仍然是有头。
  assert.equal(resolveBrowserEgress({ browserWindowMode: { google_browser: "headless" } }, "yandex_browser").headless, "headed");
});

test("google（CSE 简单 client 引擎）不在浏览器引擎表里：没有窗口档位，也不是浏览器 provider", () => {
  // 它有 API key 通路（BROWSER_PROVIDER_IDS 里只有 google_browser → "google"），
  // 所以既不该进 BROWSER_TIER_ENGINES，也不该被 isBrowserProvider 认成浏览器引擎；
  // 否则设置页会渲染出一个点了就 unknown-engine 的浏览器开关。
  assert.equal(BROWSER_TIER_ENGINES.includes("google"), false);
  assert.equal(isBrowserProvider("google"), false);
});
