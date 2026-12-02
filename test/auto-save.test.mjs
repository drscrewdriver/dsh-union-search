// G2（0.24.3 · task_2.1/2.2）即改即存 + 乐观锁核心的单测。
// 覆盖：字段合并（同字段后写覆盖 / 不同字段并存）、去抖、expectedRevision 透传、
// 冲突重试一次、二次冲突回滚、网络失败指数退避、超限转 error + 手动重试、dispose。
// 计时器全部走注入的假时钟——不用真 sleep，也不依赖宿主。
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createAutoSave } from "../tools/auto-save.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));

const tick = () => new Promise((resolve) => setImmediate(resolve));

function makeClock() {
  let now = 0;
  let seq = 0;
  const timers = [];
  return {
    setTimer(fn, ms) {
      const token = { id: ++seq, at: now + ms, ms, fn, done: false };
      timers.push(token);
      return token;
    },
    clearTimer(token) {
      if (token) token.done = true;
    },
    async advance(ms = 0) {
      const target = now + Math.max(0, ms);
      for (;;) {
        const due = timers
          .filter((token) => !token.done && token.at <= target)
          .sort((a, b) => a.at - b.at)[0];
        if (!due) break;
        due.done = true;
        now = due.at;
        due.fn();
        await tick();
      }
      now = target;
    },
    now: () => now,
    pendingTimers: () => timers.filter((token) => !token.done).length,
  };
}

function makeSave({ respond, describe, revision = 2, debounceMs = 100, maxRetries = 2, backoffMs = 800, maxBackoffMs = 8000 } = {}) {
  const clock = makeClock();
  const calls = [];
  const states = [];
  const saved = [];
  const conflicts = [];
  let described = 0;
  const save = createAutoSave({
    ns: "web-search-free",
    revision,
    debounceMs,
    maxRetries,
    backoffMs,
    maxBackoffMs,
    setTimer: clock.setTimer,
    clearTimer: clock.clearTimer,
    onState: (state) => states.push(state),
    onSaved: (info) => saved.push(info),
    onConflict: (info) => conflicts.push(info),
    mutate: async (payload) => {
      calls.push(payload);
      const index = calls.length;
      return respond ? respond(payload, index) : { ok: true, value: { revision: revision + index } };
    },
    describe: async () => {
      described += 1;
      return typeof describe === "function" ? describe(described) : undefined;
    },
  });
  return { save, clock, calls, states, saved, conflicts, describedCount: () => described };
}

const setOp = (field, value) => [{ op: "set", path: [field], value }];

test("字段合并：同字段后写覆盖先写，不同字段并存成一次提交", async () => {
  const h = makeSave();
  h.save.push("provider", setOp("provider", "ddg"));
  h.save.push("provider", setOp("provider", "bing"));
  h.save.push("safeSearch", setOp("safeSearch", "strict"));
  assert.equal(h.save.pendingCount(), 2, "同字段两次 push 必须合成一条");
  assert.deepEqual(h.save.pendingFields(), ["provider", "safeSearch"]);
  await h.clock.advance(100);
  assert.equal(h.calls.length, 1);
  assert.deepEqual(h.calls[0].ops, [
    { op: "set", path: ["provider"], value: "bing" },
    { op: "set", path: ["safeSearch"], value: "strict" },
  ]);
  assert.equal(h.save.pendingCount(), 0);
});

test("去抖：去抖窗口内多次 push 只提交一次，窗口外再提交下一次", async () => {
  const h = makeSave({ debounceMs: 700 });
  h.save.push("provider", setOp("provider", "ddg"));
  await h.clock.advance(300);
  h.save.push("provider", setOp("provider", "bing"));
  await h.clock.advance(300);
  h.save.push("provider", setOp("provider", "auto"));
  assert.equal(h.calls.length, 0, "去抖窗口未到就提交了");
  await h.clock.advance(700);
  assert.equal(h.calls.length, 1, "去抖窗口内应只提交一次");
  assert.deepEqual(h.calls[0].ops, setOp("provider", "auto"));
  h.save.push("lang", setOp("lang", "en"));
  await h.clock.advance(700);
  assert.equal(h.calls.length, 2, "第二次改动应独立提交");
});

test("expectedRevision 透传，成功后修订号前进（乐观锁的写侧）", async () => {
  const h = makeSave({ revision: 7, respond: async () => ({ ok: true, value: { revision: 9 } }) });
  h.save.push("provider", setOp("provider", "bing"));
  await h.clock.advance(100);
  assert.equal(h.calls[0].expectedRevision, 7);
  assert.equal(h.save.getRevision(), 9);
  h.save.push("lang", setOp("lang", "en"));
  await h.clock.advance(100);
  assert.equal(h.calls[1].expectedRevision, 9, "第二次提交必须带新的 revision");
});

test("冲突：重试一次成功（先 describe 取新 revision，再提交同一个 ops）", async () => {
  const h = makeSave({
    revision: 3,
    describe: () => 11,
    respond: async (_payload, index) =>
      index === 1 ? { ok: false, code: "settings-conflict", message: "revision mismatch" } : { ok: true, value: { revision: 12 } },
  });
  h.save.push("provider", setOp("provider", "bing"));
  await h.clock.advance(100);
  assert.equal(h.calls.length, 2, "冲突后必须重试一次");
  assert.equal(h.describedCount(), 1, "冲突后必须重新 describe 一次");
  assert.equal(h.calls[1].expectedRevision, 11, "重试必须带 describe 回来的新 revision");
  assert.deepEqual(h.calls[1].ops, h.calls[0].ops);
  assert.equal(h.save.getPhase(), "saved");
  assert.equal(h.save.getRevision(), 12);
  assert.equal(h.conflicts.length, 0, "一次重试就成功，不应触发回滚");
});

test("二次冲突：回滚并清空队列，onConflict 只回调一次", async () => {
  const h = makeSave({
    describe: () => 5,
    respond: async () => ({ ok: false, code: "settings-conflict", message: "still stale" }),
  });
  h.save.push("provider", setOp("provider", "bing"));
  h.save.push("safeSearch", setOp("safeSearch", "strict"));
  await h.clock.advance(100);
  assert.equal(h.calls.length, 2, "冲突最多重试一次（第二次就回滚）");
  assert.equal(h.save.getPhase(), "conflict");
  assert.equal(h.save.pendingCount(), 0, "回滚后队列必须清空，否则会无限重试");
  assert.equal(h.conflicts.length, 1);
  assert.deepEqual(h.conflicts[0].fields.sort(), ["provider", "safeSearch"]);
  assert.equal(h.clock.pendingTimers(), 0, "回滚后不得再排重试任务");
});

test("网络失败：指数退避重试，成功后清空", async () => {
  const h = makeSave({
    backoffMs: 800,
    respond: async (_payload, index) => {
      if (index === 1) throw new Error("socket hang up");
      if (index === 2) return { ok: false, code: "internal", message: "boom" };
      return { ok: true, value: { revision: 42 } };
    },
  });
  h.save.push("provider", setOp("provider", "bing"));
  const first = await h.save.flush();
  assert.equal(first.ok, false);
  assert.equal(first.retryInMs, 800, "第一次失败的退避应为 backoffMs");
  await h.clock.advance(800);
  assert.equal(h.calls.length, 2, "退避到点后应重试");
  await h.clock.advance(1600);
  assert.equal(h.calls.length, 3, "第二次失败应按 2×backoffMs 退避");
  assert.equal(h.save.getPhase(), "saved");
  assert.equal(h.save.getRevision(), 42);
  assert.equal(h.save.pendingCount(), 0);
});

test("超过 maxRetries：转 error 且保留队列，手动 retry() 成功后清空", async () => {
  let ok = false;
  const h = makeSave({
    maxRetries: 1,
    respond: async () => (ok ? { ok: true, value: { revision: 4 } } : { ok: false, code: "internal", message: "down" }),
  });
  h.save.push("provider", setOp("provider", "bing"));
  await h.save.flush();
  await h.clock.advance(800);
  assert.equal(h.calls.length, 2, "maxRetries=1 表示首次失败后最多再重试一次");
  assert.equal(h.save.getPhase(), "error");
  assert.equal(h.save.pendingCount(), 1, "进入 error 后队列必须保留，等用户点重试");
  ok = true;
  const result = await h.save.retry();
  assert.equal(result.ok, true);
  assert.equal(h.save.pendingCount(), 0);
  assert.equal(h.save.getPhase(), "saved");
});

test("push 空 ops 等于撤销该字段；全部撤销后不发请求", async () => {
  const h = makeSave();
  h.save.push("provider", setOp("provider", "bing"));
  h.save.push("provider", []);
  assert.equal(h.save.pendingCount(), 0);
  await h.clock.advance(1000);
  assert.equal(h.calls.length, 0);
  assert.equal(h.save.getPhase(), "idle");
});

test("dispose 之后不再提交；reset 清空队列", async () => {
  const h = makeSave();
  h.save.push("provider", setOp("provider", "bing"));
  h.save.dispose();
  await h.clock.advance(1000);
  assert.equal(h.calls.length, 0);
  const h2 = makeSave();
  h2.save.push("provider", setOp("provider", "bing"));
  h2.save.reset();
  await h2.clock.advance(1000);
  assert.equal(h2.calls.length, 0);
});

test("结构与依赖门禁：核心无 React/DOM 依赖，client bundle 含接线锚", () => {
  const source = readFileSync(path.join(here, "..", "src", "client", "auto-save.ts"), "utf8");
  for (const banned of ['from "react"', "from 'react'", "document.", "window.", "jsx"]) {
    assert.equal(source.includes(banned), false, `auto-save.ts 必须与 React/DOM 无关，却出现 ${banned}`);
  }
  const bundle = readFileSync(path.join(here, "..", "lib", "client.js"), "utf8");
  for (const anchor of ["createAutoSave", "expectedRevision", "settings-conflict", "dshfs-syncPill"]) {
    assert.ok(bundle.includes(anchor), `client bundle 缺少接线锚 ${anchor}（设置页未接入即改即存）`);
  }
});
