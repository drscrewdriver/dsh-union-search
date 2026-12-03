// 0.39.0-rc.5 / Phase H：代理需求三分层 + 出口诊断 + 面板冲突告警（task_H.1/H.2/H.3）。
//
// 这组断言的靶子不是「代码跑得通」，而是**语义没漂**：
// 三张表必须与既有表同源、互斥、并集覆盖浏览器档全量；诊断只在矛盾时说人话；
// 冲突告警只在「有代理候选 + 硬闸引擎被显式写成 proxy」时出现（否则就是噪音）。
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  BROWSER_TIER_ENGINES,
  OFFSHORE_BROWSER_ENGINES,
  NEVER_PROXY_BROWSER_ENGINES,
  MUST_PROXY_BROWSER_ENGINES,
  MUST_DIRECT_BROWSER_ENGINES,
  PREFER_DIRECT_BROWSER_ENGINES,
  browserEgressTier,
  browserEgressVerdict,
  egressConflictWarnings,
  resolveBrowserEgress,
} from "../lib/index.js";

test("H.1 三张表与既有表同源（成员逐个相同，顺序也相同）", () => {
  assert.deepEqual([...MUST_PROXY_BROWSER_ENGINES], [...OFFSHORE_BROWSER_ENGINES]);
  assert.deepEqual([...MUST_DIRECT_BROWSER_ENGINES], [...NEVER_PROXY_BROWSER_ENGINES]);
  // PREFER_DIRECT 当前是空集：这是实测结论（yandex 直连可用但默认仍钉 proxy），不是漏填。
  // 一旦 0.40 真的把 yandex 迁进来，这条断言会红——那时要连 DEFAULT_BROWSER_EGRESS 一起改。
  assert.deepEqual([...PREFER_DIRECT_BROWSER_ENGINES], []);
});

test("H.1 三层互斥，且并集覆盖全部浏览器档引擎", () => {
  const sets = [MUST_PROXY_BROWSER_ENGINES, MUST_DIRECT_BROWSER_ENGINES, PREFER_DIRECT_BROWSER_ENGINES];
  const all = sets.flat();
  assert.equal(new Set(all).size, all.length, "有引擎同时落进两层：" + all.join(","));
  const union = new Set(all);
  const uncovered = BROWSER_TIER_ENGINES.filter((id) => !union.has(id));
  assert.deepEqual(uncovered, [], "分层未覆盖：" + uncovered.join(","));
  // 反向也要守：不能出现「浏览器档里没有、分层里却有」的幽灵 id。
  const ghost = all.filter((id) => !BROWSER_TIER_ENGINES.includes(id));
  assert.deepEqual(ghost, [], "分层里有浏览器档之外的 id：" + ghost.join(","));
});

test("H.1 browserEgressTier 分类 + 归一化 + 可注入", () => {
  assert.equal(browserEgressTier("yandex_browser"), "must-proxy");
  assert.equal(browserEgressTier("  GOOGLE_HK_BROWSER "), "must-proxy");
  assert.equal(browserEgressTier("baidu_browser"), "must-direct");
  assert.equal(browserEgressTier("sogou_browser"), "must-direct");
  assert.equal(browserEgressTier("google"), "unclassified", "非浏览器档 id 不应被硬归类");
  assert.equal(browserEgressTier(""), "unclassified");
  // 可注入：让「prefer-direct 成员迁入」这件事在不动默认表的前提下可测。
  assert.equal(browserEgressTier("yandex_browser", { mustProxy: [], preferDirect: ["yandex_browser"] }), "prefer-direct");
});

test("H.2 must-proxy 无代理 → proxy-required（不静默直连）", () => {
  const cfg = { browserProxy: "" };
  const egress = resolveBrowserEgress(cfg, "mojeek_browser");
  assert.equal(egress.slotKey, "direct", "前提：解析层仍然回落直连（本 rc 不改执行闸）");
  const verdict = browserEgressVerdict(cfg, "mojeek_browser", egress);
  assert.equal(verdict.ok, false);
  assert.equal(verdict.tier, "must-proxy");
  assert.equal(verdict.code, "proxy-required");
  assert.match(verdict.message, /requires a proxy/);
  assert.match(verdict.message, /direct connection cannot work/);
});

test("H.2 must-proxy 有代理 → 通过", () => {
  const cfg = { browserProxy: "socks5://127.0.0.1:7890" };
  const egress = resolveBrowserEgress(cfg, "mojeek_browser");
  assert.equal(egress.slotKey, "proxy");
  const verdict = browserEgressVerdict(cfg, "mojeek_browser", egress);
  assert.equal(verdict.ok, true);
  assert.equal(verdict.code, undefined);
});

test("H.2 must-direct 被显式配成 proxy → proxy-forbidden（配了不生效必须说）", () => {
  const cfg = { browserProxy: "socks5://127.0.0.1:7890", browserEgress: { " Baidu_Browser ": " PROXY " } };
  const egress = resolveBrowserEgress(cfg, "baidu_browser");
  assert.equal(egress.slotKey, "direct", "前提：硬闸仍然压过显式配置");
  const verdict = browserEgressVerdict(cfg, "baidu_browser", egress);
  assert.equal(verdict.ok, false);
  assert.equal(verdict.code, "proxy-forbidden");
  assert.match(verdict.message, /must stay direct/);
  assert.match(verdict.message, /anti-bot/);
});

test("H.2 must-direct 未配 proxy → 通过（无矛盾不打扰）", () => {
  const cfg = { browserProxy: "socks5://127.0.0.1:7890", browserEgress: { baidu_browser: "direct" } };
  const verdict = browserEgressVerdict(cfg, "baidu_browser", resolveBrowserEgress(cfg, "baidu_browser"));
  assert.equal(verdict.ok, true);
  assert.equal(verdict.code, undefined);
});

test("H.2 prefer-direct 直连失败 → proxy-suggested（是提示，不是拦截）", () => {
  const sets = { mustProxy: [], mustDirect: [], preferDirect: ["yandex_browser"] };
  const cfg = { browserProxy: "" };
  const egress = resolveBrowserEgress(cfg, "yandex_browser");
  const idle = browserEgressVerdict(cfg, "yandex_browser", egress, { sets });
  assert.equal(idle.ok, true, "没失败时不该弹提示");
  assert.equal(idle.code, undefined);
  const failed = browserEgressVerdict(cfg, "yandex_browser", egress, { sets, failed: true });
  assert.equal(failed.tier, "prefer-direct");
  assert.equal(failed.code, "proxy-suggested");
  assert.equal(failed.ok, true, "提示不拦请求");
  assert.match(failed.message, /may help/);
});

test("H.3 冲突候选 + 硬闸被写成 proxy → 有告警（键/值都归一化）", () => {
  const ids = egressConflictWarnings({
    candidates: [{ raw: "socks5://127.0.0.1:7890" }],
    browserEgress: { " Baidu_Browser ": " PROXY " },
    mustDirect: ["baidu_browser", "so360_browser", "sogou_browser"],
  });
  assert.deepEqual(ids, ["baidu_browser"]);
});

test("H.3 无冲突（没候选 / 没写 proxy）→ 零告警", () => {
  const mustDirect = ["baidu_browser", "so360_browser", "sogou_browser"];
  assert.deepEqual(egressConflictWarnings({ candidates: [], browserEgress: { baidu_browser: "proxy" }, mustDirect }), [],
    "没有代理候选时，写错也不影响请求，不该报");
  assert.deepEqual(egressConflictWarnings({ candidates: [{ raw: "socks5://127.0.0.1:7890" }], browserEgress: {}, mustDirect }), [],
    "没写 proxy 就没矛盾");
  assert.deepEqual(egressConflictWarnings({ candidates: ["http://127.0.0.1:8080"], browserEgress: { baidu_browser: "direct" }, mustDirect }), []);
  assert.deepEqual(egressConflictWarnings({ candidates: ["  "], browserEgress: { baidu_browser: "proxy" }, mustDirect }), [],
    "空白候选视为没有候选");
});
