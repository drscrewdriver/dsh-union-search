// 0.24.6：回退优先级列表「未启用引擎自动沉底」的门禁。
// 起因（用户截图）：禁用的引擎早就被 disabledEngines 剔出所有链路，但列表里仍按存储顺序排在前排，
// 第 9 行「· 已禁用」夹在可用引擎中间 —— 看起来像还能用。口径是**展示层稳定分区**：
// 启用组在前、禁用组沉底，同组内顺序不变，↑↓ 不跨组边界，落盘顺序 = 展示顺序。
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { partitionFallbackOrder, moveInPriorityOrder } from "../tools/priority-order.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.join(here, "..");
const ui = readFileSync(path.join(repoRoot, "src", "client", "ui.ts"), "utf8");

test("分区：禁用的沉底，同组内相对顺序完全保留", () => {
  const order = ["searxng", "exa", "perplexity", "tavily", "deepseek-official", "keenable"];
  const disabled = ["perplexity", "deepseek-official"];
  assert.deepEqual(
    partitionFallbackOrder(order, disabled),
    ["searxng", "exa", "tavily", "keenable", "perplexity", "deepseek-official"]
  );
});

test("分区：没有禁用项 / 空输入不改顺序", () => {
  const order = ["exa", "tavily", "bing"];
  assert.deepEqual(partitionFallbackOrder(order, []), order);
  assert.deepEqual(partitionFallbackOrder(order), order);
  assert.deepEqual(partitionFallbackOrder(null), []);
  assert.deepEqual(partitionFallbackOrder([], ["exa"]), []);
});

test("分区：全部禁用时顺序不变（只整体沉底）", () => {
  const order = ["a", "b", "c"];
  assert.deepEqual(partitionFallbackOrder(order, ["a", "b", "c"]), order);
});

test("↑↓：启用组内换位，结果已分区", () => {
  const order = ["searxng", "exa", "tavily", "perplexity"];
  const disabled = ["perplexity"];
  assert.deepEqual(
    moveInPriorityOrder(order, "exa", -1, disabled),
    ["exa", "searxng", "tavily", "perplexity"]
  );
  assert.deepEqual(
    moveInPriorityOrder(order, "exa", 1, disabled),
    ["searxng", "tavily", "exa", "perplexity"]
  );
});

test("↑↓：禁用组内换位（不让它往回挤到启用组）", () => {
  const order = ["searxng", "exa", "perplexity", "serpbase"];
  const disabled = ["perplexity", "serpbase"];
  assert.deepEqual(
    moveInPriorityOrder(order, "serpbase", -1, disabled),
    ["searxng", "exa", "serpbase", "perplexity"]
  );
});

test("↑↓：跨组边界不动（沉底不被破坏）", () => {
  const order = ["searxng", "exa", "perplexity", "serpbase"];
  const disabled = ["perplexity", "serpbase"];
  // 启用组最后一个 exa 想继续往下 → 撞到禁用组，不动
  assert.deepEqual(moveInPriorityOrder(order, "exa", 1, disabled), order);
  // 禁用组第一个 perplexity 想往上 → 撞到启用组，不动
  assert.deepEqual(moveInPriorityOrder(order, "perplexity", -1, disabled), order);
  // 边界最外沿同样不动
  assert.deepEqual(moveInPriorityOrder(order, "searxng", -1, disabled), order);
  assert.deepEqual(moveInPriorityOrder(order, "serpbase", 1, disabled), order);
});

test("↑↓：未知 id / 非法 delta 返回分区后的原顺序", () => {
  const order = ["exa", "tavily", "perplexity"];
  const disabled = ["perplexity"];
  assert.deepEqual(moveInPriorityOrder(order, "nope", 1, disabled), ["exa", "tavily", "perplexity"]);
  assert.deepEqual(moveInPriorityOrder(order, "exa", NaN, disabled), ["exa", "tavily", "perplexity"]);
  assert.deepEqual(moveInPriorityOrder(order, "exa", 0, disabled), ["exa", "tavily", "perplexity"]);
});

test("接线回归锚：列表渲染走 priorityView，落盘走 moveInPriorityOrder", () => {
  assert.ok(ui.includes("partitionFallbackOrder(normalizeFallbackOrder(fallbackOrder), disabledEngines)"),
    "必须用 partitionFallbackOrder 算展示顺序");
  assert.ok(ui.includes("priorityView.map((engineId, index)"), "列表必须渲染展示顺序");
  assert.ok(!ui.includes("children: fallbackOrder.map((engineId, index)"), "不得再直接渲染存储顺序");
  assert.ok(ui.includes("moveInPriorityOrder(normalizeFallbackOrder(prev), engineId, delta, disabledEngines)"),
    "换位必须在展示顺序上做并写回分区顺序");
  assert.ok(ui.includes("index === priorityView.length - 1"), "↓ 的边界判断要跟着展示顺序");
  assert.ok(ui.includes("priorityView.join(",") === defaultPriorityView.join(",")"),
    "「恢复默认顺序」的可用性判断要按分区后的默认顺序");
  assert.ok(ui.includes("setFallbackOrder(defaultPriorityView.slice())"), "恢复默认要落到分区后的默认顺序");
});
