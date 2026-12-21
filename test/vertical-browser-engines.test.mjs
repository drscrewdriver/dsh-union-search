// 0.41.85（2026-12-21 真机复验解锁）：6 个国内浏览器垂直档的端到端回归。
//
// 真实 DOM 现况（fixture 来源写在 test/fixtures/engines/vertical-*.html 头部；capture 脚本在
// .agents/plans/union-search-verticals/evidence/2026-12-21/scripts/capture-vertical-fixtures.mjs）：
//   - 百度 news / baike / image / video：Chrome 真机全部有结果、无滑块（旧记录 12-03 的滑块未复现）
//   - 360 video：真入口是 tv.360kan.com/s?q=（so.com src=video 仍是广告/下载混排）
//   - 搜狗 news：ego-lite profile 9 卡；新 Chrome profile 仍 302 /captcha（引擎必须如实报 bot-wall）
// 本文件不联网：给 searchBrowserProvider 注入假 browser-fetch 服务，喂真机截取的 DOM fixture。
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const fix = (f) => readFileSync(path.join(here, "fixtures", "engines", f), "utf8");
const host = await import("../lib/index.js");
const {
  ALL_ENGINES, BROWSER_PROVIDER_IDS, SERP_ENGINES, SLOT_SERP,
  searchBrowserProvider, browserSearch, routeEngines, slotOf,
} = host;

function fakeSvc(html, url = "https://example.test/", extra = {}) {
  return {
    async fetchRenderedHtml() {
      return { ok: true, url, finalUrl: url, statusCode: 200, html };
    },
    ...extra,
  };
}

// ── 注册面 ────────────────────────────────────────────────────────────────
test("注册面：6 个国内垂直浏览器档进入 ALL_ENGINES，并按槽打 ENGINE_TAGS；不进普通 web 自动链", () => {
  const want = {
    baidu_news_browser: "news", baidu_baike_browser: "baike", baidu_image_browser: "image",
    baidu_video_browser: "video", sogou_news_browser: "news", so360_video_browser: "video",
  };
  const auto = routeEngines("DeepSeek Harness", {});
  for (const [id, slot] of Object.entries(want)) {
    assert.ok(ALL_ENGINES.includes(id), `${id} 未注册`);
    assert.ok(BROWSER_PROVIDER_IDS[id], `${id} 缺 provider 映射`);
    assert.ok(SERP_ENGINES[BROWSER_PROVIDER_IDS[id]], `${id} 没有可跑的 SERP engine`);
    assert.equal(slotOf(id), slot, `${id} slot`);
    assert.ok(!auto.includes(id), `${id} 是显式专用垂直档，不应进入普通 web 自动链`);
  }
  // 仍是 blocked/pending 的格不得被注册成 live 引擎
  for (const id of ["sogou_baike_browser", "sogou_image_browser", "google_image_browser"]) {
    assert.ok(!ALL_ENGINES.includes(id), `${id} 未过证据门禁，不应注册`);
  }
});

// ── 百度 news ─────────────────────────────────────────────────────────────
test("百度资讯：真机 10 张结果卡（含 1 张 .result.old-pmd）→ 标题/直链可用", async () => {
  const html = fix("vertical-baidu-news.html");
  const svc = fakeSvc(html);
  const res = await searchBrowserProvider("baidu_news", svc, "DeepSeek Harness", 10);
  assert.ok(res.sources.length >= 8, `期望 ≥8 条，实际 ${res.sources.length}`);
  for (const s of res.sources) {
    assert.match(s.url, /^https?:\/\//, `url 非法: ${s.url}`);
    assert.ok(s.title && s.title.length > 2, "缺标题");
    assert.ok(!/baidu\.com\/link/.test(s.url), "不该出现跳转壳");
  }
  assert.ok(res.sources.some((s) => /deepseek\.com\/harness/.test(s.url)), "应有 deepseek 官网结果");
  assert.ok(res.sources.some((s) => /baike\.baidu\.com\/item/.test(s.url)), "应抽到 .result.old-pmd 那张百科卡");
});

// ── 百度 baike ────────────────────────────────────────────────────────────
test("百度百科：searchword 10 张词条卡（a.result-title + .result-content）", async () => {
  const res = await searchBrowserProvider("baidu_baike", fakeSvc(fix("vertical-baidu-baike.html")), "DeepSeek Harness", 10);
  assert.ok(res.sources.length >= 8, `期望 ≥8 条，实际 ${res.sources.length}`);
  for (const s of res.sources) {
    assert.match(s.url, /baike\.baidu\.com\/item\//, `不是词条直链: ${s.url}`);
    assert.ok(s.title && /百科|Harness|DeepSeek/i.test(s.title), `标题异常: ${s.title}`);
  }
  assert.ok(res.sources.some((s) => s.snippet && s.snippet.length > 10), "应抽到 result-content 摘要");
});

// ── 百度 image ────────────────────────────────────────────────────────────
test("百度图片：30 个 cell 中 20 张带 alt 的图 → title=alt，url=detail href 的 fromurl 源页（二次解码）", async () => {
  const res = await searchBrowserProvider("baidu_image", fakeSvc(fix("vertical-baidu-image.html")), "DeepSeek Harness", 20);
  assert.equal(res.sources.length, 20, "真机 fixture 应有 20 张带 alt 的图");
  for (const s of res.sources) {
    assert.ok(s.title && s.title.length > 3, "缺 alt 标题");
    assert.match(s.url, /^https?:\/\//, `url 非法: ${s.url}`);
    assert.ok(!/image\.baidu\.com\/search\/detail/.test(s.url), "不该把详情壳页当结果 URL");
  }
  assert.ok(res.sources.some((s) => /163\.com/.test(s.url)), "应解出 fromurl 的 163 源页");
  assert.ok(res.sources.some((s) => /bilibili\.com/.test(s.url)), "应解出 fromurl 的 bilibili 源页");
});

// ── 百度 video（跳转壳逐条解析） ───────────────────────────────────────────
test("百度视频：10 张视频卡；href 是 baidu.com/link 壳 → resolveLinks 逐条换成真链，壳不外泄", async () => {
  const html = fix("vertical-baidu-video.html");
  let called = 0;
  const seenShell = [];
  const svc = fakeSvc(html, undefined, {
    async resolveUrl(req) {
      called += 1;
      seenShell.push(req.url);
      return { ok: true, url: `https://www.bilibili.com/video/BVfixture${called}/` };
    },
  });
  const res = await searchBrowserProvider("baidu_video", svc, "DeepSeek Harness", 10);
  assert.ok(res.sources.length >= 8, `期望 ≥8 条（默认 resolveLinks=10），实际 ${res.sources.length}`);
  assert.equal(called, res.sources.length, "每条结果都应经 resolveUrl 解析");
  assert.ok(seenShell.every((u) => /^https?:\/\/www\.baidu\.com\/link\?url=/.test(u)), "传给 resolveUrl 的应是 baidu link 壳");
  for (const s of res.sources) {
    assert.match(s.url, /^https:\/\/www\.bilibili\.com\/video\/BVfixture\d+\/$/);
    assert.ok(s.title && s.title.length > 2, "缺视频标题");
  }
});

test("百度视频：transport 不提供 resolveUrl → 明确失败，绝不退回壳 URL", async () => {
  const svc = fakeSvc(fix("vertical-baidu-video.html")); // 故意没有 resolveUrl
  await assert.rejects(
    () => searchBrowserProvider("baidu_video", svc, "DeepSeek Harness", 10),
    /resolve-failed|跳转壳解析不可用/,
  );
});

// ── 搜狗 news ─────────────────────────────────────────────────────────────
test("搜狗资讯：zixun 入口 9 张新闻卡（li.result-card-wrap / .news-title）→ 标题+发布方直链", async () => {
  const res = await searchBrowserProvider("sogou_news", fakeSvc(fix("vertical-sogou-news.html")), "DeepSeek Harness", 10);
  // 2026-12-21 真机 fixture 是 ego-lite profile 的 9 张卡（findings 二轮）；此前断言写 6 与 fixture 不一致。
  assert.equal(res.sources.length, 9);
  for (const s of res.sources) {
    assert.match(s.url, /^https:\/\/(new\.qq\.com|www\.bjnews\.com\.cn|finance\.sina\.com\.cn|m\.jiemian\.com|www\.thepaper\.cn|www\.163\.com)\//, `发布方链接异常: ${s.url}`);
    assert.ok(s.title && s.title.length > 4, "缺新闻标题");
  }
  assert.ok(res.sources.some((s) => /DeepSeek终于/.test(s.title)));
});

test("搜狗资讯：落到 /captcha 时如实报 bot-wall（不伪装成 0 结果）", async () => {
  const captcha = `<!DOCTYPE html><html><head><title>搜狗搜索</title></head><body><div>请输入验证码</div></body></html>`;
  const svc = {
    async fetchRenderedHtml() {
      return { ok: true, url: "https://www.sogou.com/captcha/?m=1&antip=new_hd", finalUrl: "https://www.sogou.com/captcha/?m=1&antip=new_hd", statusCode: 200, html: captcha };
    },
  };
  const res = await browserSearch(svc, { engine: "sogou_news", query: "DeepSeek Harness", maxResults: 10 });
  assert.equal(res.ok, false);
  assert.equal(res.code, "bot-wall");
  assert.match(res.message, /captcha|anti-bot/i);
});

// ── 360 video（tv.360kan.com） ────────────────────────────────────────────
test("360 视频：tv.360kan.com 真机 fixture → 只留 a.v-item 视频卡，广告/相关搜索被自然跳过", async () => {
  const res = await searchBrowserProvider("so360_video", fakeSvc(fix("vertical-so360-video.html")), "DeepSeek Harness", 20);
  assert.ok(res.sources.length >= 5, `期望 ≥5 条，实际 ${res.sources.length}`);
  for (const s of res.sources) {
    assert.match(s.url, /^https?:\/\/(www\.360kuai\.com|www\.iqiyi\.com|www\.bilibili\.com|v\.qq\.com|www\.mgtv\.com)\//, `视频链接异常: ${s.url}`);
    assert.ok(s.title && s.title.length > 3, "缺视频标题");
    assert.ok(s.snippet && /·/.test(s.snippet), `缺「来源 · 日期」(.v-item__extra): ${s.snippet}`);
  }
  assert.ok(!res.sources.some((s) => /本地部署a|广告/.test(s.title)), "广告卡不应进入结果");
  assert.match(SLOT_SERP.so360.video.buildUrl("x"), /^https:\/\/tv\.360kan\.com\/s\?q=/);
});
