// 0.24.7：回退优先级列表「拖动排序」的门禁。
// 口径（spec R1-R4）：任意行拖到任意位置（大段上/下移）；跨「启用/禁用」分区一律拒绝（0.24.6 沉底不变量）；
// 拖动与 ↑↓ / Alt+↑↓ 走同一条写口；落盘顺序 = 展示顺序 = 已分区。
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  partitionFallbackOrder,
  moveInPriorityOrder,
  reorderPriorityOrder,
} from "../tools/priority-order.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.join(here, "..");
const read = (rel) => readFileSync(path.join(repoRoot, rel), "utf8");
const ui = read("src/client/ui.ts");
const css = read("src/client/css.ts");

// 固定夹具：启用组 5 个 + 禁用组 2 个
const ORDER = ["bing", "exa", "tavily", "searxng", "keenable", "perplexity", "deepseek-official"];
const DISABLED = ["perplexity", "deepseek-official"];

test("拖动：启用组内大段下移（首行拖到组内末行之后）", () => {
  // 展示序：[bing, exa, tavily, searxng, keenable, perplexity, deepseek-official]
  assert.deepEqual(reorderPriorityOrder(ORDER, "bing", "keenable", DISABLED, false), [
    "exa",
    "tavily",
    "searxng",
    "keenable",
    "bing",
    "perplexity",
    "deepseek-official",
  ]);
});

test("拖动：大段上移（组内末行拖到首行之前）", () => {
  assert.deepEqual(reorderPriorityOrder(ORDER, "keenable", "bing", DISABLED, true), [
    "keenable",
    "bing",
    "exa",
    "tavily",
    "searxng",
    "perplexity",
    "deepseek-official",
  ]);
});

test("拖动：禁用组内同样可大幅移动（不越过启用组）", () => {
  assert.deepEqual(reorderPriorityOrder(ORDER, "deepseek-official", "perplexity", DISABLED, true), [
    "bing",
    "exa",
    "tavily",
    "searxng",
    "keenable",
    "deepseek-official",
    "perplexity",
  ]);
});

test("拖动：before/after 两个落点各自正确", () => {
  const before = reorderPriorityOrder(ORDER, "searxng", "exa", DISABLED, true);
  const after = reorderPriorityOrder(ORDER, "searxng", "exa", DISABLED, false);
  assert.deepEqual(before.slice(0, 4), ["bing", "searxng", "exa", "tavily"]);
  assert.deepEqual(after.slice(0, 4), ["bing", "exa", "searxng", "tavily"]);
  assert.notDeepEqual(before, after);
});

test("拖动：跨启用/禁用分区被拒绝，顺序与内容完全不变", () => {
  // 启用行拖到禁用行之前/之后：拒绝
  assert.deepEqual(reorderPriorityOrder(ORDER, "bing", "perplexity", DISABLED, true), partitionFallbackOrder(ORDER, DISABLED));
  assert.deepEqual(reorderPriorityOrder(ORDER, "bing", "perplexity", DISABLED, false), partitionFallbackOrder(ORDER, DISABLED));
  // 禁用行拖到启用行之前/之后：拒绝
  assert.deepEqual(reorderPriorityOrder(ORDER, "perplexity", "bing", DISABLED, true), partitionFallbackOrder(ORDER, DISABLED));
  assert.deepEqual(reorderPriorityOrder(ORDER, "deepseek-official", "keenable", DISABLED, false), partitionFallbackOrder(ORDER, DISABLED));
});

test("拖动：拖自己 / 未知 id → 返回分区后的原顺序（内容等价、不产生位移）", () => {
  const view = partitionFallbackOrder(ORDER, DISABLED);
  assert.deepEqual(reorderPriorityOrder(ORDER, "exa", "exa", DISABLED, true), view);
  assert.deepEqual(reorderPriorityOrder(ORDER, "nope", "exa", DISABLED, true), view);
  assert.deepEqual(reorderPriorityOrder(ORDER, "exa", "nope", DISABLED, false), view);
});

test("拖动：落盘顺序 == 展示顺序 == 已分区（拖动后不会出现两套真相）", () => {
  const next = reorderPriorityOrder(ORDER, "bing", "keenable", DISABLED, false);
  // 再分区一次应完全一致（幂等）
  assert.deepEqual(partitionFallbackOrder(next, DISABLED), next);
  // 启用组在前、禁用组沉底
  assert.deepEqual(next.slice(-2), ["perplexity", "deepseek-official"]);
  // 与存储序不同：重新启用后按存下来的相对位置回组，用同一个函数回放
  assert.deepEqual(next.slice(0, 5), ["exa", "tavily", "searxng", "keenable", "bing"]);
});

test("拖动：重排后 ↑↓ 与 Alt+↑↓ 仍走同一语义（交叉验证同组边界）", () => {
  const next = reorderPriorityOrder(ORDER, "bing", "tavily", DISABLED, true); // bing 落在 tavily 之前（= exa 之后）
  assert.deepEqual(next.slice(0, 3), ["exa", "bing", "tavily"]);
  // 在重排后的数组上继续换位，跨组仍然不动
  assert.deepEqual(moveInPriorityOrder(next, "keenable", 1, DISABLED), next);
  // 同组内换一位走 Alt 路径
  assert.deepEqual(moveInPriorityOrder(next, "tavily", -1, DISABLED).slice(0, 3), ["exa", "tavily", "bing"]);
});

test("拖动：存储序里禁用项夹在中间（用户截图形态）→ 拖动后必须重分区", () => {
  // 真实现场：禁用项被夹在可用引擎中间（存储序 ≠ 展示序）
  const mixed = ["bing", "perplexity", "exa", "tavily", "deepseek-official", "searxng", "keenable"];
  const view = partitionFallbackOrder(mixed, DISABLED);
  assert.deepEqual(view, ["bing", "exa", "tavily", "searxng", "keenable", "perplexity", "deepseek-official"]);
  // 拖动启用组内一行：返回值必须是**重分区后**的完整序（不能原样吐回存储序）
  const next = reorderPriorityOrder(mixed, "bing", "keenable", DISABLED, false);
  assert.deepEqual(next, ["exa", "tavily", "searxng", "keenable", "bing", "perplexity", "deepseek-official"]);
  // 拖动禁用组内一行：同样不得打乱启用组在前
  const next2 = reorderPriorityOrder(mixed, "deepseek-official", "perplexity", DISABLED, true);
  assert.deepEqual(next2, ["bing", "exa", "tavily", "searxng", "keenable", "deepseek-official", "perplexity"]);
  // 跨区仍拒绝，但返回的也是分区后的顺序（不是存储序）
  assert.deepEqual(reorderPriorityOrder(mixed, "bing", "perplexity", DISABLED, true), view);
});

test("接线锚：拖到自己 / 相邻同位置不产生多余写请求（applyPriorityOrder 的等价短路）", () => {
  // 行为侧：拖自己 / 拖到等价位置时，reorderPriorityOrder 返回内容完全相同的数组
  const view = partitionFallbackOrder(ORDER, DISABLED);
  assert.deepEqual(reorderPriorityOrder(ORDER, "exa", "exa", DISABLED, true), view);
  // 拖到相邻位的前一个落点 == 原顺序（exa 的 before-tavily 是原位，不产生位移）
  assert.deepEqual(reorderPriorityOrder(ORDER, "tavily", "exa", DISABLED, false), view);
  // 写口侧：applyPriorityOrder 必须先比对分区序，相同就直接 return false（不置脏、不发写）
  const applyStart = ui.indexOf("const applyPriorityOrder = (next) =>");
  assert.ok(applyStart > 0, "applyPriorityOrder 定义必须存在");
  const applyBlock = ui.slice(applyStart, applyStart + 600);
  assert.ok(/const current = partitionFallbackOrder\(normalizeFallbackOrder\(fallbackOrder\), disabledEngines\)/.test(applyBlock),
    "必须先算出当前分区序作为比对基线");
  assert.ok(/if \(view\.join\(","\) === current\.join\(","\)\) return false;/.test(applyBlock),
    "顺序等价必须短路 return false（拖自己 / 相邻同位不产生写请求）");
  assert.ok(applyBlock.indexOf("setFallbackOrder(") > applyBlock.indexOf("if (view.join"), "短路必须在 setFallbackOrder 之前");
});

test("接线锚：priority-order.ts 导出 reorderPriorityOrder，tools 镜像同步", () => {
  const ts = read("src/client/priority-order.ts");
  assert.ok(ts.includes("export function reorderPriorityOrder("), "源码必须导出 reorderPriorityOrder");
  const tools = read("tools/priority-order.mjs");
  assert.ok(tools.includes("function reorderPriorityOrder("), "tools 镜像必须同步 reorderPriorityOrder");
  assert.ok(tools.includes("reorderPriorityOrder }"), "tools 镜像必须导出 reorderPriorityOrder");
});

test("接线锚：ui.ts 具备 draggable / dragstart / dragover / drop / Alt+↑↓ 与共用写口", () => {
  assert.ok(ui.includes('from "./priority-order"'), "必须从 priority-order 导入纯函数");
  assert.ok(ui.includes("reorderPriorityOrder"), "drop 必须走 reorderPriorityOrder");
  assert.ok(/draggable:\s*ready\s*&&\s*!saving/.test(ui), "优先级行必须 draggable（保存中禁用）");
  assert.ok(ui.includes("onDragStart") && ui.includes("onDragOver") && ui.includes("onDrop"), "三类 DnD 事件必须接上");
  assert.ok(ui.includes("samePriorityGroup("), "必须做同组校验（跨区不给落点）");
  assert.ok(ui.includes("e.preventDefault()"), "同组 dragover 必须 preventDefault 才能落");
  assert.ok(ui.includes("priorityDragRef"), "被拖行 id 必须走 ref（dataTransfer 仅兜底）");
  assert.ok(ui.includes("priorityKeyDown"), "必须有 Alt+↑/↓ 键盘等价");
  assert.ok(ui.includes("applyPriorityOrder("), "拖动与键盘必须共用 applyPriorityOrder 写口");
  assert.ok(ui.includes("const applyPriorityOrder = (next) =>"), "applyPriorityOrder 定义必须存在");
  // 写口只有一条：拖动分支不得自己 setFallbackOrder + setDirty 另起一套
  const dropBlock = ui.slice(ui.indexOf("const dragEngineDrop"), ui.indexOf("const priorityKeyDown"));
  assert.ok(!dropBlock.includes("setFallbackOrder("), "drag drop 不得绕过 applyPriorityOrder 直接写 fallbackOrder");
  assert.ok(!dropBlock.includes("setDirty(true)"), "drag drop 不得自己置脏（避免双写）");
});

test("接线锚：CSS 有拖动/落点三类样式，且 zh/en 文案成对", () => {
  assert.ok(css.includes(".dshfs-priDrag"), "拖起半透明样式缺失");
  assert.ok(css.includes(".dshfs-priDropBefore"), "落点前样式缺失");
  assert.ok(css.includes(".dshfs-priDropAfter"), "落点后样式缺失");
  // zh/en 两条工具提示
  assert.ok(ui.includes('priorityDragHint: "拖动任意一行可调整顺序'), "中文提示缺失");
  assert.ok(ui.includes('priorityDragHint: "Drag any row to reorder'), "英文提示缺失");
  assert.ok(ui.includes('priorityDragBlocked: "不能跨'), "中文跨区提示缺失");
  assert.ok(ui.includes('priorityDragBlocked: "Cannot drag across'), "英文跨区提示缺失");
  assert.equal(ui.match(/priorityDragHint:/g).length, 2, "zh/en 必须恰好各一条 priorityDragHint");
  assert.equal(ui.match(/priorityDragBlocked:/g).length, 2, "zh/en 必须恰好各一条 priorityDragBlocked");
});
