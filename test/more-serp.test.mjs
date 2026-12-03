// 0.40.0 外源对齐 8 档离线 fixture 审计（union-search-verticals task_1.2/1.3）
// 纯离线：不调网络。覆盖 8 个抽取器 + 两个小工具 + 注册面（ALL_ENGINES / ENGINE_TAGS / ui 行）。
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const host = await import("../lib/index.js");
const {
  ALL_ENGINES, ENGINE_TAGS,
  resolveYahooUrl, unixSecondsToIsoDate,
  extractYahoo, extractYahooJp, extractSeznam, extractNaver, extractDaum,
  extractBilibili, extractGoogleNews, extractMwmbl,
} = host;

const IDS = ["yahoo", "yahoojp", "seznam", "naver", "daum", "bilibili", "googlenews", "mwmbl"];

// ---- 注册面（task_1.2） ----
test("注册面：8 外源档进入 ALL_ENGINES 与 ENGINE_TAGS", () => {
  for (const id of IDS) {
    assert.ok(ALL_ENGINES.includes(id), `${id} 未在 ALL_ENGINES`);
    assert.ok(ENGINE_TAGS[id], `${id} 未在 ENGINE_TAGS`);
  }
});

test("注册面：client ui.ts ENGINES 表逐条有行（去 auto/multi 对齐 ALL_ENGINES）", () => {
  const uiSrc = readFileSync(path.join(here, "..", "src", "client", "ui.ts"), "utf8");
  const start = uiSrc.indexOf("export const ENGINES = [");
  const close = uiSrc.indexOf("\n];", start);
  const clientIds = [...uiSrc.slice(start, close).matchAll(/\{ id: "([^"]+)"/g)].map((m) => m[1]);
  for (const id of IDS) assert.ok(clientIds.includes(id), `ui 表缺 ${id} 行`);
});

// ---- 小工具 ----
test("resolveYahooUrl：解 /RU= 跳转壳，直链原样，非 http 丢弃", () => {
  assert.equal(resolveYahooUrl("https://r.search.yahoo.com/;_ylt=A/RU=https%3A%2F%2Ftarget.example%2Fpage/RK=1700"), "https://target.example/page");
  assert.equal(resolveYahooUrl("https://direct.example/x"), "https://direct.example/x");
  assert.equal(resolveYahooUrl("/relative"), null);
});

test("unixSecondsToIsoDate：unix 秒 → UTC 日期，非法值 undefined", () => {
  assert.equal(unixSecondsToIsoDate(1735689600), "2025-01-01");
  assert.equal(unixSecondsToIsoDate("1704067200"), "2024-01-01");
  assert.equal(unixSecondsToIsoDate(0), undefined);
  assert.equal(unixSecondsToIsoDate("nope"), undefined);
});

// ---- 抽取器 fixture ----
test("extractYahoo：compTitle 锚 + /RU= 解壳 + compText 摘要 + 日期", () => {
  const html = `<div class="algo"><div class="compTitle"><a href="https://r.search.yahoo.com/;_ylt=x/RU=https%3A%2F%2Ftarget.example%2Fpage/RK=1">t</a></div><h3>DeepSeek 新闻</h3><div class="compText">正文摘要 发布 2024-05-01 更新</div></div>`;
  const out = extractYahoo(html);
  assert.equal(out.length, 1);
  assert.equal(out[0].url, "https://target.example/page");
  assert.equal(out[0].title, "DeepSeek 新闻");
  assert.equal(out[0].publishedAt, "2024-05-01");
});

test("extractYahoo：内部域名yahoo被剔除", () => {
  const html = `<div class="algo"><div class="compTitle"><a href="https://www.yahoo.com/x">t</a></div><h3>内链</h3></div>`;
  assert.equal(extractYahoo(html).length, 0);
});

test("extractYahooJp：sw-Card Algo 卡 + 外链 + h3 标题", () => {
  const html = `<div class="sw-Card Algo"><a href="https://ext.example/a">x</a><h3>タイトル</h3><p class="sw-Card__summary">要約 2024-02-03</p></div>`;
  const out = extractYahooJp(html);
  assert.equal(out.length, 1);
  assert.equal(out[0].url, "https://ext.example/a");
  assert.equal(out[0].title, "タイトル");
  assert.equal(out[0].publishedAt, "2024-02-03");
});

test("extractNaver：fds-web-doc-root + headline1 标题 + profile 日期", () => {
  const html = `<div class="fds-web-doc-root"><a href="https://blog.example/post">link</a><span class="sds-comps-text-type-headline1">네이버 제목</span><span class="sds-comps-text-type-body1">본문</span><span class="sds-comps-profile-info-subtext">2026.05.24.</span></div>`;
  const out = extractNaver(html);
  assert.equal(out.length, 1);
  assert.equal(out[0].url, "https://blog.example/post");
  assert.equal(out[0].title, "네이버 제목");
  assert.equal(out[0].publishedAt, "2026-05-24");
});

test("extractSeznam：renderer-state-data JSON 里 ftxt-organic result", () => {
  const state = { data: { entities: { r1: { id: { service: "ftxt-organic", type: "result" }, data: { snippet: { url: "https://example.cz/a", title: "Titulek", description: "Pop 2024-01-02" } } } } } };
  const esc = JSON.stringify(state).replace(/&/g, "&amp;").replace(/"/g, "&quot;");
  const html = `<script id="renderer-state-data" data-state="${esc}"></script>`;
  const out = extractSeznam(html);
  assert.equal(out.length, 1);
  assert.equal(out[0].url, "https://example.cz/a");
  assert.equal(out[0].title, "Titulek");
});

test("extractDaum：c-card + c-title data-href + footer 日期", () => {
  const html = `<c-card><c-title data-href="https://ext.example/d">다음 제목</c-title><c-contents-desc>설명 2024-06-07</c-contents-desc></c-card>`;
  const out = extractDaum(html);
  assert.equal(out.length, 1);
  assert.equal(out[0].url, "https://ext.example/d");
  assert.equal(out[0].title, "다음 제목");
});

test("extractBilibili：只取 video 组，剥 <em> 高亮，升 https，pubdate→ISO", () => {
  const json = JSON.stringify({
    code: 0,
    data: { result: [
      { result_type: "video", data: [{ title: '<em class="keyword">DeepSeek</em> 教程', arcurl: "//www.bilibili.com/video/BV1xx", description: "简介", pubdate: 1735689600 }] },
      { result_type: "media_bangumi", data: [{ title: "不该出现", arcurl: "//skip.example" }] },
    ] },
  });
  const out = extractBilibili(json);
  assert.equal(out.length, 1);
  assert.equal(out[0].url, "https://www.bilibili.com/video/BV1xx");
  assert.equal(out[0].title, "DeepSeek 教程");
  assert.equal(out[0].publishedAt, "2025-01-01");
});

test("extractBilibili：非零 code / 非法 JSON 抛错", () => {
  assert.throws(() => extractBilibili("{not json"));
  assert.throws(() => extractBilibili(JSON.stringify({ code: -412, message: "risk" })));
});

test("extractGoogleNews：RSS item link/title/pubDate/source，拒实体声明", () => {
  const xml = `<rss><channel><item><link>https://news.example/a</link><title>Headline</title><pubDate>Mon, 01 Jan 2024 00:00:00 GMT</pubDate><description>body</description><source>Outlet</source></item></channel></rss>`;
  const out = extractGoogleNews(xml);
  assert.equal(out.length, 1);
  assert.equal(out[0].url, "https://news.example/a");
  assert.equal(out[0].publisher, "Outlet");
  assert.equal(out[0].publishedAt, "2024-01-01");
  assert.deepEqual(extractGoogleNews(`<!DOCTYPE rss><!ENTITY x "y"><item><link>https://a.example</link><title>t</title></item>`), []);
});

test("extractMwmbl：JSON 数组富文本拼接", () => {
  const json = JSON.stringify([{ url: "https://x.example/1", title: [{ value: "T" }, { value: "1" }], extract: [{ value: "E" }, { value: "x" }] }, { url: "notaurl", title: [{ value: "skip" }] }]);
  const out = extractMwmbl(json);
  assert.equal(out.length, 1);
  assert.equal(out[0].url, "https://x.example/1");
  assert.equal(out[0].title, "T1");
  assert.equal(out[0].snippet, "Ex");
});
