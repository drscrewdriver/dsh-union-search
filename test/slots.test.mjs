// 结果槽（slot）轴审计（0.40.0 · union-search-verticals task_2.6）
// 钉死 spec §1/§5：slot 是 8 值闭集、缺省 web、baike 与 wiki 不混、每槽计数与矩阵一致。
// 读 lib 产物（与 engine-tags 同源），须先 pnpm run build。
import { test } from "node:test";
import assert from "node:assert/strict";

const host = await import("../lib/index.js");
const {
  ALL_ENGINES, ENGINE_TAGS, TAG_AXES,
  SLOT_ORDER, SLOT_DEFAULT, SLOT_LABELS, slotOf, filterEnginesBySlot, slotCounts, axisTagValue,
} = host;

test("slot 轴存在于五轴闭集且排最后", () => {
  assert.deepEqual(TAG_AXES.map((a) => a.id), ["browser", "billing", "network", "captcha", "slot"]);
});

test("SLOT_ORDER 是 8 值闭集", () => {
  assert.deepEqual(SLOT_ORDER, ["web", "news", "baike", "wiki", "image", "video", "shorts", "dev"]);
  assert.equal(SLOT_DEFAULT, "web");
});

test("SLOT_LABELS 覆盖每个槽值", () => {
  for (const s of SLOT_ORDER) assert.ok(typeof SLOT_LABELS[s] === "string" && SLOT_LABELS[s].length, `缺 ${s} 标签`);
});

test("缺省槽：未声明 slot 的引擎 slotOf=web", () => {
  const undeclared = Object.keys(ENGINE_TAGS).filter((id) => ENGINE_TAGS[id].slot === undefined);
  assert.ok(undeclared.length >= 50, "绝大多数引擎应缺省 web");
  for (const id of undeclared) assert.equal(slotOf(id), "web", `${id} 缺省应为 web`);
  // 未知 id 安全壳
  assert.equal(slotOf("nope_not_an_engine"), SLOT_DEFAULT);
});

test("显式垂直档落在闭集内", () => {
  for (const [id, t] of Object.entries(ENGINE_TAGS)) {
    if (t.slot !== undefined) assert.ok(SLOT_ORDER.includes(t.slot), `${id} 的 slot=${t.slot} 不在闭集`);
  }
});

test("baike 与 wiki 不混：so360-baike=baike，wikipedia=wiki（wiki 档 Phase 3 落地后仍成立）", () => {
  assert.equal(slotOf("so360-baike"), "baike");
  // 若 wikipedia 引擎已登记，其槽必须是 wiki 而非 baike
  if (ENGINE_TAGS["wikipedia"]) assert.equal(slotOf("wikipedia"), "wiki");
  const baikeIds = filterEnginesBySlot(ALL_ENGINES.map((id) => ({ id })), ["baike"]).map((e) => e.id);
  const wikiIds = filterEnginesBySlot(ALL_ENGINES.map((id) => ({ id })), ["wiki"]).map((e) => e.id);
  for (const id of baikeIds) assert.ok(!wikiIds.includes(id), `${id} 不能同时属于 baike 与 wiki`);
});

test("slotCounts 每槽计数与 ENGINE_TAGS 逐条一致，且和为矩阵条数", () => {
  const list = ALL_ENGINES.map((id) => ({ id }));
  const counts = slotCounts(list);
  let sum = 0;
  for (const s of SLOT_ORDER) {
    const manual = list.filter((e) => slotOf(e.id) === s).length;
    assert.equal(counts[s], manual, `${s} 槽计数漂移`);
    sum += counts[s];
  }
  assert.equal(sum, list.length, "slotCounts 之和应等于 ALL_ENGINES 条数");
});

test("filterEnginesBySlot：轴内 OR、空数组原样返回", () => {
  const list = ALL_ENGINES.map((id) => ({ id }));
  assert.deepEqual(filterEnginesBySlot(list, []).map((e) => e.id), list.map((e) => e.id));
  const news = filterEnginesBySlot(list, ["news"]).map((e) => e.id);
  assert.ok(news.includes("so360-news") && news.includes("googlenews"));
  const two = filterEnginesBySlot(list, ["image", "video"]).map((e) => e.id);
  assert.ok(two.includes("so360-image") && two.includes("bilibili"));
});
