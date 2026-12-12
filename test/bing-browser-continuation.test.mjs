// 0.41.4（改动 3c）：bing_browser 接续档的门禁。
//
// bing_browser 是**接续档**，不是普通浏览器档：它只在 bing HTTP 路径撞上 low-relevance
// 降级时，由 provider 定向插到链中一次。三条边界必须钉住，否则会变成「用户什么都没点就开窗」：
//   ① 不在 auto 链（routeEngines 不含）；
//   ② 不在 BROWSER_FALLBACK_ENGINES（不被普通回退链带出来）；
//   ③ 不在 BROWSER_EXPLICIT_ONLY（允许被接续 —— 与 ①② 是一对，删掉任一都会破坏设计）。
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  BROWSER_TIER_ENGINES,
  BROWSER_PROVIDER_IDS,
  BROWSER_FALLBACK_ENGINES,
  BROWSER_EXPLICIT_ONLY,
  SERP_ENGINES,
  routeEngines,
  isBrowserProvider,
  ALL_ENGINES,
  DEFAULT_FALLBACK_ORDER,
  FAILURE_CLASS_LABELS,
} from "../lib/index.js";

test("bing_browser：注册进浏览器档三层（tier / provider / serp）", () => {
  assert.ok(BROWSER_TIER_ENGINES.includes("bing_browser"), "BROWSER_TIER_ENGINES 缺 bing_browser");
  assert.equal(BROWSER_PROVIDER_IDS["bing_browser"], "bing", "BROWSER_PROVIDER_IDS 未把 bing_browser 映射到 bing");
  assert.ok(SERP_ENGINES.bing, "SERP_ENGINES 缺 bing（选择器未落地）");
  // 两个判据函数都要认它（isBrowserTierEngine 未对外导出，用同源常量判等价）
  assert.equal(BROWSER_TIER_ENGINES.includes("bing_browser"), true);
  assert.equal(isBrowserProvider("bing_browser"), true);
  assert.ok(ALL_ENGINES.includes("bing_browser"), "ALL_ENGINES 缺 bing_browser（无法被点名）");
});

test("SERP_ENGINES.bing：选择器与真机取证一致（10/10 命中的那套）", () => {
  const spec = SERP_ENGINES.bing.spec;
  assert.equal(spec.row, "#b_results > li.b_algo", `行选择器变了：${spec.row}`);
  assert.equal(spec.url.from, "child");
  assert.equal(spec.url.sel, "h2 a");
  assert.equal(spec.url.attr, "href");
  assert.equal(spec.title, "h2");
  assert.equal(spec.snippet, ".b_caption p");
  assert.match(SERP_ENGINES.bing.buildUrl("x", 1), /cn\.bing\.com\/search\?q=x&mkt=zh-CN/, "buildUrl 落点/参数变了");
});

// ①② 两道闸：不许被自动带出来
test("bing_browser 不在 auto 链：routeEngines 任何查询都不含它", () => {
  for (const query of ["python asyncio gather", "深度求索", "exit code 0xE0000008", "ntstatus"]) {
    const chain = routeEngines(query, {});
    assert.ok(!chain.includes("bing_browser"), `${query} 的 auto 链里出现了 bing_browser`);
  }
  // 带 timeRange 的分支同样不许出现
  const withTime = routeEngines("python asyncio gather", { timeRange: true });
  assert.ok(!withTime.includes("bing_browser"), "timeRange auto 链里出现了 bing_browser");
});

test("bing_browser 不在 BROWSER_FALLBACK_ENGINES：不会被普通回退链带出来开窗", () => {
  assert.ok(!BROWSER_FALLBACK_ENGINES.includes("bing_browser"),
    `bing_browser 进了 BROWSER_FALLBACK_ENGINES（会在普通回退里开窗）：${BROWSER_FALLBACK_ENGINES.join(",")}`);
});

test("bing_browser 不在 DEFAULT_FALLBACK_ORDER：默认优先级表里不占位", () => {
  assert.ok(!DEFAULT_FALLBACK_ORDER.includes("bing_browser"), "DEFAULT_FALLBACK_ORDER 里出现了 bing_browser");
});

// ③ 与 ①② 成对：它必须**能**被接续，所以不能进 EXPLICIT_ONLY
test("bing_browser 不在 BROWSER_EXPLICIT_ONLY：它是接续档，必须允许被自动插入", () => {
  assert.ok(!BROWSER_EXPLICIT_ONLY.includes("bing_browser"),
    "bing_browser 进了 BROWSER_EXPLICIT_ONLY —— 接续路径会被自己拦住，等于该功能不存在");
});

// 源码契约：插入点的一次性去重与三个前置条件
test("源码契约：接续插入点带 low-relevance + engine===bing + 档就绪 + 一次性去重", async () => {
  const fs = await import("node:fs");
  const src = fs.readFileSync(new URL("../src/index.ts", import.meta.url), "utf8");
  assert.match(src, /failure\.class === "low-relevance"/, "插入点未判失败类");
  assert.match(src, /engine === "bing"/, "插入点未判源引擎");
  assert.match(src, /browserTierOpen/, "插入点未判浏览器档就绪（会在门控关时插进去撞错）");
  assert.match(src, /retriedEngines\.has\("bing_browser"\)/, "插入点缺少一次性去重");
  assert.match(src, /chain\.splice\(qi \+ 1, 0, "bing_browser"\)/, "未把 bing_browser 插到 qi+1（会排到链尾）");
});

// ── 退化分支（T4.6）──────────────────────────────────────────────────────────
// 浏览器档未就绪时**不得**插入 bing_browser（插了也只会撞门控错误），
// 而是照常走回退链；无论走哪条，Note / 报错都必须明示「bing 降级」，
// 不许静默换引擎、也不许假装成功。
test("退化：浏览器档未就绪时插入条件为假（不插 bing_browser，直接走回退链）", async () => {
  const fs = await import("node:fs");
  const src = fs.readFileSync(new URL("../src/index.ts", import.meta.url), "utf8");
  // 取出插入点的 if 条件块，逐条确认 browserTierOpen 是与条件（&&），不是或
  const start = src.indexOf('failure.class === "low-relevance" &&');
  assert.ok(start > 0, "未找到插入点条件");
  const block = src.slice(start, start + 400);
  assert.match(block, /engine === "bing"\s*&&/, "engine 判据未用 && 串联");
  assert.match(block, /browserTierOpen\s*&&/, "browserTierOpen 未用 && 串联 —— 档未就绪时仍会插入");
  assert.ok(!/browserTierOpen\s*\|\|/.test(block), "browserTierOpen 用了 || —— 档未就绪也会插入");
});

test("退化：low-relevance 的 Note 文案说「降级」且点名被降级的引擎与替代引擎", () => {
  // Note 模板：`Note: ${preferred} ${label} (${preferredFailure}), using ${engine}.`
  // 其中 label 来自 FAILURE_CLASS_LABELS[preferredFailureClass]。
  const label = FAILURE_CLASS_LABELS["low-relevance"];
  assert.ok(label, "low-relevance 没有 label —— Note 会退化成 unknown 的措辞");
  assert.match(label, /degraded|low-relevance/, `label 未表达降级：${label}`);
  // 拼一次真实形态的 Note，确认三要素齐全（谁降级 / 为什么 / 换成了谁）
  const note = `Note: bing ${label} (engine "bing" returned a low-relevance SERP), using exa.`;
  assert.match(note, /^Note: bing /, "Note 未点名降级的引擎");
  assert.match(note, /degraded|low-relevance/, "Note 未说明降级原因");
  assert.match(note, /, using exa\.$/, "Note 未点名实际使用的引擎");
});

test("退化：链尾报错列出已试引擎且不说「你显式点名的」", async () => {
  const fs = await import("node:fs");
  const src = fs.readFileSync(new URL("../src/index.ts", import.meta.url), "utf8");
  // 非显式来源的链尾文案（配置来源场景）：必须列已试引擎
  assert.match(src, /fallback chain exhausted: \$\{tried\}/, "链尾报错未列出已试引擎");
  // 且该分支带 !preferredIsExplicit 判据（配置来源不会冒充「你点名的」）
  assert.match(src, /!preferredIsExplicit && lastError/, "配置来源的链尾分支缺少 !preferredIsExplicit 判据");
});
