// 0.41.89（2026-12-21 七十九轮）：+ 谷歌图片 udm=2（真机落盘 udm2.html → data-lpage 即源页 URL）；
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
    google_image_browser: { key: "google_image", slot: "image" },
    // 0.41.90（task_4.11 · 真机落盘 tbm=nws + resolveLinks）
    google_news_browser: { key: "google_news", slot: "news" },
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

test("出口档位：谷歌视频/短视频/图片属外网档（默认 proxy + 有头），不在国内硬闸里", () => {
  for (const id of ["google_video_browser", "google_shorts_browser", "google_image_browser", "google_news_browser"]) {
    assert.ok(OFFSHORE_BROWSER_ENGINES.includes(id), `${id} 应在 OFFSHORE_BROWSER_ENGINES`);
    assert.ok(!NEVER_PROXY_BROWSER_ENGINES.includes(id), `${id} 不应在硬闸直连表`);
    const cfg = { browserProxy: "http://127.0.0.1:7890" };
    assert.deepEqual(resolveBrowserEgress(cfg, id), { slotKey: "proxy", proxy: "http://127.0.0.1:7890", headless: "headed" });
    // 地区=出口：cn 语义强制直连；global 语义无代理候选 → 由咽喉报 egress-unavailable，不落直连
    assert.equal(resolveBrowserEgress({ ...cfg, regionEgress: "direct" }, id).slotKey, "direct");
    assert.equal(resolveBrowserEgress({ ...cfg, regionEgress: "proxy" }, id).slotKey, "proxy");
  }
});

test("SLOT_SERP.google：news / video / shorts / image 均升为 ready+E1 且有 rowSpec；extract 挂上自定义抽取器", () => {
  for (const [slot, id, udm] of [["news", "google_news_browser", "tbm=nws"], ["video", "google_video_browser", "udm=vids"], ["shorts", "google_shorts_browser", "udm=39"], ["image", "google_image_browser", "udm=2"]]) {
    const spec = SLOT_SERP.google[slot];
    assert.equal(spec.status, "ready", slot);
    assert.equal(spec.evidence, "E1", slot);
    assert.equal(spec.engineId, id, slot);
    assert.ok(spec.rowSpec && spec.rowSpec.row, `${slot} 缺 rowSpec`);
    assert.equal(typeof spec.extract, "function", `${slot} 缺 extract`);
    assert.match(buildSlotUrl("google", slot, "猫"), new RegExp(udm));
    assert.ok(buildSlotUrl("google", slot, "猫").includes(encodeURIComponent("猫")));
    assert.match(buildSlotUrl("google", slot, "x", 2), /start=10/);
    assert.ok(spec.note && /findings|二轮|真机|落盘/.test(spec.note), "note 必须写明证据来源（findings/真机）");
    if (slot === "video") assert.match(spec.note, /未重新真机抓 DOM|未取得真机 DOM/, "视频档 note 必须如实写明尚未真机复抓");
    if (slot === "shorts") assert.match(spec.note, /真机校准/, "短视频档 note 记录三十轮真机校准");
    if (slot === "news") {
      assert.equal(spec.resolveLinks, true, "资讯真链只能靠 resolveLinks 逐条跟随 /goto 壳");
      assert.equal(spec.resolveLinksDefault, 5);
      assert.equal(spec.rowSpec.url.attr, "href", "资讯档取 a.aJWbwf 的 href 壳，再由 resolveLinks 跟随");
      assert.match(spec.note, /10 张/);
      assert.match(spec.note, /resolveLinks/);
      assert.match(spec.note, /302/);
    }
    if (slot === "image") {
      assert.equal(spec.rowSpec.url.attr, "data-lpage", "图片档取卡片 data-lpage 源页属性");
      assert.match(spec.note, /100 张 div\.vEWxFf/);
      assert.match(spec.note, /\/goto/, "note 说明 a[href] 是 /goto 壳、不取壳");
    }
  }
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

// ── 谷歌图片 udm=2（2026-12-21 七十九轮真机落盘：evidence/2026-12-21/img-probe/udm2.html） ──────────
// 真机证据：headless Edge 经本地 HTTP 代理 30987 抓 udm=2&hl=en（q=DeepSeek Harness，2,078,207 字节）→
//   100 张 div.vEWxFf[data-docid][data-lpage]；data-lpage 100/100 为绝对 http(s)、0 个 google 域；
//   img.HsbbGb[alt] 100/100 非空；缩略图 src 只有 12/100 是 https，其余 data: 占位；a[href] 是 /goto 壳。
// fixture vertical-google-image.html = 该页前 14 张卡的原始 outerHTML（未改属性）。
test("谷歌图片 · 真机落盘 DOM：14 张 div.vEWxFf → 13 条唯一源页；url=data-lpage、title=img.HsbbGb[alt]、壳不外泄", async () => {
  const html = fix("vertical-google-image.html");
  const res = await searchBrowserProvider("google_image", fakeSvc(html, "https://www.google.com/search?q=DeepSeek+Harness&udm=2&hl=en"), "DeepSeek Harness", 20);
  assert.equal(res.sources.length, 13, "14 张卡里 deepseek.com 源页重复 1 次 → 去重后 13 条");
  assert.deepEqual(res.sources.slice(0, 4), [
    { url: "https://www.deepseek.com/en/harness/", title: "DeepSeek Harness | Explore the limits of intelligence" },
    { url: "https://www.aiposthub.com/en/what-is-deepseek-harness-a-look-at-the-v0-1-open-source-ai-agent-workbench-features-installation-and-risks-en-ffb022/", title: "What Is DeepSeek Harness? v0.1 Features, Installation, and Risks" },
    { url: "https://signoz.io/docs/dashboards/dashboard-templates/deepseek-harness-dashboard/", title: "DeepSeek Harness OpenTelemetry Dashboard | SigNoz Docs" },
    { url: "https://muhammadhuzaifa.pro/deepseek-harness-explained-the-open-source-agent-framework", title: "DeepSeek Harness Explained, the Open Source Agent Framework" },
  ]);
  for (const s of res.sources) {
    assert.match(s.url, /^https:\/\//);
    assert.doesNotMatch(s.url, /(^|\.)google\./);
    assert.doesNotMatch(s.url, /\/goto\?|\/url\?/);
    assert.doesNotMatch(s.url, /^data:/);
    assert.ok(s.title && s.title.length >= 4 && s.title.length <= 200);
    assert.equal(s.snippet, undefined, "真机图片卡没有可用的发布方文本，不编 snippet");
  }
  assert.equal(new Set(res.sources.map((s) => s.url)).size, 13, "同源页多图只保留首条");
  const raw = JSON.stringify(res);
  assert.ok(!raw.includes("/goto?url"), "跳转壳不得出现在结果里");
  assert.ok(!raw.includes("data:image"), "data: 懒加载占位图不得当结果/缩略图输出");
});

test("谷歌图片：边界——google 自域 data-lpage / 非绝对 URL / 空 alt / 缺 data-lpage 全被丢弃；href 的 /goto 壳永不当来源", () => {
  const synthetic = `<html><body>
    <div class="vEWxFf" data-lpage="https://example.com/a"><img class="HsbbGb" alt="  Keep   me "></div>
    <div class="vEWxFf" data-lpage="https://www.google.com/url?q=https://evil.example/"><img class="HsbbGb" alt="google host"></div>
    <div class="vEWxFf" data-lpage="/relative/path"><img class="HsbbGb" alt="relative"></div>
    <div class="vEWxFf" data-lpage="javascript:alert(1)"><img class="HsbbGb" alt="js"></div>
    <div class="vEWxFf" data-lpage="https://example.com/no-alt"><img class="HsbbGb" alt="   "></div>
    <div class="vEWxFf"><img class="HsbbGb" alt="no lpage"></div>
    <div class="vEWxFf" data-lpage="https://example.com/a"><img class="HsbbGb" alt="dup"></div>
    <a href="/goto?url=CAESXwHEIkXX">goto shell</a>
  </body></html>`;
  const rows = SERP_ENGINES.google_image.extract(synthetic);
  assert.deepEqual(rows, [{ url: "https://example.com/a", kind: "web", title: "Keep me" }]);
  assert.equal(SERP_ENGINES.google_image.extract("").length, 0);
});

test("谷歌图片：buildUrl 走 udm=2&hl=en；browserSearch 用该入口抓取并把 13 条源页全部呈现；无卡 → empty-serp", async () => {
  assert.equal(SERP_ENGINES.google_image.buildUrl("DeepSeek Harness", 1), "https://www.google.com/search?q=DeepSeek%20Harness&udm=2&hl=en");
  assert.equal(SERP_ENGINES.google_image.buildUrl("x", 2), "https://www.google.com/search?q=x&udm=2&hl=en&start=10");
  const seen = [];
  const html = fix("vertical-google-image.html");
  const svc = {
    async fetchRenderedHtml(req) {
      seen.push(req.url);
      return { ok: true, url: req.url, finalUrl: req.url, statusCode: 200, html };
    },
  };
  const r = await browserSearch(svc, { engine: "google_image", query: "DeepSeek Harness", maxResults: 20 });
  assert.equal(r.ok, true);
  assert.equal(r.value.allCount, 13);
  assert.equal(r.value.visibleCount, 13);
  assert.equal(r.value.sources.length, 13);
  assert.equal(seen.length, 1, "只发一次抓取：不逐张点开预览");
  assert.match(seen[0], /[?&]udm=2(&|$)/);
  const blank = await browserSearch(fakeSvc("<html><body><div id='rso'></div></body></html>"), { engine: "google_image", query: "x", maxResults: 10 });
  assert.equal(blank.ok, false);
  assert.equal(blank.code, "empty-serp");
});

test("R8：image·global 首选 google_image_browser，需要代理出口；auto 时国内两档在前、谷歌图片在 global 段最后", () => {
  assert.deepEqual(PREFERRED_SOURCES.image.global.map((e) => e.engine), ["google_image_browser"]);
  const src = PREFERRED_SOURCES.image.global[0];
  assert.equal(src.captchaRisk, ENGINE_TAGS.google_image_browser.captcha);
  assert.equal(src.captchaRisk, "high");
  assert.equal(src.latencyMs, null, "未采样时延写 null，不编数字");
  assert.ok(src.evidence.length >= 8);
  assert.equal(ENGINE_TAGS.google_image_browser.slot, "image");
  assert.equal(ENGINE_TAGS.google_image_browser.network, "global");
  assert.equal(ENGINE_TAGS.google_image_browser.browser, "browser-free");
  assert.equal(ENGINE_TAGS.google_image_browser.billing, "free");
  assert.deepEqual(resolveSelection({ slots: ["image"], network: "global" }, { hasProxy: true }).chain, ["google_image_browser"]);
  const noProxy = resolveSelection({ slots: ["image"], network: "global" }, { hasProxy: false });
  assert.deepEqual(noProxy.chain, []);
  assert.deepEqual(noProxy.excluded.map((x) => [x.engine, x.reason]), [["google_image_browser", "egress-unavailable"]]);
  assert.deepEqual(noProxy.notes, [], "不再是『未注册』缺口");
  assert.ok(!resolveSelection({ slots: ["image"], network: "cn" }, { hasProxy: true }).chain.includes("google_image_browser"));
  const autoImage = resolveSelection({ slots: ["image"], network: "auto" }, { hasProxy: true }).chain;
  assert.deepEqual(autoImage.slice(0, 2), ["so360-image", "baidu_image_browser"]);
  assert.equal(autoImage.at(-1), "google_image_browser");
});

// ── 谷歌资讯 tbm=nws（2026-12-21 八十一轮真机落盘 + 同出口 302 归因） ────────────────────────
const NEWS_TITLES = [
  "DeepSeek Harness Goes Open Source: Breaking Agents into Swappable Plugins, Aiming for AI Self-Evolution",
  "DeepSeek Harness adds messaging app support for assigning AI tasks",
  "DeepSeek Harness Releases DAU Data for First Time, Topping 1.5 Million",
];

test("谷歌资讯 · 真机落盘 DOM：10 张结果卡 → 10 条绝对化 /goto 壳地址 + 标题/来源·时间·摘录；About 锚不是结果", () => {
  const html = fix("vertical-google-news.html");
  const rows = SERP_ENGINES.google_news.extract(html);
  assert.equal(rows.length, 10, "10 张 div[data-news-cluster-id][data-news-doc-id]；第 11 个 a[href*=\"/goto\"] 是 About 锚，排除");
  assert.deepEqual(rows.slice(0, 3).map((r) => r.title), NEWS_TITLES);
  for (const r of rows) {
    assert.match(r.url, /^https:\/\/www\.google\.com\/goto\?url=CAES[A-Za-z0-9_-]+_FIXTURE_\d+&gsessionid=FIXTURE_SESSION$/, "相对 href 必须绝对化成可跟随的壳地址");
    assert.equal(r.kind, "web");
    assert.ok(r.snippet && r.snippet.length > 10, "snippet 带来源/时间/摘录");
  }
  assert.equal(new Set(rows.map((r) => r.url)).size, 10, "10 条壳地址互不重复");
  assert.equal(rows[0].snippet.startsWith("finance.biggo.com · 1 day ago — DeepSeek officially"), true);
  assert.equal(rows[1].snippet.startsWith("TechNode · 1 week ago — DeepSeek has released"), true);
  assert.ok(!JSON.stringify(rows).includes("About"), "About 锚不进结果");
  assert.equal(rows[0].snippet.includes(NEWS_TITLES[0]), false, "摘录里不重复标题");
});

test("谷歌资讯：边界——非谷歌/无密文/无标题/相对噪声全丢弃，重复壳去重；extract 空串 → []", () => {
  const synthetic = `<div data-news-cluster-id="1" data-news-doc-id="a"><a class="aJWbwf" href="https://evil.example/article"></a><div class="n0jPhd">evil link</div></div>` +
    `<div data-news-cluster-id="2" data-news-doc-id="b"><a class="aJWbwf" href="/goto?gsessionid=x"></a><div class="n0jPhd">no url param</div></div>` +
    `<div data-news-cluster-id="3" data-news-doc-id="c"><a class="aJWbwf" href="/goto?url=CAESKEEP&amp;gsessionid=S"></a><div class="n0jPhd">   </div></div>` +
    `<div data-news-cluster-id="4" data-news-doc-id="d"><a class="aJWbwf" href="/goto?url=CAESGOOD&amp;gsessionid=S"></a><div class="n0jPhd">  Keep   this title </div><div class="MgUUmf">Src</div><div class="n0jPhd">dup</div></div>` +
    `<div data-news-cluster-id="5" data-news-doc-id="e"><a class="aJWbwf" href="/goto?url=CAESGOOD&amp;gsessionid=S"></a><div class="n0jPhd">duplicate shell</div></div>` +
    `<div id="noise"><a class="Fx4vi" href="/goto?url=CAESABOUT&amp;gsessionid=S">About</a></div>`;
  const rows = SERP_ENGINES.google_news.extract(synthetic);
  assert.deepEqual(rows, [{ url: "https://www.google.com/goto?url=CAESGOOD&gsessionid=S", kind: "web", title: "Keep this title", snippet: "Src" }]);
  assert.equal(SERP_ENGINES.google_news.extract("").length, 0);
});

test("谷歌资讯：buildUrl 走 tbm=nws&hl=en；browserSearch 抓一次页面 + resolveLinks 逐条跟随 /goto 壳换成发布方真链（默认 5 条）", async () => {
  const eng = SERP_ENGINES.google_news;
  assert.equal(eng.buildUrl("DeepSeek Harness", 1), "https://www.google.com/search?q=DeepSeek%20Harness&tbm=nws&hl=en");
  assert.equal(eng.buildUrl("x", 2), "https://www.google.com/search?q=x&tbm=nws&hl=en&start=10");
  const html = fix("vertical-google-news.html");
  const rows = eng.extract(html);
  const map = new Map(rows.map((r, i) => [r.url, `https://pub${i}.example/go/deepseek-harness-${i}`]));
  const fetched = [];
  const resolved = [];
  const svc = {
    async fetchRenderedHtml(req) { fetched.push(req.url); return { ok: true, url: req.url, finalUrl: req.url, statusCode: 200, html }; },
    async resolveUrl(req) { resolved.push(req.url); const u = map.get(req.url); return u ? { ok: true, url: u } : { ok: false, error: { code: "no-redirect", message: "stuck" } }; },
  };
  const r = await browserSearch(svc, { engine: "google_news", query: "DeepSeek Harness", maxResults: 10 });
  assert.equal(r.ok, true);
  assert.equal(fetched.length, 1, "只抓一次 SERP，不逐条重抓搜索页");
  assert.match(fetched[0], /[?&]tbm=nws(&|$)/);
  assert.equal(resolved.length, 5, "resolveLinksDefault=5：默认只展开前 5 条，有界");
  assert.deepEqual(resolved, rows.slice(0, 5).map((x) => x.url));
  assert.equal(r.value.sources.length, 5, "未展开的 5 条不冒充真链，也不交出壳");
  assert.deepEqual(r.value.sources.map((s) => s.url), rows.slice(0, 5).map((x) => map.get(x.url)));
  assert.deepEqual(r.value.sources.slice(0, 3).map((s) => s.title), NEWS_TITLES);
  for (const s of r.value.sources) {
    assert.match(s.url, /^https:\/\/pub\d\.example\//);
    assert.doesNotMatch(s.url, /google\.com\/goto|\/url\?/);
  }
  assert.ok(!JSON.stringify(r.value.sources).includes("/goto?url="), "壳地址不得出现在返回结果里（notes 只解释 /goto 壳机制）");
});

test("谷歌资讯：解不出的壳行丢弃（含落回 google.com 搜索页的“假解析”）；全部失败报 resolve-failed，绝不退回壳", async () => {
  const html = fix("vertical-google-news.html");
  const rows = SERP_ENGINES.google_news.extract(html);
  const good = rows[1].url;
  const googleLanding = rows[2].url;
  const svc = {
    async fetchRenderedHtml(req) { return { ok: true, url: req.url, finalUrl: req.url, statusCode: 200, html }; },
    async resolveUrl(req) {
      if (req.url === good) return { ok: true, url: "https://www.technode.com/2026/12/20/deepseek-harness-messaging/" };
      if (req.url === googleLanding) return { ok: true, url: "https://www.google.com/search?q=DeepSeek+Harness&tbm=nws" };
      return { ok: false, error: { code: "no-redirect", message: "still on google.com/goto" } };
    },
  };
  const r = await browserSearch(svc, { engine: "google_news", query: "DeepSeek Harness", maxResults: 10 });
  assert.equal(r.ok, true);
  assert.deepEqual(r.value.sources.map((s) => s.url), ["https://www.technode.com/2026/12/20/deepseek-harness-messaging/"]);
  assert.equal(r.value.sources[0].title, NEWS_TITLES[1]);
  assert.ok(!JSON.stringify(r.value.sources).includes("/goto?url="), "失败行被丢弃，壳不进入结果");
  const bad = await browserSearch({ ...svc, async resolveUrl() { return { ok: false, error: { code: "bot-wall", message: "challenge" } }; } }, { engine: "google_news", query: "x", maxResults: 10 });
  assert.equal(bad.ok, false);
  assert.equal(bad.code, "resolve-failed");
  assert.match(bad.message, /extracted 10 result card\(s\) but resolved 0/);
});

test("R8：news·global 仍以 googlenews 打头、google_news_browser 第二顺位；两者都需代理出口；auto 时国内三档在前、谷歌两档在后", () => {
  assert.deepEqual(PREFERRED_SOURCES.news.global.map((e) => e.engine), ["googlenews", "google_news_browser"]);
  const src = PREFERRED_SOURCES.news.global[1];
  assert.equal(src.captchaRisk, ENGINE_TAGS.google_news_browser.captcha);
  assert.equal(src.captchaRisk, "high");
  assert.equal(src.latencyMs, null, "未采样时延写 null，不编数字");
  assert.match(src.evidence, /tbm=nws/);
  assert.equal(ENGINE_TAGS.google_news_browser.slot, "news");
  assert.equal(ENGINE_TAGS.google_news_browser.network, "global");
  assert.equal(ENGINE_TAGS.google_news_browser.browser, "browser-free");
  assert.equal(ENGINE_TAGS.google_news_browser.billing, "free");
  assert.deepEqual(resolveSelection({ slots: ["news"], network: "global" }, { hasProxy: true }).chain, ["googlenews", "google_news_browser"]);
  const noProxy = resolveSelection({ slots: ["news"], network: "global" }, { hasProxy: false });
  assert.deepEqual(noProxy.chain, []);
  assert.deepEqual(noProxy.excluded.map((x) => [x.engine, x.reason]), [["googlenews", "egress-unavailable"], ["google_news_browser", "egress-unavailable"]]);
  assert.deepEqual(noProxy.notes, [], "不再是『未注册』缺口");
  const cn = resolveSelection({ slots: ["news"], network: "cn" }, { hasProxy: true });
  assert.ok(!cn.chain.includes("google_news_browser"), "global 档不混入 cn 选择");
  const auto = resolveSelection({ slots: ["news"], network: "auto" }, { hasProxy: true }).chain;
  assert.deepEqual(auto, ["so360-news", "sogou_news_browser", "baidu_news_browser", "googlenews", "google_news_browser"]);
});
