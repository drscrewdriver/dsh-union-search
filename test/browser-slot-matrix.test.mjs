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

test("四家矩阵完备：百度四格 / 搜狗四格 / 360 video / 谷歌 image|video|shorts", () => {
  assert.deepEqual(Object.keys(SLOT_SERP.baidu).sort(), ["baike", "image", "news", "video"]);
  assert.deepEqual(Object.keys(SLOT_SERP.sogou).sort(), ["baike", "image", "news", "video"]);
  assert.deepEqual(Object.keys(SLOT_SERP.so360), ["video"]);
  assert.deepEqual(Object.keys(SLOT_SERP.google).sort(), ["image", "shorts", "video"]);
});

test("sogou video = covered-by-http（sogou-video HTTP 档），不重复建浏览器 live 引擎", () => {
  const sv = SLOT_SERP.sogou.video;
  assert.equal(sv.status, "covered-by-http");
  assert.equal(sv.coveredBy, "sogou-video");
  assert.ok(ALL_ENGINES.includes("sogou-video"), "HTTP 档 sogou-video 应已注册");
  // 浏览器档 id 不应进 ALL_ENGINES（避免幽灵引擎）
  assert.ok(!ALL_ENGINES.includes("baidu_news_browser"), "blocked 浏览器格不应被注册成 live 引擎");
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
