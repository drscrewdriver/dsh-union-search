// row-extract 单测：三种真机实测的 URL 位置模式 + 百科卡分层保留
// 结构依据：provider-gap-analysis.md §6（真机采集，非臆造）
import { test } from "node:test";
import assert from "node:assert/strict";
import { extractRows, isUsableResultUrl, isSelfHostUrl, selectForPresentation, splitByPresentation } from "../lib/index.js";

// ── fixture 1：百度 —— URL 在容器自身 [mu]，tpl 区分卡片类型 ──────────────
const BAIDU = `<div id="content_left">
<div class="result c-container" tpl="sg_kg_entity_san" mu="https://baike.baidu.com/item/DeepSeek%20Harness/68533699">
  <h3 class="t"><a href="http://www.baidu.com/link?url=AAA">DeepSeek Harness(2026年DeepS... - 百度百科</a></h3>
  <div class="c-abstract">深度求索公司推出的智能体运行时框架</div>
</div>
<div class="result-op c-container" tpl="recommend_list" mu="http://28608.recommend_list.baidu.com">
  <div>大家还在搜 deepseek电脑版 deepseek官网下载</div>
</div>
<div class="result c-container" tpl="www_index" mu="https://www.deepseek.com/harness/">
  <h3 class="t"><a href="http://www.baidu.com/link?url=BBB">DeepSeek Harness|共探智能上限</a></h3>
  <div class="c-abstract">Harness 现在,开箱即用</div>
</div>
<div class="result c-container" tpl="www_index" mu="https://zhuanlan.zhihu.com/p/2109051261307860970">
  <h3 class="t"><a href="http://www.baidu.com/link?url=CCC">DeepSeek Harness 是什么?怎么用?</a></h3>
  <div class="c-abstract">4天前，DeepSeek Harness 在 2026年8月13日开源</div>
</div>
<div class="result c-container" tpl="rel_base_realtime" mu="https://www.baidu.com/s?tn=news&rtt=1">
  <h3>DeepSeek Harness的最新相关信息</h3>
</div>
</div>`;

const BAIDU_SPEC = {
  row: "#content_left .c-container",
  url: { from: "self", attr: "mu" },
  title: "h3",
  snippet: ".c-abstract",
  classify: ({ attrs, url }) => {
    if (attrs.tpl === "sg_kg_entity_san" || /baike\.baidu\.com/.test(url)) return "baike";
    if (attrs.tpl === "recommend_list" || attrs.tpl === "rel_base_realtime") return "aggregate";
    if (attrs.tpl === "www_index") return "web";
    return "other";
  },
};

// ── fixture 2：360 —— URL 在子节点 <a data-mdurl>，且部分走 href ─────────
const SO360 = `<ul>
<li class="res-list">
  <h3 class="res-title"><a href="https://www.so.com/link?m=xxx" data-mdurl="https://www.deepseek.com/harness/">DeepSeek Harness官网</a></h3>
  <p class="res-desc">开箱即用，一切皆插件。</p>
</li>
<li class="res-list">
  <h3 class="res-title"><a href="https://news.so.com/link?m=yyy" data-mdurl="https://deepseek.csdn.net/6a82c440.html">CSDN 文章</a></h3>
</li>
<li class="res-list">
  <h3 class="res-title"><a href="https://example.com/direct">直链结果</a></h3>
</li>
</ul>`;

const SO360_SPEC = {
  row: "li.res-list",
  url: { from: "child", sel: "[data-mdurl]", attr: "data-mdurl" },
  title: "h3.res-title a",
  snippet: "p.res-desc",
};

// ── fixture 3：搜狗 —— data-url 在子节点 .r-sech，混杂真链/壳/噪音 ────────
const SOGOU = `<div class="results">
<div class="vrwrap">
  <div class="r-sech ext_query" data-url="https://github.com/deepseek-ai/deepseek-harness"></div>
  <h3 class="vr-title"><a href="/link?url=hedJjaC291">GitHub - deepseek-harness</a></h3>
</div>
<div class="vrwrap">
  <h3 class="vr-title"><a href="https://deepseekharness.online/">DeepSeek Harness 社区站</a></h3>
</div>
<div class="vrwrap middle-better-hintBox">
  <a href="?user_ip=183&bh=1&hintidx=0&query=deep%20sleep">大家还在搜 deep sleep</a>
</div>
<div class="vrwrap">
  <div class="r-sech" data-url="https://baike.baidu.com/item/DeepSeek Harness"></div>
  <h3 class="vr-title"><a href="/link?url=zzz">DeepSeek Harness_百度百科</a></h3>
</div>
</div>`;

const SOGOU_SPEC = {
  row: ".vrwrap",
  url: { from: "child", sel: ".r-sech", attr: "data-url" },
  title: "h3",
};

// ─────────────────────────────────────────────────────────────────────────
test("百度：按容器循环，抽到全部 web + 百科，聚合卡保留但标记 aggregate", () => {
  const rows = extractRows(BAIDU, BAIDU_SPEC);
  // 5 个容器：百科1 + 聚合1 + web2 + 聚合1
  assert.equal(rows.length, 5, `期望 5 条，实际 ${rows.length}`);
  assert.ok(rows.every((r) => !/baidu\.com\/link/.test(r.url)), "不得出现 link? 跳转壳");
  assert.ok(rows.some((r) => r.url === "https://baike.baidu.com/item/DeepSeek%20Harness/68533699"), "百科卡 URL 应保留");
  assert.ok(rows.filter((r) => r.kind === "web").length === 2, "web 结果应 2 条");
});

test("百度：抽取器不受 .first() 限制（旧实现只出 1 条）", () => {
  const rows = extractRows(BAIDU, BAIDU_SPEC);
  assert.ok(rows.length > 1, "多容器必须各出一条");
  const urls = new Set(rows.map((r) => r.url));
  assert.equal(urls.size, rows.length, "URL 不应重复");
});

test("360：child 模式取 a[data-mdurl]，壳 href 被忽略", () => {
  const rows = extractRows(SO360, SO360_SPEC);
  assert.equal(rows.length, 2, `期望 2 条（第3条无 data-mdurl），实际 ${rows.length}`);
  assert.ok(rows.every((r) => /^https:\/\//.test(r.url)));
  assert.ok(!rows.some((r) => /so\.com\/link/.test(r.url)), "so.com/link 壳必须被丢");
  assert.ok(rows.some((r) => r.url.includes("deepseek.csdn.net")));
});

test("360：缺 data-mdurl 时走 href 兜底，但壳 URL 仍被拒", () => {
  const rows = extractRows(SO360, { ...SO360_SPEC, url: { from: "href", sel: "h3.res-title a" } });
  // 3 个容器里：2 个 href 是 so.com/link 壳（必须拒），只有 example.com/direct 是直链
  assert.equal(rows.length, 1, `href 模式应只剩 1 条直链，实际 ${rows.length}: ${JSON.stringify(rows.map(r=>r.url))}`);
  assert.equal(rows[0].url, "https://example.com/direct");
  assert.ok(!rows.some((r) => /so\.com\/link/.test(r.url)), "壳必须全部被拒");
});

test("360：child 模式能绕过壳拿到 data-mdurl 真链（这就是为什么必须用 child）", () => {
  const rows = extractRows(SO360, SO360_SPEC);
  // child 模式：2 个有 data-mdurl 的拿到真链
  assert.equal(rows.length, 2, `child 模式应抽 2 条，实际 ${rows.length}`);
  assert.deepEqual(
    rows.map((r) => r.url).sort(),
    ["https://deepseek.csdn.net/6a82c440.html", "https://www.deepseek.com/harness/"].sort(),
  );
});

test("搜狗：child data-url 优先，相对噪音 ?user_ip= 被丢", () => {
  const rows = extractRows(SOGOU, SOGOU_SPEC);
  assert.ok(rows.length >= 2, `至少 GitHub + 百科 2 条，实际 ${rows.length}`);
  assert.ok(rows.some((r) => r.url === "https://github.com/deepseek-ai/deepseek-harness"));
  assert.ok(!rows.some((r) => r.url.includes("user_ip")), "站内 hint 噪音必须被丢");
  assert.ok(!rows.some((r) => /\/link\?/.test(r.url)), "link? 壳必须被丢");
});

test("URL 守卫：各类噪音形态", () => {
  assert.equal(isUsableResultUrl("https://a.com/x"), true);
  assert.equal(isUsableResultUrl("?user_ip=183&bh=1"), false, "相对 ? 开头");
  assert.equal(isUsableResultUrl("/link?url=abc"), false, "相对跳转壳");
  assert.equal(isUsableResultUrl("http://www.baidu.com/link?url=abc"), false, "百度跳转壳");
  assert.equal(isUsableResultUrl("https://www.so.com/link?m=abc"), false, "360 跳转壳");
  assert.equal(isUsableResultUrl("https://sou.toutiao.com/search/jump?url=x"), false, "头条跳转壳");
  // 站内聚合域：**不 reject**（数据层保留、由 kind 标记为 aggregate，呈现层隐藏）
  assert.equal(isUsableResultUrl("http://28608.recommend_list.baidu.com"), true, "聚合卡域靠 kind 分流");
  assert.equal(isUsableResultUrl("http://nourl.ubs.baidu.com/61344"), true, "ubs 站内域同样靠 kind 分流");
  assert.equal(isSelfHostUrl("http://28608.recommend_list.baidu.com"), true);
  assert.equal(isSelfHostUrl("http://nourl.ubs.baidu.com/61344"), true);
  assert.equal(isSelfHostUrl("https://www.deepseek.com/harness/"), false, "真结果域不算站内");
  assert.equal(isUsableResultUrl(undefined), false);
  assert.equal(isUsableResultUrl(""), false);
});

test("聚合卡自动标记 aggregate（不靠 classify 回调）", () => {
  const html = `<div id="content_left">
    <div class="result c-container" mu="http://28608.recommend_list.baidu.com"><h3>大家还在搜</h3></div>
    <div class="result c-container" mu="https://www.deepseek.com/harness/"><h3>官网</h3></div>
  </div>`;
  const rows = extractRows(html, { row: ".c-container", url: { from: "self", attr: "mu" }, title: "h3" });
  assert.equal(rows.length, 2, "两条都要保留");
  assert.equal(rows.find((r) => r.url.includes("recommend_list"))?.kind, "aggregate");
  assert.equal(rows.find((r) => r.url.includes("deepseek.com"))?.kind, "web");
});

test("呈现层：纯网页搜索隐藏百科/聚合，但数据层仍保留", () => {
  const rows = extractRows(BAIDU, BAIDU_SPEC);
  const { all, visible } = splitByPresentation(rows, { includeKinds: ["web"] });

  // 数据层：全都在
  assert.equal(all.length, 5, "数据层必须保留全部 5 条");
  assert.ok(all.some((r) => r.kind === "baike"), "数据层必须含百科卡");

  // 呈现层：只给 web
  assert.equal(visible.length, 2, `呈现层应只 2 条 web，实际 ${visible.length}`);
  assert.ok(visible.every((r) => r.kind === "web"));
  assert.ok(!visible.some((r) => /baike\.baidu\.com/.test(r.url)), "百科卡不该出现在纯网页呈现里");
});

test("呈现层：需要放行百科时显式声明", () => {
  const rows = extractRows(BAIDU, BAIDU_SPEC);
  const visible = selectForPresentation(rows, { includeKinds: ["web", "baike"] });
  assert.equal(visible.length, 3, `web2 + baike1 = 3，实际 ${visible.length}`);
  assert.ok(visible.some((r) => r.kind === "baike"), "显式放行后百科应可见");
});

test("呈现层：max 截断作用在筛选之后", () => {
  const rows = extractRows(BAIDU, BAIDU_SPEC);
  const visible = selectForPresentation(rows, { includeKinds: ["web"], max: 1 });
  assert.equal(visible.length, 1);
  assert.equal(visible[0].kind, "web");
});

test("选择器零命中返回空数组（调用方需 fallback 整页）", () => {
  assert.deepEqual(extractRows("<div>无结果</div>", BAIDU_SPEC), []);
  assert.deepEqual(extractRows("", BAIDU_SPEC), []);
});

test("keepRow 可过滤容器，但不应用于隐藏百科（仅过滤聚合卡示例）", () => {
  const rows = extractRows(BAIDU, {
    ...BAIDU_SPEC,
    keepRow: ({ attrs }) => attrs.tpl !== "recommend_list",
  });
  assert.equal(rows.length, 4, "过滤掉 1 个 recommend_list 后应剩 4");
  assert.ok(rows.some((r) => r.kind === "baike"), "百科仍在");
});

test("标题兜底：无 h3 时取容器文本首行（头条/搜狗部分卡）", () => {
  const html = `<div class="result-content"><a href="https://www.toutiao.com/article/123">DeepSeek Harness 实战：插件复用</a><div>16图 蕃薯不惑</div></div>`;
  const rows = extractRows(html, {
    row: ".result-content",
    url: { from: "href", sel: "a[href]" },
  });
  assert.equal(rows.length, 1);
  assert.ok(rows[0].title.includes("DeepSeek Harness 实战"), `标题应来自容器文本，实际: ${rows[0].title}`);
});

test("站内检索路径判定为 aggregate（真机百度 rel_base_realtime 实测）", () => {
  // 真机：百度 SERP 20 个容器里有 2 个是 rel_base_realtime，mu 指向 baidu.com/s?tn=news
  assert.equal(isSelfHostUrl("https://www.baidu.com/s?tn=news&rtt=1&wd=x"), true, "百度站内检索页");
  assert.equal(isSelfHostUrl("https://www.so.com/s?q=x"), true, "360 站内检索页");
  assert.equal(isSelfHostUrl("https://sou.toutiao.com/search/jump?url=x"), true, "头条跳转");
  assert.equal(isSelfHostUrl("https://www.deepseek.com/harness/"), false, "外部真结果");
  assert.equal(isSelfHostUrl("https://zhuanlan.zhihu.com/p/123"), false, "外部真结果");
  // 但站内检索 URL 本身仍是「可用」的（数据层保留），只是 kind=aggregate
  assert.equal(isUsableResultUrl("https://www.baidu.com/s?tn=news"), true);
});
