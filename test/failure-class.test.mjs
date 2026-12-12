// 失败分类面（0.41.4 改动 3b/3d）。
//
// 新增 `low-relevance` 类的理由：bing 服务端降级 SERP（b_algo 块数照常 10、内容被换成
// 只按首个 token 出的无关页）此前被洗成「0 results」→ 归到 invalid-response。
// 而 invalid-response 的语义是「引擎/上游 schema 变了」，会让排障方向跑偏（findings F3）。
// 新类让冷却 / 回退 / 报错三条通道都能区分「降级」与「真失败」。
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  classifyFailure,
  FAILURE_CLASSES,
  DEFAULT_FALLBACK_ON,
  FAILURE_CLASS_LABELS,
  applyFailureCooldown,
  isCoolingDown,
  clearCooldown,
} from "../lib/index.js";

const LOW_REL = 'engine "bing" returned a low-relevance SERP (degraded/no-JS response): 10 rows but only the leading token matched';

test("新失败类 low-relevance：在 FAILURE_CLASSES 里", () => {
  assert.ok(FAILURE_CLASSES.includes("low-relevance"), `FAILURE_CLASSES 缺新类：${FAILURE_CLASSES.join(",")}`);
});

test("新失败类 low-relevance：在 DEFAULT_FALLBACK_ON 里（否则默认配置撞到它就停）", () => {
  assert.ok(DEFAULT_FALLBACK_ON.includes("low-relevance"),
    `DEFAULT_FALLBACK_ON 缺新类，默认配置会停在该类上：${DEFAULT_FALLBACK_ON.join(",")}`);
  // 既有类一个都不能少（新类只做加法）
  for (const cls of ["quota", "auth", "bot-wall", "transient", "invalid-response", "unknown"]) {
    assert.ok(DEFAULT_FALLBACK_ON.includes(cls), `既有类 ${cls} 从 DEFAULT_FALLBACK_ON 消失`);
  }
});

test("新失败类 low-relevance：label 非空且措辞说「降级」而非「失败」", () => {
  const label = FAILURE_CLASS_LABELS["low-relevance"];
  assert.ok(typeof label === "string" && label.trim().length > 0, "label 为空");
  assert.match(label, /degraded|low-relevance/, `label 未表达降级语义：${label}`);
});

test("classifyFailure：降级文案归到 low-relevance，不归 invalid-response", () => {
  const failure = classifyFailure(new Error(LOW_REL));
  assert.equal(failure.class, "low-relevance", `降级被归成了 ${failure.class}`);
  assert.equal(failure.message, LOW_REL);
  // 对照：真正的 schema 破坏仍归 invalid-response（新类没有吞掉旧语义）
  assert.equal(classifyFailure(new Error('engine "x" returned an invalid response (schema changed)')).class, "invalid-response");
});

test("classifyFailure：low-relevance 的识别串覆盖变体写法", () => {
  for (const message of [
    'engine "bing" returned a low-relevance SERP',
    "returned a LOW-RELEVANCE serp",
    "upstream gave a low relevance page",
    "degraded serp: 10 rows",
  ]) {
    assert.equal(classifyFailure(new Error(message)).class, "low-relevance", `未识别：${message}`);
  }
});

// 0.41.4（改动 3d）：降级是**服务端临时态**，不该把 bing 锁死。
// 若给 low-relevance 设冷却，一次降级就会让 bing 在本轮后续请求里被整体跳过 ——
// 用户会以为「bing 坏了」，而实际上换个查询/等一会儿就有真结果。
test("冷却：low-relevance 不设冷却（降级不该锁死 bing）", () => {
  clearCooldown("bing");
  try {
    applyFailureCooldown("bing", "low-relevance");
    assert.equal(isCoolingDown("bing"), false, "low-relevance 给 bing 设了冷却");
  } finally { clearCooldown("bing"); }
});

test("冷却：对照组 —— bot-wall / quota / auth 仍然设冷却（新类没有把冷却机制一起废掉）", () => {
  for (const cls of ["bot-wall", "quota", "auth"]) {
    clearCooldown("bing");
    try {
      applyFailureCooldown("bing", cls);
      assert.equal(isCoolingDown("bing"), true, `${cls} 未设冷却（冷却机制被误伤）`);
    } finally { clearCooldown("bing"); }
  }
});
