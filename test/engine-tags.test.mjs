// 引擎标签矩阵审计（0.24.0 feature.1 · task_1.5）
// 钉死 spec/checklist 的 Must Pass 前 6 条：覆盖闭合、枚举闭集、browser-free 集合
// 逐字相等、network=cn ⊇ 两张 egress 硬闸表、FREE_ENGINES ⊆ billing=free、
// 客户端 ENGINES（去 auto/multi）= host ALL_ENGINES。
// 客户端表按 proxy-panel-audit 的先例走源码级抽取（client.js 只导出 apply/inject）。
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const host = await import("../lib/index.js");
const {
  ALL_ENGINES, FREE_ENGINES, BROWSER_TIER_ENGINES,
  NEVER_PROXY_ENGINES, NEVER_PROXY_BROWSER_ENGINES,
  TAG_AXES, ENGINE_TAGS, tagsForEngine, filterEnginesByTags, tagCounts, axisTagValue,
} = host;

// 从 src/client/ui.ts 抽 ENGINES 表的 id 列表（与 ui.ts 声明顺序一致）。
const uiSrc = readFileSync(path.join(here, "..", "src", "client", "ui.ts"), "utf8");
const start = uiSrc.indexOf("export const ENGINES = [");
assert.ok(start >= 0, "找不到 ui.ts 的 ENGINES 表");
const close = uiSrc.indexOf("\n];", start);
assert.ok(close > start, "ENGINES 表没有闭合");
const clientIds = [...uiSrc.slice(start, close).matchAll(/\{ id: "([^"]+)"/g)].map((m) => m[1]);

test("§1 标签覆盖：ENGINE_TAGS 恰好覆盖 ALL_ENGINES，无多无缺", () => {
  const declared = [...new Set(ALL_ENGINES)];
  const keyed = Object.keys(ENGINE_TAGS);
  assert.deepEqual([...keyed].sort(), [...declared].sort());
  // 2026-12-04：+google_hk_browser → 56 条（48 HTTP 档 + 9 浏览器档？实为 47+9）。改表必须同步改这里。
  // 2026-12-05：+8（0.40.0 外源对齐档）→ 64 条。改表必须同步改这里。
  // 2026-12-03：+1（0.40.0 垂直档 sogou-video）→ 65 条。
  // 2026-12-03：+4（0.40.0 Phase 3b wiki/dev 档 wikipedia/stackoverflow/csdn/so_51cto）→ 69 条。
  // 0.41.85：+6（2026-12-21 真机复验解锁的国内垂直浏览器档）→ 76 条。改表必须同步改这里。
  // 0.41.88（task_4.11）：+2（谷歌视频 / 短视频垂直浏览器档）→ 78 条。
  // 0.41.89：+1（google_image_browser）→ 79 条。
  // 0.41.90：+1（google_news_browser）→ 80 条。
  // 0.41.94：+1（deepseek-image）→ 81 条。
  assert.equal(keyed.length, 81, "引擎矩阵应恰好 81 条（0.41.90 的 80 + 0.41.94 deepseek-image 1）");
});

test("§2 枚举闭合：四轴取值全部落在闭集内，每条 evidence 非空", () => {
  for (const axis of TAG_AXES) {
    for (const [id, tags] of Object.entries(ENGINE_TAGS)) {
      const value = axisTagValue(tags, axis.id);
      assert.ok(value !== undefined && axis.values.includes(value), `${id} 的 ${axis.id}=${value} 不在闭集 ${axis.values.join("|")}`);
    }
  }
  assert.deepEqual(TAG_AXES.map((a) => a.id), ["browser", "billing", "network", "captcha", "slot"], "轴顺序即 UI 顺序，不得漂移（slot 为 0.40.0 追加，排在最后）");
  for (const [id, tags] of Object.entries(ENGINE_TAGS)) {
    assert.ok(typeof tags.evidence === "string" && tags.evidence.length >= 4, `${id} 缺 evidence 判定依据`);
  }
});

test("§3 browser-free 集合 === BROWSER_TIER_ENGINES（逐字相等）", () => {
  const flagged = Object.entries(ENGINE_TAGS).filter(([, t]) => t.browser === "browser-free").map(([id]) => id);
  assert.deepEqual(flagged, [...BROWSER_TIER_ENGINES]);
});

test("§4 network=cn ⊇ NEVER_PROXY_ENGINES ∪ NEVER_PROXY_BROWSER_ENGINES", () => {
  const cn = Object.entries(ENGINE_TAGS).filter(([, t]) => t.network === "cn").map(([id]) => id);
  for (const id of [...NEVER_PROXY_ENGINES, ...NEVER_PROXY_BROWSER_ENGINES]) {
    assert.ok(cn.includes(id), `${id} 在 egress 硬闸表里但 network 不是 cn`);
  }
});

test("§5 FREE_ENGINES ⊆ billing=free（免 key 引擎不漏标）", () => {
  for (const id of FREE_ENGINES) {
    assert.equal(ENGINE_TAGS[id]?.billing, "free", `${id} 在 FREE_ENGINES 但 billing 不是 free`);
  }
});

test("§6 客户端 ENGINES（去 auto/multi）= host ALL_ENGINES", () => {
  const ids = clientIds.filter((id) => id !== "auto" && id !== "multi");
  assert.equal(new Set(ids).size, ids.length, "客户端表有重复 id");
  assert.deepEqual([...ids].sort(), [...new Set(ALL_ENGINES)].sort());
  // 2026-12-05：+8 外源对齐档 → 64；2026-12-03：+sogou-video → 65；+Phase 3b 4 档 → 69。这个数字必须跟着 ALL_ENGINES 走。
  // 0.41.94：+deepseek-image → 81。
  assert.equal(ids.length, 81);
});

test("§7 纯函数行为：tagsForEngine / filterEnginesByTags / tagCounts", () => {
  assert.equal(tagsForEngine("sogou_browser").browser, "browser-free");
  assert.equal(tagsForEngine("bing").network, "cn");
  // 未知 id 安全壳不抛
  assert.equal(tagsForEngine("nope").browser, "no-browser");
  // 轴内 OR + 跨轴 AND（billing=free 是 FREE_ENGINES 的超集：宿主表缺
  // so360-baike/image/news 三个免 key 子档，0.23.0 既存缺口，改表碰语义红线，
  // 本计划只记录不动；checklist 定的是 ⊆ 方向）
  const list = ALL_ENGINES.map((id) => ({ id }));
  const freeHits = filterEnginesByTags(list, { billing: ["free"] }).map((e) => e.id);
  assert.ok(freeHits.length >= FREE_ENGINES.length);
  for (const id of FREE_ENGINES) assert.ok(freeHits.includes(id), `${id} 应在 billing=free 命中集`);
  const andHit = filterEnginesByTags(list, { billing: ["free"], browser: ["browser-free"] });
  assert.deepEqual(andHit.map((e) => e.id), BROWSER_TIER_ENGINES.filter((id) => FREE_ENGINES.includes(id)));
  // 空 filter = 全量
  assert.equal(filterEnginesByTags(list, {}).length, list.length);
  // 计数总和 = 列表长度（每轴每值）
  const counts = tagCounts(list);
  for (const axis of TAG_AXES) {
    const sum = axis.values.reduce((acc, v) => acc + counts[axis.id][v], 0);
    assert.equal(sum, list.length, `${axis.id} 轴计数和应为 ${list.length}`);
  }
});

// 0.40.0：第五轴 slot（结果槽）。垂直档必须显式声明，其余缺省 web。
test("§8 slot 轴：垂直档显式声明，其余缺省 web，闭集内", () => {
  const declared = Object.entries(ENGINE_TAGS).filter(([, t]) => t.slot !== undefined).map(([id]) => id).sort();
  assert.deepEqual(declared, ["baidu_baike_browser", "baidu_image_browser", "baidu_news_browser", "baidu_video_browser", "bilibili", "csdn", "deepseek-image", "google_image_browser", "google_news_browser", "google_shorts_browser", "google_video_browser", "googlenews", "so360-baike", "so360-image", "so360-news", "so360_video_browser", "so_51cto", "sogou-video", "sogou_news_browser", "stackoverflow", "wikipedia"], "垂直档清单漂移");
  assert.equal(axisTagValue(ENGINE_TAGS["deepseek-image"], "slot"), "image");
  assert.equal(ENGINE_TAGS["deepseek-image"].billing, "paid");
  assert.equal(ENGINE_TAGS["deepseek-image"].network, "cn");
  assert.equal(ENGINE_TAGS["deepseek-image"].browser, "no-browser");
  assert.equal(axisTagValue(ENGINE_TAGS["so360-news"], "slot"), "news");
  assert.equal(axisTagValue(ENGINE_TAGS["so360-image"], "slot"), "image");
  assert.equal(axisTagValue(ENGINE_TAGS["so360-baike"], "slot"), "baike");
  assert.equal(axisTagValue(ENGINE_TAGS["googlenews"], "slot"), "news");
  assert.equal(axisTagValue(ENGINE_TAGS["bilibili"], "slot"), "video");
  assert.equal(axisTagValue(ENGINE_TAGS["sogou-video"], "slot"), "video");
  // 0.40.0 · Phase 3b：wiki 与 baike 不混（R4）；dev 三档独立
  assert.equal(axisTagValue(ENGINE_TAGS["wikipedia"], "slot"), "wiki");
  assert.equal(axisTagValue(ENGINE_TAGS["csdn"], "slot"), "dev");
  assert.equal(axisTagValue(ENGINE_TAGS["stackoverflow"], "slot"), "dev");
  assert.equal(axisTagValue(ENGINE_TAGS["so_51cto"], "slot"), "dev");
  assert.equal(axisTagValue(ENGINE_TAGS["bing"], "slot"), "web", "未声明 slot = web");
  const slotAxis = TAG_AXES.find((a) => a.id === "slot");
  assert.deepEqual(slotAxis.values, ["web", "news", "baike", "wiki", "image", "video", "shorts", "dev"]);
  const list = ALL_ENGINES.map((id) => ({ id }));
  // 0.41.94：image 槽候选（标签过滤面）——deepseek-image 在表中，但默认首选/自动链不得带它（slot-network/slot-order 守）。
  assert.deepEqual(filterEnginesByTags(list, { slot: ["image"] }).map((e) => e.id).sort(), ["baidu_image_browser", "deepseek-image", "google_image_browser", "so360-image"]);
  assert.deepEqual(filterEnginesByTags(list, { slot: ["news"] }).map((e) => e.id).sort(), ["baidu_news_browser", "google_news_browser", "googlenews", "so360-news", "sogou_news_browser"]);
  assert.deepEqual(filterEnginesByTags(list, { slot: ["video"] }).map((e) => e.id).sort(), ["baidu_video_browser", "bilibili", "google_video_browser", "so360_video_browser", "sogou-video"]);
  assert.deepEqual(filterEnginesByTags(list, { slot: ["shorts"] }).map((e) => e.id), ["google_shorts_browser"]);
  assert.deepEqual(filterEnginesByTags(list, { slot: ["wiki"] }).map((e) => e.id), ["wikipedia"]);
  assert.deepEqual(filterEnginesByTags(list, { slot: ["dev"] }).map((e) => e.id).sort(), ["csdn", "so_51cto", "stackoverflow"]);
  // 跨轴 AND：slot=news ∧ network=cn → so360-news（HTTP）+ 百度资讯/搜狗资讯（浏览器垂直档）
  assert.deepEqual(filterEnginesByTags(list, { slot: ["news"], network: ["cn"] }).map((e) => e.id), ["so360-news", "baidu_news_browser", "sogou_news_browser"]);
  // slot=dev ∧ network=cn → csdn + so_51cto（stackoverflow 是 global）
  assert.deepEqual(filterEnginesByTags(list, { slot: ["dev"], network: ["cn"] }).map((e) => e.id).sort(), ["csdn", "so_51cto"]);
});
