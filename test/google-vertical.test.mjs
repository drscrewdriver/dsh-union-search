// 0.41.88（task_4.11 · 2026-12-21 二轮 G8 解除）：谷歌视频 / 短视频垂直浏览器档的离线回归。
//
// 证据来源：.agents/plans/union-search-verticals/findings.md 二轮 —— ego 浏览器经外部代理出口实测
//   · udm=vids：h3 ×10，卡片 div.PmEWq.wHYlTd 带 data-curl / data-surl / data-pubr，a[href] 是 /goto?url=… 壳
//   · udm=39 ：9 张 div.WVV5ke[data-curl][data-surl][data-vid]，无 h3，innerText = 时长 + 标题 + 来源·作者
// 本文件用的 HTML 是**按上述结构事实构造的形态样本**（fixtures 头部有说明），不是真机原始页面；
// 真机复验仍以 ego 代理出口下的实际 DOM 为准。测试不联网：假 browser-fetch 服务喂 fixture。
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const fix = (f) => readFileSync(path.join(here, "fixtures", "engines", f), "utf8");
const host = await import("../lib/index.js");
const {
  ALL_ENGINES, BROWSER_PROVIDER_IDS, SERP_ENGINES, SLOT_SERP,
  ENGINE_TAGS, EXPLICIT_ONLY_ENGINES, BROWSER_TIER_ENGINES, BROWSER_EXPLICIT_ONLY, OFFSHORE_BROWSER_ENGINES,
  NEVER_PROXY_BROWSER_ENGINES, routeEngines, slotOf, searchBrowserProvider, browserSearch,
  buildSlotUrl, resolveBrowserEgress, resolveSelection, PREFERRED_SOURCES,
} = host;

function fakeSvc(html, url = "https://www.google.com/search?q=DeepSeek+Harness&udm=vids&hl=en") {
  return {
    async fetchRenderedHtml() {
      return { ok: true, url, finalUrl: url, statusCode: 200, html };
    },
  };
}

// ── 注册面 / 标签 / 门控 ─────────────────────────────────────────────────
test("注册面：google_video_browser / google_shorts_browser 已接入 ALL_ENGINES、BROWSER_PROVIDER_IDS、SERP_ENGINES，并受证据门禁放行", () => {
  const want = {
    google_video_browser: { key: "google_video", slot: "video" },
    google_shorts_browser: { key: "google_shorts", slot: "shorts" },
  };
  const auto = routeEngines("DeepSeek Harness", {});
  for (const [id, { key, slot }] of Object.entries(want)) {
    assert.ok(ALL_ENGINES.includes(id), `${id} 未注册`);
    assert.equal(BROWSER_PROVIDER_IDS[id], key);
    assert.ok(SERP_ENGINES[key], `${key} 没有可跑的 SERP engine`);
    assert.ok(BROWSER_TIER_ENGINES.includes(id));
    assert.ok(EXPLICIT_ONLY_ENGINES.includes(id), "垂直档只能显式点名 / 选择，不进普通 auto 回退链");
    assert.ok(BROWSER_EXPLICIT_ONLY.includes(id));
    assert.ok(ALL_ENGINES.indexOf(id) >= 0);
    assert.ok(!auto.includes(id), `${id} 不应进入普通 web 自动链`);
    assert.equal(slotOf(id), slot);
    assert.equal(ENGINE_TAGS[id].network, "global");
    assert.equal(ENGINE_TAGS[id].browser, "browser-free");
  }
  // browser-free 列表与 BROWSER_TIER_ENGINES 逐字同序（engine-tags §3 的同一约束）
  const flagged = Object.entries(ENGINE_TAGS).filter(([, t]) => t.browser === "browser-free").map(([id]) => id);
  assert.deepEqual(flagged, [...BROWSER_TIER_ENGINES]);
});

test("出口档位：谷歌视频/短视频属外网档（默认 proxy + 有头），不在国内硬闸里", () => {
  for (const id of ["google_video_browser", "google_shorts_browser"]) {
    assert.ok(OFFSHORE_BROWSER_ENGINES.includes(id), `${id} 应在 OFFSHORE_BROWSER_ENGINES`);
    assert.ok(!NEVER_PROXY_BROWSER_ENGINES.includes(id), `${id} 不应在硬闸直连表`);
    const cfg = { browserProxy: "http://127.0.0.1:7890" };
    assert.deepEqual(resolveBrowserEgress(cfg, id), { slotKey: "proxy", proxy: "http://127.0.0.1:7890", headless: "headed" });
    // 地区=出口：cn 语义强制直连；global 语义无代理候选 → 由咽喉报 egress-unavailable，不落直连
    assert.equal(resolveBrowserEgress({ ...cfg, regionEgress: "direct" }, id).slotKey, "direct");
    assert.equal(resolveBrowserEgress({ ...cfg, regionEgress: "proxy" }, id).slotKey, "proxy");
  }
});

test("SLOT_SERP.google：video / shorts 升为 ready+E1 且有 rowSpec；image 保持 pending-evidence（不写选择器、不注册）", () => {
  for (const [slot, id, udm] of [["video", "google_video_browser", "udm=vids"], ["shorts", "google_shorts_browser", "udm=39"]]) {
    const spec = SLOT_SERP.google[slot];
    assert.equal(spec.status, "ready");
    assert.equal(spec.evidence, "E1");
    assert.equal(spec.engineId, id);
    assert.ok(spec.rowSpec && spec.rowSpec.row, `${slot} 缺 rowSpec`);
    assert.match(buildSlotUrl("google", slot, "猫"), new RegExp(udm));
    assert.ok(buildSlotUrl("google", slot, "猫").includes(encodeURIComponent("猫")));
    assert.match(buildSlotUrl("google", slot, "x", 2), /start=10/);
    assert.ok(spec.note && /findings|二轮|真机/.test(spec.note), "note 必须写明证据来源（findings/真机）");
    if (slot === "video") assert.match(spec.note, /未重新真机抓 DOM|未取得真机 DOM/, "视频档 note 必须如实写明尚未真机复抓");
    if (slot === "shorts") assert.match(spec.note, /真机校准/, "短视频档 note 记录三十轮真机校准");
    else assert.ok(true);
  }
  const img = SLOT_SERP.google.image;
  assert.equal(img.status, "pending-evidence");
  assert.equal(img.rowSel, undefined);
  assert.equal(img.rowSpec, undefined);
  assert.equal(img.extract, undefined);
  assert.ok(!ALL_ENGINES.includes("google_image_browser"));
});

// ── 谷歌视频 udm=vids ────────────────────────────────────────────────────
test("谷歌视频：真链取卡片 data-curl / data-surl，/goto 壳与 Google 自域属性绝不外泄", async () => {
  const res = await searchBrowserProvider("google_video", fakeSvc(fix("vertical-google-video.html")), "DeepSeek Harness", 10);
  assert.deepEqual(res.sources.map((s) => s.url), [
    "https://www.youtube.com/watch?v=9F9x3MufdMQ",
    "https://www.bilibili.com/video/BV1xx411c7mD",
    "https://vimeo.com/123456789",
  ]);
  assert.deepEqual(res.sources.map((s) => s.title), [
    "DeepSeek Harness Developer Preview",
    "DeepSeek Harness 实战演示",
    "自域属性被拒后退 data-surl",
  ]);
  assert.deepEqual(res.sources.map((s) => s.snippet), ["YouTube", "哔哩哔哩", "Vimeo"]);
  for (const s of res.sources) {
    assert.doesNotMatch(s.url, /\/goto\?|google\.com\/url/);
    assert.match(s.url, /^https:\/\//);
  }
  const raw = JSON.stringify(res);
  assert.ok(!raw.includes("/goto?url"), "跳转壳不得出现在结果里");
  assert.ok(!raw.includes("google.com/url"), "Google 自域壳不得出现在结果里");
  assert.ok(!raw.includes("noTitleCard"), "无标题卡被跳过");
});

test("谷歌视频：浏览器抓取走 udm=vids&hl=en，且 page>1 带 start 偏移", async () => {
  const seen = [];
  const svc = {
    async fetchRenderedHtml(opts) {
      seen.push(opts && opts.url ? opts.url : JSON.stringify(opts));
      return { ok: true, url: "https://www.google.com/search", finalUrl: "https://www.google.com/search", statusCode: 200, html: fix("vertical-google-video.html") };
    },
  };
  // 通过 SERP_ENGINES 的 buildUrl 直接核对入口（browserSearch 的传参形状由既有 browser-provider 测试守）
  assert.match(SERP_ENGINES.google_video.buildUrl("DeepSeek Harness", 1), /^https:\/\/www\.google\.com\/search\?q=DeepSeek%20Harness&udm=vids&hl=en$/);
  assert.equal(SERP_ENGINES.google_video.buildUrl("x", 2), "https://www.google.com/search?q=x&udm=vids&hl=en&start=10");
  const r = await browserSearch(fakeSvc(fix("vertical-google-video.html")), { engine: "google_video", query: "DeepSeek Harness", maxResults: 10 });
  assert.equal(r.ok, true);
  assert.equal(r.value.allCount, 3);
  assert.equal(r.value.visibleCount, 3);
  assert.equal(r.value.sources.length, 3);
});

// ── 谷歌短视频 udm=39 ────────────────────────────────────────────────────
test("谷歌短视频：真链 = youtube.com/shorts/<data-vid>；标题剥掉开头时长与末尾「来源 · 作者」", async () => {
  const res = await searchBrowserProvider("google_shorts", fakeSvc(fix("vertical-google-shorts.html"), "https://www.google.com/search?q=DeepSeek+Harness&udm=39&hl=en"), "DeepSeek Harness", 10);
  assert.deepEqual(res.sources.map((s) => s.url), [
    "https://www.youtube.com/shorts/abc123XYZ_-",
    "https://www.youtube.com/shorts/XdGk6P4YcEo",
    "https://www.youtube.com/shorts/fallbackVid1",
  ]);
  assert.deepEqual(res.sources.map((s) => s.title), [
    "DeepSeek Harness Explained in 50 Seconds YouTube",
    "智能体演示短视频 哔哩哔哩",
    "无 data-vid 时取 data-curl 回退",
  ]);
  assert.deepEqual(res.sources.map((s) => s.snippet), ["YouTube", "YouTube", "YouTube"]);
  const raw = JSON.stringify(res);
  assert.ok(!raw.includes("/goto?url"));
  assert.ok(!raw.includes("google.com/url"));
  assert.ok(!raw.includes("bad id"), "非法 data-vid 且只有 Google 自域壳的卡被丢弃");
  assert.equal(new Set(res.sources.map((s) => s.url)).size, 3, "重复卡已去重");
  assert.equal(SERP_ENGINES.google_shorts.buildUrl("x", 2), "https://www.google.com/search?q=x&udm=39&hl=en&start=10");
});

test("谷歌视频/短视频：落地页没有任何结果卡 → empty-serp（不伪装成功、不返回空壳）", async () => {
  for (const engine of ["google_video", "google_shorts"]) {
    const r = await browserSearch(fakeSvc("<html><body><div id='rso'></div></body></html>"), { engine, query: "x", maxResults: 10 });
    assert.equal(r.ok, false, engine);
    assert.equal(r.code, "empty-serp", engine);
  }
});

// ── R8 选择层接线 ────────────────────────────────────────────────────────
test("R8：network=global 的 video / shorts 格首选谷歌垂直档；需要代理出口；PREFERRED_SOURCES 与 ENGINE_TAGS 同源", () => {
  assert.deepEqual(PREFERRED_SOURCES.video.global.map((e) => e.engine), ["google_video_browser"]);
  assert.deepEqual(PREFERRED_SOURCES.shorts.global.map((e) => e.engine), ["google_shorts_browser"]);
  for (const [slot, id] of [["video", "google_video_browser"], ["shorts", "google_shorts_browser"]]) {
    const src = PREFERRED_SOURCES[slot].global[0];
    assert.equal(src.captchaRisk, ENGINE_TAGS[id].captcha);
    assert.equal(src.latencyMs, null, "未采样时延写 null，不编数字");
    assert.ok(src.evidence.length >= 8);
    assert.deepEqual(resolveSelection({ slots: [slot], network: "global" }, { hasProxy: true }).chain, [id]);
    const noProxy = resolveSelection({ slots: [slot], network: "global" }, { hasProxy: false });
    assert.deepEqual(noProxy.chain, []);
    assert.deepEqual(noProxy.excluded.map((x) => [x.engine, x.reason]), [[id, "egress-unavailable"]]);
    // cn / auto 不会把 global 的谷歌垂直档混进来
    assert.ok(!resolveSelection({ slots: [slot], network: "cn" }, { hasProxy: true }).chain.includes(id));
  }
  // auto 两地区：cn 视频档在前、谷歌视频在 global 段最后
  const autoVideo = resolveSelection({ slots: ["video"], network: "auto" }, { hasProxy: true }).chain;
  assert.deepEqual(autoVideo.slice(0, 4), ["sogou-video", "bilibili", "so360_video_browser", "baidu_video_browser"]);
  assert.equal(autoVideo.at(-1), "google_video_browser");
  // 显式点名但没选地区：仍可点名（strict 路径由 provider 守）；禁用它 → 从 chain 移除并写明 disabled
  const off = resolveSelection({ slots: ["shorts"], network: "global" }, { hasProxy: true, disabledEngines: ["google_shorts_browser"] });
  assert.deepEqual(off.chain, []);
  assert.deepEqual(off.excluded.map((x) => [x.engine, x.reason]), [["google_shorts_browser", "disabled"]]);
  // 浏览器门控关闭 → browser-tier-unavailable
  const gated = resolveSelection({ slots: ["video"], network: "global" }, { hasProxy: true, browserTierOpen: false, gateReason: "browser tier is off - turn the browser-free switch back on" });
  assert.deepEqual(gated.chain, []);
  assert.equal(gated.excluded[0].reason, "browser-tier-unavailable");
});

// ── 真机 DOM（2026-12-21 三十轮落盘，test/fixtures/engines/vertical-google-shorts-live.html） ──
test("谷歌短视频 · 真机 DOM：8 张 div.WVV5ke 卡 → 标题取 [role=heading] span.Yt787，发布信息取 span.E51IV，不粘时长/日期", async () => {
  // 来源：headless Edge 经本地 HTTP 代理抓 udm=39（q=DeepSeek Harness）；fixture 为保留全部 8 张卡结构的最小化摘录。
  const html = fix("vertical-google-shorts-live.html");
  const res = await searchBrowserProvider("google_shorts", fakeSvc(html, "https://www.google.com/search?q=DeepSeek+Harness&udm=39&hl=en"), "DeepSeek Harness", 20);
  assert.equal(res.sources.length, 8);
  assert.deepEqual(res.sources.map((s) => s.url), [
    "https://www.youtube.com/shorts/gX1OJgyfUno",
    "https://www.youtube.com/shorts/t5MXez55q5s",
    "https://www.youtube.com/shorts/HwPqxXuw-5o",
    "https://www.youtube.com/shorts/-fF1ufNJoho",
    "https://www.youtube.com/shorts/6l-CQozYaEo",
    "https://www.youtube.com/shorts/sG-Rqe90brM",
    "https://www.youtube.com/shorts/zPGEGcW-gRM",
    "https://www.youtube.com/shorts/YpBGON0ZKHA",
  ]);
  // 真机整卡 innerText 是「0:57DeepSeek …YouTube · Mehedi HasanMehedi HasanYouTube·20 Dec 2026…」：
  // 标题必须干净（不带时长前缀、不带发布方、不带日期），且必须含查询词。
  for (const s of res.sources) {
    assert.match(s.title, /deepseek|harness|install|setting up/i, `标题与查询无关: ${s.title}`);
    assert.doesNotMatch(s.title, /^\d+:\d+/, `标题粘了时长: ${s.title}`);
    assert.doesNotMatch(s.title, /YouTube|Mehedi|Madme|20 Dec 2026/, `标题粘了来源/作者/日期: ${s.title}`);
    assert.ok(s.title.length >= 10 && s.title.length <= 120, `标题长度异常: ${s.title}`);
    assert.match(s.snippet, /^YouTube · .{2,}/, `发布信息应是「来源 · 作者」: ${s.snippet}`);
    assert.doesNotMatch(s.snippet, /Play on Google|\d{4}/, `发布信息不该带 UI 文案/日期: ${s.snippet}`);
    assert.match(s.url, /^https:\/\/www\.youtube\.com\/shorts\/[A-Za-z0-9_-]{6,}$/);
  }
  assert.equal(res.sources[0].title, "DeepSeek Harness Explained in 50 Seconds (14K+ Plugins)");
  assert.equal(res.sources[0].snippet, "YouTube · Mehedi Hasan");
  assert.equal(res.sources[7].title, "DeepSeek Harness built a new feature into itself");
  assert.equal(res.sources[7].snippet, "YouTube · AI with Surya");
  const raw = JSON.stringify(res);
  assert.ok(!raw.includes("/goto?url"), "真机卡片的 /goto?url=… 壳链不得出现在结果里");
  assert.ok(!raw.includes("YouTube · Mehedi HasanMehedi Hasan"), "重复的发布方文本不得出现");
  // 走公开诊断形状 browserSearch：allCount/visibleCount 一致
  const r = await browserSearch(fakeSvc(html, "https://www.google.com/search?q=x&udm=39&hl=en"), { engine: "google_shorts", query: "DeepSeek Harness", maxResults: 20 });
  assert.equal(r.ok, true);
  assert.equal(r.value.allCount, 8);
  assert.equal(r.value.visibleCount, 8);
});
