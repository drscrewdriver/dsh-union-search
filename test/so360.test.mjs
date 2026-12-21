// 段 1 · rc.1：so360 网页引擎（离线 fixture）+ so360 进路由。
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { extractSo360Web, extractSo360Image, extractSo360News, detectDomesticBotWall, classifyFailure, routeEngines, normalizeDisabledEngines, requiresBrowser, REQUIRES_BROWSER_ENGINES, ALL_ENGINES, FREE_ENGINES, so360SearchUrl, so360ImageUrl } from "../lib/index.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const fix = (f) => readFileSync(path.join(here, "fixtures", "engines", f), "utf8");

test("so360 web: >=4 条，URL 全真域名（非 so.com/link 跳转壳），取到标题/摘要/日期", () => {
  const sources = extractSo360Web(fix("so360-web.html"));
  assert.ok(sources.length >= 4, `期望 >=4 条，实际 ${sources.length}`);
  for (const s of sources) {
    assert.match(s.url, /^https?:\/\//, `url 非法: ${s.url}`);
    assert.ok(!/so\.com\/link/.test(s.url), `url 仍是跳转壳: ${s.url}`);
    assert.ok(s.title, "缺 title");
  }
  assert.ok(sources.some((s) => /deepseek\.com/.test(s.url)));
  assert.ok(sources.some((s) => s.publishedAt), "至少一条带日期");
  assert.ok(sources.some((s) => s.snippet), "至少一条带摘要");
});

test("rc.1 注册: so360 进 FREE/ALL + CJK 路由头", () => {
  assert.ok(ALL_ENGINES.includes("so360"));
  assert.ok(FREE_ENGINES.includes("so360"));
  const chain = routeEngines("中文查询", {});
  assert.ok(chain.slice(0, 5).includes("so360"), `CJK 头前 5 个应含 so360，实际 ${chain.slice(0, 5).join(",")}`);
  assert.deepEqual(normalizeDisabledEngines(["so360", "bogus"]), ["so360"]);
});

test("rc.2 so360 baike: 链接全部命中 baike.so.com/doc/", () => {
  assert.ok(ALL_ENGINES.includes("so360-baike"));
  const sources = extractSo360Web(fix("so360-baike.html"), true);
  assert.ok(sources.length >= 4, `期望 >=4 条，实际 ${sources.length}`);
  for (const s of sources) assert.match(s.url, /baike\.so\.com\/doc\//, `百科链接异常: ${s.url}`);
});

test("rc.3 so360 image: JSON 通道解析 >=3 项，字段无 undefined", () => {
  assert.ok(ALL_ENGINES.includes("so360-image"));
  const sources = extractSo360Image(fix("so360-image.json"));
  assert.ok(sources.length >= 3, `期望 >=3 项，实际 ${sources.length}`);
  for (const s of sources) {
    assert.ok(s.url && s.title, `字段缺失: ${JSON.stringify(s)}`);
    assert.ok(!Object.values(s).some((v) => v === undefined), "存在 undefined 字段");
  }
});

test("2026-12-21 回归：so360 image 首屏不再发 pn=0（现在只回 1 条），改发 sn=0", () => {
  // 真机：image.so.com/j?q=…&pn=0&rn=10 → list=1（total=699,end=false）；
  //       去掉 pn、改 sn=0&rn=10 → list=18。URL 拼装是纯函数，钉在这里。
  const u = new URL(so360ImageUrl("DeepSeek Harness", 10));
  assert.equal(u.searchParams.get("pn"), null, "不应再带 pn（pn=0 会触发单条降级页）");
  assert.equal(u.searchParams.get("sn"), "0");
  assert.equal(u.searchParams.get("rn"), "10");
  assert.equal(u.searchParams.get("q"), "DeepSeek Harness");
  assert.equal(new URL(so360ImageUrl("x", 99)).searchParams.get("rn"), "30", "rn 上限 30");
});

test("rc.4 so360 news: 专用选择器后达标 ≥5；稀疏页 <5 → invalid-response", () => {
  assert.ok(ALL_ENGINES.includes("so360-news"));
  const sources = extractSo360News(fix("so360-news.html"));
  assert.ok(sources.length >= 5, `换 news 专用选择器后应 >=5，实际 ${sources.length}`);
  for (const s of sources) {
    assert.ok(s.url && !/so\.com\/link/.test(s.url), `新闻应为源站直链: ${s.url}`);
    assert.ok(s.title, "缺 title");
  }
  const sparse = extractSo360News(fix("so360-news-sparse.html"));
  assert.ok(sparse.length < 5, `稀疏 fixture 应 <5，实际 ${sparse.length}`);
  const cls = classifyFailure(new Error(`360 news returned 0 results (only ${sparse.length}, below 5 threshold - invalid response)`));
  assert.equal(cls.class, "invalid-response", `news 稀疏应归 invalid-response，实际 ${cls.class}`);
});

test("rc.5 百度 bot-wall: 命中 ds_svcp / bioc-static 跳转目标 → bot-wall 分类", () => {
  const wallUrl = "https://bioc-static.cdn.bcebos.com/pages/ds_svcp.html?logid=123&backurl=https%3A%2F%2Fwww.baidu.com%2Fs";
  assert.equal(detectDomesticBotWall(wallUrl, fix("baidu-wall-redirect.html")), "baidu");
  const cls = classifyFailure(new Error("baidu is blocked by an anti-bot wall (captcha) - needs browser tier"));
  assert.equal(cls.class, "bot-wall", `百度风控应归 bot-wall，实际 ${cls.class}`);
});

test("rc.5 搜狗 bot-wall: /captcha/ 跳转目标 或 验证页正文 → bot-wall 分类", () => {
  assert.equal(detectDomesticBotWall("https://www.sogou.com/captcha/?m=1&antip=web_hd", ""), "sogou");
  assert.equal(detectDomesticBotWall("https://www.sogou.com/web?query=x", fix("sogou-captcha.html")), "sogou");
  const cls = classifyFailure(new Error("sogou is blocked by an anti-bot wall (captcha) - needs browser tier"));
  assert.equal(cls.class, "bot-wall", `搜狗风控应归 bot-wall，实际 ${cls.class}`);
});

test("rc.5 360 正常页不得被误判为 bot-wall", () => {
  assert.equal(detectDomesticBotWall("https://www.so.com/s?q=%E6%B7%B1%E5%BA%A6", fix("so360-web.html")), null);
  assert.equal(detectDomesticBotWall("https://example.com/page", "请您完成安全验证"), null);
});

test("rc.6 收口: baike/bimage 标 requiresBrowser；新 id 全部入 ALL_ENGINES", () => {
  assert.ok(ALL_ENGINES.includes("so360") && ALL_ENGINES.includes("so360-baike") && ALL_ENGINES.includes("so360-image") && ALL_ENGINES.includes("so360-news"));
  assert.ok(requiresBrowser("baike") && requiresBrowser("bimage"));
  assert.ok(!requiresBrowser("so360"));
  assert.ok(["baike", "bimage"].every((e) => REQUIRES_BROWSER_ENGINES.includes(e)), "段 1 baike/bimage 仍属 requiresBrowser（不钉死总数，段 2 rc.5 会追加海外引擎）");
  assert.deepEqual(normalizeDisabledEngines(["so360", "so360-baike", "so360-image", "so360-news", "bogus"]), ["so360", "so360-baike", "so360-image", "so360-news"]);
});

// 0.41.0 翻页：so360 是唯一有真机证据的 HTTP 翻页档（2026-12-05 实测 pn=1/2/3 结果集不同）。
// 这里钉的是「参数拼装」——page=1/缺省**不得**出现 pn（否则第 1 页的 URL 与改动前不一致，
// 缓存键与线上行为都会漂）；page>1 必须带 pn，且非法值要归一成第 1 页。
test("0.41.0 翻页: so360 只在 page>1 时带 pn，缺省/非法值退回第 1 页", () => {
  const base = so360SearchUrl("深度求索");
  assert.ok(!/[?&]pn=/.test(base), `page 缺省不应带 pn，实际 ${base}`);
  assert.equal(so360SearchUrl("深度求索", 1), base, "page=1 应与缺省逐字相同");
  assert.match(so360SearchUrl("深度求索", 2), /[?&]pn=2(&|$)/, "page=2 拼 pn=2");
  assert.match(so360SearchUrl("深度求索", 3), /[?&]pn=3(&|$)/, "page=3 拼 pn=3");
  // 非法/越界输入归一：0、负数、NaN、小数
  assert.equal(so360SearchUrl("深度求索", 0), base);
  assert.equal(so360SearchUrl("深度求索", -5), base);
  assert.equal(so360SearchUrl("深度求索", Number.NaN), base);
  assert.equal(so360SearchUrl("深度求索", "abc"), base);
  assert.match(so360SearchUrl("深度求索", 2.9), /[?&]pn=2(&|$)/, "小数向下取整");
  // 查询词必须保留 q（翻页不能吃掉原查询）
  assert.match(base, /[?&]q=%E6%B7%B1%E5%BA%A6%E6%B1%82%E7%B4%A2(&|$)/, "q 参数丢失");
});
