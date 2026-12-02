// 批量启用/禁用的纯计算审计（0.24.1）
// 钉四件事：
//   ① 禁用：命中集里仍启用的追加进 disabledEngines，返回 changed=true；
//   ② 保留至少一个启用：命中集之外的启用数为 0 时跳过（skipped 计数），不清零；
//   ③ 启用：把命中集从 disabledEngines 移除；已是目标态 → changed=false（UI 显示「无变更」）；
//   ④ 输入不被修改，顺序稳定（先已有项，后追加项）。
import { test } from "node:test";
import assert from "node:assert/strict";

const { computeBatchToggle } = await import("../lib/index.js");

const ALL = ["a", "b", "c", "d", "e"];

test("禁用：把命中集里仍启用的逐个追加，changed=true", () => {
  const r = computeBatchToggle(["c"], ["a", "b"], ALL, false);
  assert.deepEqual(r.nextDisabled, ["c", "a", "b"], "顺序应为已有项在前、追加项按命中顺序在后");
  assert.equal(r.skipped, 0);
  assert.equal(r.changed, true);
});

test("禁用：已是目标态 → changed=false 且不产生新数组内容", () => {
  const r = computeBatchToggle(["a", "b"], ["a", "b"], ALL, false);
  assert.deepEqual(r.nextDisabled, ["a", "b"]);
  assert.equal(r.changed, false, "无变更时不应触发落盘");
  assert.equal(r.skipped, 0);
});

test("禁用：命中集之外已无启用 → 跳过，保留最后一个启用（不清零）", () => {
  // a,b,c,d 已禁用，只有 e 启用；命中 e → 再禁就一个不剩
  const r = computeBatchToggle(["a", "b", "c", "d"], ["e"], ALL, false);
  assert.deepEqual(r.nextDisabled, ["a", "b", "c", "d"], "不得把最后启用的引擎也禁掉");
  assert.equal(r.skipped, 1);
  assert.equal(r.changed, false);
});

test("禁用：命中集内的多个启用项只保留一个，其余照禁", () => {
  const r = computeBatchToggle(["a", "b", "c", "d"], ["e"], ALL, false);
  assert.deepEqual(r.nextDisabled, ["a", "b", "c", "d"]);
  // 命中集里有多个启用项时：第一个被跳过，后续仍会被禁用（与 feature.2 语义一致）
  const r2 = computeBatchToggle(["a", "b", "c"], ["d", "e"], ALL, false);
  assert.deepEqual(r2.nextDisabled, ["a", "b", "c", "e"], "d 被保留，e 被禁用");
  assert.equal(r2.skipped, 1);
  assert.equal(r2.changed, true);
});

test("启用：移除命中集，changed 取决于是否真的移除了东西", () => {
  const r = computeBatchToggle(["a", "b", "c"], ["a", "c"], ALL, true);
  assert.deepEqual(r.nextDisabled, ["b"]);
  assert.equal(r.changed, true);
  const noop = computeBatchToggle(["b"], ["a", "c"], ALL, true);
  assert.deepEqual(noop.nextDisabled, ["b"]);
  assert.equal(noop.changed, false);
});

test("命中集为空 / 输入不可变：返回副本，不改原数组", () => {
  const prev = ["a"];
  const empty = computeBatchToggle(prev, [], ALL, false);
  assert.equal(empty.changed, false);
  assert.notEqual(empty.nextDisabled, prev, "返回的应是副本，避免调用方共享引用");
  const r = computeBatchToggle(prev, ["b"], ALL, false);
  assert.deepEqual(prev, ["a"], "输入数组不得被修改");
  assert.deepEqual(r.nextDisabled, ["a", "b"]);
});
