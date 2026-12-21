// 0.40.0 · Phase 4：浏览器垂直槽矩阵骨架 + spec §6 证据门禁回归闸
import { test } from "node:test";
import assert from "node:assert/strict";
const host = await import("../lib/index.js");
const { SLOT_SERP, SERP_SLOTS, buildSlotUrl, listSlotSerp, slotSerpMayHaveSelectors, ALL_ENGINES } = host;

test("SERP_SLOTS 是六值闭集，矩阵每格的 slot ∈ 闭集", () => {
  assert.deepEqual([...SERP_SLOTS], ["news", "baike", "wiki", "image", "video", "shorts", "dev"]);
  for (const spec of listSlotSerp()) {
    assert.ok(SERP_SLOTS.includes(spec.slot), `${spec.engineId} 的 slot=${spec.slot} 不在闭集`);
  }
});

test("R7 / spec §6 硬门禁：非 E1 格禁写选择器（rowSel/titleSel/linkSel 必须为空）", () => {
  for (const spec of listSlotSerp()) {
    const maySelectors = slotSerpMayHaveSelectors(spec);
    assert.equal(maySelectors, spec.evidence === "E1", `${spec.engineId} 判据错`);
    if (!maySelectors) {
      assert.equal(spec.rowSel, undefined, `${spec.engineId} evidence=${spec.evidence} 不该有 rowSel`);
      assert.equal(spec.titleSel, undefined, `${spec.engineId} evidence=${spec.evidence} 不该有 titleSel`);
      assert.equal(spec.linkSel, undefined, `${spec.engineId} evidence=${spec.evidence} 不该有 linkSel`);
    }
    // blocked/pending 格必须有原因说明
    if (spec.status === "blocked" || spec.status === "pending-evidence") {
      assert.ok(typeof spec.blockedReason === "string" && spec.blockedReason.length >= 8, `${spec.engineId} 缺 blockedReason`);
    }
  }
});

test("四家矩阵完备：百度四格 / 搜狗四格 / 360 video / 谷歌 news|image|video|shorts", () => {
  assert.deepEqual(Object.keys(SLOT_SERP.baidu).sort(), ["baike", "image", "news", "video"]);
  assert.deepEqual(Object.keys(SLOT_SERP.sogou).sort(), ["baike", "image", "news", "video"]);
  assert.deepEqual(Object.keys(SLOT_SERP.so360), ["video"]);
  assert.deepEqual(Object.keys(SLOT_SERP.google).sort(), ["image", "news", "shorts", "video"]);
});

test("sogou video = covered-by-http（sogou-video HTTP 档），不重复建浏览器 live 引擎", () => {
  const sv = SLOT_SERP.sogou.video;
  assert.equal(sv.status, "covered-by-http");
  assert.equal(sv.coveredBy, "sogou-video");
  assert.ok(ALL_ENGINES.includes("sogou-video"), "HTTP 档 sogou-video 应已注册");
});

test("0.41.85：2026-12-21 真机 E1 解锁的 6 格已接线为 live 引擎；blocked/pending 格仍不注册", () => {
  // ready 的 6 格（baidu news/baike/image/video、sogou news、so360 video）
  const ready = [
    ["baidu", "news", "baidu_news_browser"], ["baidu", "baike", "baidu_baike_browser"],
    ["baidu", "image", "baidu_image_browser"], ["baidu", "video", "baidu_video_browser"],
    ["sogou", "news", "sogou_news_browser"], ["so360", "video", "so360_video_browser"],
    // 0.41.88（task_4.11）：2026-12-21 二轮 ego 代理出口实测 E1-ready 的谷歌视频/短视频
    ["google", "video", "google_video_browser"], ["google", "shorts", "google_shorts_browser"],
    // 0.41.89：2026-12-21 真机落盘 udm=2（卡上 data-lpage 即源页 URL）
    ["google", "image", "google_image_browser"],
    // 0.41.90：2026-12-21 真机落盘 tbm=nws（/goto 壳由 resolveLinks 逐条跟随）
    ["google", "news", "google_news_browser"],
  ];
  for (const [provider, slot, engineId] of ready) {
    const spec = SLOT_SERP[provider][slot];
    assert.equal(spec.status, "ready", `${engineId} status`);
    assert.equal(spec.evidence, "E1", `${engineId} evidence`);
    assert.ok(spec.buildUrl && spec.buildUrl("x"), `${engineId} 缺 buildUrl`);
    assert.ok(spec.rowSpec && spec.rowSpec.row, `${engineId} 缺 rowSpec`);
    assert.ok(ALL_ENGINES.includes(engineId), `${engineId} 未注册进 ALL_ENGINES`);
    assert.ok(host.BROWSER_PROVIDER_IDS[engineId], `${engineId} 缺 BROWSER_PROVIDER_IDS 映射`);
    assert.ok(host.SERP_ENGINES[host.BROWSER_PROVIDER_IDS[engineId]], `${engineId} 缺可跑的 SERP engine`);
  }
  // 真机仍 blocked/pending 的格：绝不能进 ALL_ENGINES（避免幽灵引擎）
  for (const engineId of ["sogou_baike_browser", "sogou_image_browser", "sogou_video_browser"]) {
    assert.ok(!ALL_ENGINES.includes(engineId), `${engineId} 仍是 blocked/pending，不应被注册成 live 引擎`);
  }
  // 0.41.89：谷歌图片真机落盘 udm=2 —— data-lpage 即源页 URL → ready/E1，走 extractGoogleImageRows
  assert.equal(SLOT_SERP.google.image.status, "ready");
  assert.equal(SLOT_SERP.google.image.evidence, "E1");
  assert.ok(SLOT_SERP.google.image.rowSpec && typeof SLOT_SERP.google.image.extract === "function");
  // 0.41.90：谷歌资讯真机落盘 tbm=nws —— 10 卡 + /goto 壳 → ready/E1，走 extractGoogleNewsRows + resolveLinks
  assert.equal(SLOT_SERP.google.news.status, "ready");
  assert.equal(SLOT_SERP.google.news.evidence, "E1");
  assert.ok(SLOT_SERP.google.news.rowSpec && typeof SLOT_SERP.google.news.extract === "function");
  assert.equal(SLOT_SERP.google.news.resolveLinks, true);
  // so360 video 真入口 = tv.360kan.com（不是 so.com src=video）
  assert.match(SLOT_SERP.so360.video.buildUrl("x"), /^https:\/\/tv\.360kan\.com\/s\?q=/);
  // baidu_video 的壳链必须由 resolveLinks 解析
  assert.equal(host.SERP_ENGINES.baidu_video.resolveLinks, true);
});

test("buildSlotUrl：入口已知格返回正确 URL，墙后未知格返回 null", () => {
  assert.match(buildSlotUrl("google", "image", "猫"), /udm=2/);
  assert.match(buildSlotUrl("google", "video", "猫"), /udm=vids/);
  assert.match(buildSlotUrl("google", "shorts", "猫"), /udm=39/);
  assert.ok(buildSlotUrl("google", "image", "猫").includes(encodeURIComponent("猫")));
  // 分页参数
  assert.match(buildSlotUrl("google", "image", "x", 2), /start=10/);
  // sogou baike 全 404 → 无 buildUrl → null
  assert.equal(buildSlotUrl("sogou", "baike", "x"), null);
  assert.equal(buildSlotUrl("nope", "image", "x"), null);
});

test("谷歌 udm 不串档：image/video/shorts 各用独立参数，不复用 udm=14", () => {
  assert.ok(buildSlotUrl("google", "image", "x").includes("udm=2"));
  assert.ok(buildSlotUrl("google", "video", "x").includes("udm=vids"));
  assert.ok(buildSlotUrl("google", "shorts", "x").includes("udm=39"));
  for (const s of ["image", "video", "shorts"]) {
    assert.ok(!buildSlotUrl("google", s, "x").includes("udm=14"), `${s} 不该复用 web 档 udm=14`);
  }
});
