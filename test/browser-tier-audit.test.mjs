// 浏览器档「表间一致性」审计（0.23.0-rc.10 · egress Phase 2/3 重新审定）
//
// 为什么单开一个文件：与浏览器档有关的表有 **9 张**，分散在 4 个文件里：
//   route.ts   ALL_ENGINES / FREE_ENGINES / BROWSER_TIER_ENGINES /
//              EXPLICIT_ONLY_ENGINES / REQUIRES_BROWSER_ENGINES
//   serp.ts    SERP_ENGINES / UNSUPPORTED_SERP_ENGINES / BROWSER_PROVIDER_IDS / BROWSER_EXPLICIT_ONLY
//   common.ts  NEVER_PROXY_BROWSER_ENGINES / OFFSHORE_BROWSER_ENGINES / DEFAULT_BROWSER_EGRESS
// 任何一处只改一半，症状都是「引擎在列表里但点了没反应」或「配了代理却直连」——
// 跑通主流程完全看不出来。这里把两两关系钉死，新加引擎时漏改哪张表会直接红。
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ALL_ENGINES, FREE_ENGINES, BROWSER_TIER_ENGINES, EXPLICIT_ONLY_ENGINES, REQUIRES_BROWSER_ENGINES,
  SERP_ENGINES, UNSUPPORTED_SERP_ENGINES, BROWSER_PROVIDER_IDS, BROWSER_EXPLICIT_ONLY,
  NEVER_PROXY_BROWSER_ENGINES, OFFSHORE_BROWSER_ENGINES, DEFAULT_BROWSER_EGRESS,
  resolveBrowserEgress, searchBrowserProvider,
} from "../lib/index.js";

const TIER = [...BROWSER_TIER_ENGINES];
const DOMESTIC = TIER.filter((e) => !OFFSHORE_BROWSER_ENGINES.includes(e));
const OFFSHORE_TIER = TIER.filter((e) => OFFSHORE_BROWSER_ENGINES.includes(e));

test("审计 §1：浏览器档全部注册进 ALL_ENGINES / FREE_ENGINES", () => {
  // 2026-12-04：外网档 +google_hk_browser，从 8 → 9（3 国内 + 6 外网）。
  // 这个数字要跟着 BROWSER_TIER_ENGINES 走，改表时必须同步改这里。
  // 0.41.4：+bing_browser（接续档）→ 10 家。改表必须同步改这里。
  // 0.41.85（2026-12-21 真机复验解锁）：+6 国内垂直浏览器档 → 16 家。改表必须同步改这里。
  // 0.41.88（task_4.11）：+google_video_browser / google_shorts_browser → 18 家。改表必须同步改这里。
  // 0.41.89：+google_image_browser → 19 家。改表必须同步改这里。
  // 0.41.90：+google_news_browser → 20 家。改表必须同步改这里。
  assert.equal(TIER.length, 20, "档位表应恰好 20 家（10 家既有 + 6 国内垂直浏览器档 + 2 谷歌视频/短视频 + 1 谷歌图片 + 1 谷歌资讯）");
  // 2026-12-04：+google_hk_browser → 6 家。改表必须同步改这里。
  // 0.41.88：+谷歌视频/短视频 → 8 家外网档。
  assert.equal(OFFSHORE_TIER.length, 10, "外网档应恰好 10 家：yandex / mojeek / ecosia / brave / google / google_hk / google_video / google_shorts / google_image / google_news");
  for (const id of TIER) {
    assert.ok(ALL_ENGINES.includes(id), `${id} 不在 ALL_ENGINES：点名时会 "unknown engine"`);
    assert.ok(FREE_ENGINES.includes(id), `${id} 不在 FREE_ENGINES：会被当成计费引擎`);
  }
});

test("审计 §2：每个浏览器档都有 provider 映射，且映射到已实装的 SERP spec", () => {
  const registered = new Set();
  for (const id of TIER) {
    const provider = BROWSER_PROVIDER_IDS[id];
    assert.ok(provider, `${id} 没有 BROWSER_PROVIDER_IDS 映射：isBrowserProvider 认得它、却没有可跑的 spec`);
    assert.ok(SERP_ENGINES[provider] || UNSUPPORTED_SERP_ENGINES.includes(provider),
      `${id} → provider "${provider}"：既不在 SERP_ENGINES 也不在 UNSUPPORTED（真死链）`);
    if (SERP_ENGINES[provider]) registered.add(provider);
  }
  // 反方向：每个 SERP spec 都必须有引擎能调到它，否则是死代码
  for (const key of Object.keys(SERP_ENGINES)) {
    assert.ok(registered.has(key), `SERP_ENGINES.${key} 没有任何 *_browser 引擎指向它（死 spec）`);
  }
});

test("审计 §3：UNSUPPORTED 与已实装不重叠；brave 已转正（rc.11）且必须声明 resolveLinks", () => {
  for (const id of UNSUPPORTED_SERP_ENGINES) {
    assert.equal(SERP_ENGINES[id], undefined, `${id} 同时出现在 UNSUPPORTED 与 SERP_ENGINES`);
  }
  // rc.10 复核时 brave 还是「真链拿不到」；rc.11 换了路子：href 是 /go/v1#<密文>，服务端拿不到
  // （fragment 不发给服务器），但**浏览器自己走一趟能解**（实测 4/4、0.5–1.8 s/条）。
  // 所以它现在是真引擎，必须带 resolveLinks 标记——没有这个标记就会把壳当结果交出去。
  assert.equal(UNSUPPORTED_SERP_ENGINES.includes("brave"), false, "brave 已转正，不该再挂 UNSUPPORTED");
  assert.ok(BROWSER_TIER_ENGINES.includes("brave_browser"), "brave_browser 必须进档位表");
  assert.equal(SERP_ENGINES.brave.resolveLinks, true, "brave 的真链只能逐条跟随，必须声明 resolveLinks");
  // 反向守卫：只有需要解析的引擎才许带这个标记（带错 = 多花 N 次导航）
  // 0.41.85：baidu_video 是第二个需要解析跳转壳的引擎 —— 视频卡 href 是 baidu.com/link?url=…，
  // 由 resolveLinks 逐条跟随成真链（acceptShellPatterns 只收下壳，解析失败的行丢弃）。
  assert.equal(SERP_ENGINES.baidu_video.resolveLinks, true, "baidu_video 的 href 是 baidu.com/link 壳，必须声明 resolveLinks");
  for (const [id, eng] of Object.entries(SERP_ENGINES)) {
    // 0.41.90：google_news 的 /goto?url= 壳也只能逐条跟随（resolveLinksDefault 5）。
    if (id === "brave" || id === "baidu_video" || id === "google_news") continue;
    assert.equal(eng.resolveLinks, undefined, `${id} 不需要解析跳转壳`);
  }
});

test("审计 §4：显式专用表两处必须一致（serp.ts 与 route.ts 各存一份）", () => {
  const fromRoute = EXPLICIT_ONLY_ENGINES.filter((id) => TIER.includes(id)).sort();
  const fromSerp = [...BROWSER_EXPLICIT_ONLY].sort();
  assert.deepEqual(fromSerp, fromRoute, "BROWSER_EXPLICIT_ONLY 与 EXPLICIT_ONLY_ENGINES 的浏览器子集不一致");
});

test("审计 §5：外网档 ⊆ 档位表「或」UNSUPPORTED —— 不留幽灵 id", () => {
  for (const id of OFFSHORE_BROWSER_ENGINES) {
    const provider = BROWSER_PROVIDER_IDS[id];
    if (TIER.includes(id)) continue;
    assert.ok(provider && UNSUPPORTED_SERP_ENGINES.includes(provider),
      `${id} 在外网档里，却既不是已注册引擎也不是已知不支持（拼错了吗？）`);
  }
  // 默认表必须覆盖全部外网档（新增外网引擎时最容易漏的那张表）
  for (const id of OFFSHORE_TIER) {
    assert.equal(DEFAULT_BROWSER_EGRESS[id], "proxy", `${id} 是外网档，默认表却没说它走 proxy`);
  }
});

test("审计 §6：硬闸表 ⊆ 档位表、与外网档不相交；HTTP egress 组里不混 *_browser", () => {
  for (const id of NEVER_PROXY_BROWSER_ENGINES) {
    assert.ok(TIER.includes(id), `${id} 在硬闸表里但不是浏览器档引擎`);
    assert.equal(OFFSHORE_BROWSER_ENGINES.includes(id), false, `${id} 既是国内硬闸又是外网档`);
    assert.equal(DEFAULT_BROWSER_EGRESS[id], undefined, `${id} 走硬闸，默认表不该再给它 proxy`);
  }
  for (const id of REQUIRES_BROWSER_ENGINES) {
    assert.equal(id.endsWith("_browser"), false, `REQUIRES_BROWSER_ENGINES 装的是 HTTP id，不该有 ${id}`);
  }
});

// ── 出口矩阵：6 家 × 4 种配置 ─────────────────────────────────────────

test("审计 §7：矩阵 —— 默认表 / 显式 direct / 显式 proxy / 硬闸，headless 只跟档位走", () => {
  const cfg = { browserProxy: "http://127.0.0.1:30987", browserEgress: {} };
  for (const id of OFFSHORE_TIER) {
    // 1.22.0：出口判定的形状不变，只有 headless 从布尔换成三态
    // （外网档 "headed"、国内/未知档 "auto"）。「出口变了、档位没变」这条语义原样保留。
    assert.deepEqual(resolveBrowserEgress(cfg, id), { slotKey: "proxy", proxy: "http://127.0.0.1:30987", headless: "headed" }, id + " 默认");
    assert.deepEqual(resolveBrowserEgress({ ...cfg, browserEgress: { [id]: "direct" } }, id),
      { slotKey: "direct", proxy: "", headless: "headed" }, id + " 显式 direct：出口变了，档位没变");
    assert.deepEqual(resolveBrowserEgress({ ...cfg, browserEgress: { [id]: "proxy" } }, id),
      { slotKey: "proxy", proxy: "http://127.0.0.1:30987", headless: "headed" }, id + " 显式 proxy");
  }
  for (const id of DOMESTIC) {
    assert.deepEqual(resolveBrowserEgress(cfg, id), { slotKey: "direct", proxy: "", headless: "auto" }, id + " 硬闸：默认就直连");
    // 硬闸高于显式配置：误标 proxy 也不生效（防「百度经代理」那类回归）
    assert.deepEqual(resolveBrowserEgress({ ...cfg, browserEgress: { [id]: "proxy" } }, id),
      { slotKey: "direct", proxy: "", headless: "auto" }, id + " 硬闸必须压过显式 proxy");
  }
});

test("审计 §8：用户手填表归一化 —— 大小写/空白不只对 mode 宽容，键也一样", () => {
  const proxy = "http://127.0.0.1:30987";
  assert.equal(resolveBrowserEgress({ browserProxy: proxy, browserEgress: { yandex_browser: " Proxy " } }, "yandex_browser").slotKey, "proxy");
  assert.equal(resolveBrowserEgress({ browserProxy: proxy, browserEgress: { yandex_browser: "PROXY" } }, "yandex_browser").slotKey, "proxy");
  assert.equal(resolveBrowserEgress({ browserProxy: proxy, browserEgress: { " YANDEX_BROWSER ": "proxy" } }, "yandex_browser").slotKey, "proxy");
  assert.equal(resolveBrowserEgress({ browserProxy: proxy, browserEgress: { "Yandex_Browser": "direct" } }, "yandex_browser").slotKey, "direct");
});

test("审计 §9：认不出的 mode 不推翻默认表，但必须留下 note", () => {
  // yandex 的默认表就是 proxy，所以「认不出」不是退回直连，而是**默认表生效**——
  // 这没问题（用户的显式项本身无效），但它必须留下 note：否则面板上写着 "on"、
  // 实际走 proxy，两边谁都说不清。直连引擎上则是"默认表也是 direct"。
  const out = resolveBrowserEgress({ browserProxy: "http://127.0.0.1:30987", browserEgress: { yandex_browser: "on" } }, "yandex_browser");
  assert.equal(out.slotKey, "proxy", "默认表照旧生效");
  assert.match(out.note ?? "", /browserEgress\["yandex_browser"\] ignored/);
  assert.equal(out.headless, "headed", "档位不受影响（1.22.0 起外网档 = headed）");
  // 国内硬闸：note 也不会把它变成 proxy
  const domestic = resolveBrowserEgress({ browserProxy: "http://127.0.0.1:30987", browserEgress: { baidu_browser: "on" } }, "baidu_browser");
  assert.equal(domestic.slotKey, "direct");
});

test("审计 §10：代理值校验 —— 带凭据/没端口/怪协议一律拒绝并说明", () => {
  const reject = (raw, re) => {
    const out = resolveBrowserEgress({ browserProxy: raw }, "yandex_browser");
    assert.equal(out.slotKey, "direct", raw + " 应被拒绝");
    assert.equal(out.proxy, "", raw + " 不得把原值传给 Chrome");
    assert.match(out.note ?? "", re, raw + " 的 note 要说清原因");
  };
  // 凭据会明文进 argv（进程列表可见）——settings 注释早写了不支持，此 rc 起真的执行
  reject("http://user:pass@127.0.0.1:30987", /credentials/);
  reject("127.0.0.1", /not host:port/);
  reject("http://127.0.0.1:99999", /out of range/);
  reject("socks5h://127.0.0.1:1080", /scheme/);
  reject("http://127.0.0.1:30 987", /whitespace|not host:port/);
  // 认的形态：裸 host:port 与三种协议头都放行
  for (const ok of ["127.0.0.1:30987", "http://127.0.0.1:30987", "https://p.example:8443", "socks5://127.0.0.1:1080"]) {
    const out = resolveBrowserEgress({ browserProxy: ok }, "yandex_browser");
    assert.equal(out.slotKey, "proxy", ok + " 应被接受");
    assert.equal(out.proxy, ok);
  }
});

test("审计 §11：每家逐一走 searchBrowserProvider，出口真的落到 transport 请求体里", async () => {
  // 这是 Phase 2「透传」的端到端证据：不在 resolveBrowserEgress 上打转，
  // 而是看 transport（browser-fetch 服务）**实际收到**的 quickSearchOptions。
  const seen = [];
  const svc = {
    async fetchRenderedHtml(request) {
      seen.push({ url: request.url, opts: request.quickSearchOptions });
      return { ok: false, error: { code: "stop-here", message: "audit" } };
    },
  };
  const cfg = { browserProxy: "http://127.0.0.1:30987", browserEgress: {} };
  for (const id of TIER) {
    seen.length = 0;
    await searchBrowserProvider(BROWSER_PROVIDER_IDS[id], svc, "deepseek", 5, undefined, resolveBrowserEgress(cfg, id)).catch(() => {});
    // 2026-12-04：带 `warmup` 的引擎（目前只有 google）会先发一次预热，再发搜索。
    // 所以「抓取次数」按该引擎是否声明 warmup 分别断言，搜索请求取最后一条。
    const expectsWarmup = id === "google_browser";
    assert.equal(seen.length, expectsWarmup ? 2 : 1, id + " 抓取次数");
    if (expectsWarmup) {
      assert.match(seen[0].url, /\/ncr$/, id + " 第一条应是 /ncr 预热");
    }
    const last = seen[seen.length - 1];
    const opts = last.opts ?? {};
    if (OFFSHORE_TIER.includes(id)) {
      assert.equal(opts.slotKey, "proxy", id + " 应落 proxy 槽");
      assert.equal(opts.proxy, "http://127.0.0.1:30987", id + " 应带上 --proxy-server 的值");
      assert.equal(opts.headless, "headed", id + ' 外网档必须显式下发 headless:"headed"');
      assert.match(last.url, /^https:\/\//, id + " 应打到该引擎的搜索 URL");
    } else {
      assert.equal(opts.slotKey, "direct", id + " 硬闸：不下发槽键之外的出口");
      assert.equal(opts.proxy, undefined, id + " 硬闸：不得下发 proxy");
      // 1.22.0：国内档的形态是 "auto"，会作为三态之一显式下发（旧的布尔时代它是
      // 缺省值，所以不下发）。两者语义一致：无头起步、撞墙可升级。
      assert.equal(opts.headless, "auto", id + ' 国内档下发 headless:"auto"');
    }
  }
});
