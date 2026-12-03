// browser-serp 单测：MVP 验收 M1–M4 的离线版
//
// 全部用 stub svc（不碰真浏览器）——真机验证另开一段（test 只保证「抽取+判定」正确）。
// fixture 与 row-extract.test.mjs 共用真机采集的 DOM 形态。
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { browserSearch, listSerpEngines, SERP_ENGINES, UNSUPPORTED_SERP_ENGINES, BROWSER_PROVIDER_IDS, BROWSER_EXPLICIT_ONLY, BROWSER_FALLBACK_ENGINES, yandexLang } from "../lib/index.js";

// ── 真机 fixture：百度 SERP（20 容器里取 6 个代表各 tpl）─────────────────
const BAIDU_HTML = `<html><body>
<div id="content_left">
  <div class="result c-container" tpl="www_index" mu="https://www.deepseek.com/harness/">
    <h3 class="t"><a href="http://www.baidu.com/link?url=BBB">DeepSeek Harness|共探智能上限</a></h3>
    <div class="c-abstract">Harness 现在,开箱即用</div>
  </div>
  <div class="result c-container" tpl="www_index" mu="https://zhuanlan.zhihu.com/p/2109051261307860970">
    <h3 class="t"><a href="http://www.baidu.com/link?url=CCC">DeepSeek Harness 是什么?怎么用?</a></h3>
    <div class="c-abstract">DeepSeek Harness 在 2026年8月13日开源</div>
  </div>
  <div class="result c-container" tpl="www_index" mu="https://github.com/deepseek-ai/harness">
    <h3 class="t"><a href="http://www.baidu.com/link?url=DDD">deepseek-ai/harness - GitHub</a></h3>
  </div>
  <div class="result c-container" tpl="www_index" mu="https://news.ycombinator.com/item?id=1">
    <h3 class="t"><a href="http://www.baidu.com/link?url=EEE">DeepSeek Harness on Hacker News</a></h3>
  </div>
  <div class="result c-container" tpl="www_index" mu="https://www.zhihu.com/question/999">
    <h3 class="t"><a href="http://www.baidu.com/link?url=FFF">如何评价 DeepSeek Harness - 知乎</a></h3>
  </div>
  <div class="result c-container" tpl="sg_kg_entity_san" mu="https://baike.baidu.com/item/DeepSeek%20Harness/68533699">
    <h3 class="t"><a href="http://www.baidu.com/link?url=AAA">DeepSeek Harness - 百度百科</a></h3>
    <div class="c-abstract">深度求索公司推出的智能体运行时框架</div>
  </div>
  <div class="result c-container" tpl="recommend_list" mu="http://28608.recommend_list.baidu.com">
    <div>大家还在搜 deepseek电脑版 deepseek官网下载</div>
  </div>
</div></body></html>`;

// ── 真机 fixture：百度验证码页（落点 URL 就带 wappass 签名）────────────
const BAIDU_CAPTCHA_HTML = `<html><head><title>百度安全验证</title></head>
<body><div class="vcode-body">请完成安全验证</div></body></html>`;

// ── 真机 fixture：360 / 搜狗 ────────────────────────────────────────────
const SO360_HTML = `<ul>
  <li class="res-list">
    <h3 class="res-title"><a href="https://www.so.com/link?m=xxx" data-mdurl="https://www.deepseek.com/harness/">DeepSeek Harness官网</a></h3>
    <p class="res-desc">开箱即用，一切皆插件。</p>
  </li>
  <li class="res-list">
    <h3 class="res-title"><a href="https://news.so.com/link?m=yyy" data-mdurl="https://deepseek.csdn.net/6a82c440.html">CSDN 文章</a></h3>
  </li>
  <li class="res-list">
    <h3 class="res-title"><a href="https://www.so.com/link?m=zzz">只有壳没真链</a></h3>
  </li>
</ul>`;

const SOGOU_HTML = `<div class="results">
  <div class="vrwrap">
    <h3><a class="r-sech" data-url="https://www.deepseek.com/harness/" href="/link?url=X">DeepSeek Harness</a></h3>
    <div class="text-layout">开箱即用</div>
  </div>
  <div class="vrwrap">
    <h3><a class="r-sech" data-url="https://github.com/deepseek-ai/harness" href="/link?url=Y">GitHub</a></h3>
  </div>
</div>`;

/** 造一个只回固定 html 的 stub svc。 */
function stubSvc(html, opts = {}) {
  return {
    calls: [],
    async fetchRenderedHtml(req) {
      this.calls.push(req);
      if (opts.throw) throw new Error(opts.throw);
      if (opts.fail) return { ok: false, error: opts.fail };
      return {
        ok: true,
        finalUrl: opts.finalUrl ?? req.url,
        statusCode: opts.statusCode ?? 200,
        html,
        truncated: opts.truncated ?? false,
        ...(opts.humanCheck !== undefined ? { humanCheck: opts.humanCheck } : {}),
      };
    },
  };
}

// ── M1：baidu 能出 sources[]，带 url/title ──────────────────────────────
test("browserSearch: baidu 返回带 url/title 的 sources", async () => {
  const svc = stubSvc(BAIDU_HTML);
  const res = await browserSearch(svc, { engine: "baidu", query: "DeepSeek Harness" });
  assert.equal(res.ok, true, res.ok ? "" : `${res.code}: ${res.message}`);
  assert.ok(Array.isArray(res.value.sources));
  assert.ok(res.value.sources.length >= 5, `期望 ≥5 条，实际 ${res.value.sources.length}`);
  for (const s of res.value.sources) {
    assert.match(s.url, /^https:\/\//);
    assert.ok(typeof s.title === "string" && s.title.length > 0);
  }
});

// ── M2：sources 里零跳转壳 ──────────────────────────────────────────────
test("browserSearch: baidu sources 零 baidu.com/link 跳转壳", async () => {
  const svc = stubSvc(BAIDU_HTML);
  const res = await browserSearch(svc, { engine: "baidu", query: "q" });
  assert.equal(res.ok, true);
  for (const s of res.value.sources) {
    assert.doesNotMatch(s.url, /baidu\.com\/link/i, `跳转壳漏出来了: ${s.url}`);
  }
});

// ── 百科卡：数据层保留，呈现层默认隐藏（用户决定）──────────────────────
test("browserSearch: 百科卡在数据层保留 / 呈现层默认隐藏 / 可显式放开", async () => {
  const svc = stubSvc(BAIDU_HTML);
  const hidden = await browserSearch(svc, { engine: "baidu", query: "q" });
  assert.equal(hidden.ok, true);
  // 数据层：百科 + 聚合都在
  assert.equal(hidden.value.kindCounts.baike, 1, `kindCounts: ${JSON.stringify(hidden.value.kindCounts)}`);
  assert.equal(hidden.value.kindCounts.aggregate, 1);
  assert.equal(hidden.value.allCount, 7);
  // 呈现层：默认只有 web
  assert.ok(hidden.value.sources.every((s) => s.kind === "web"));
  assert.equal(hidden.value.visibleCount, 5);

  // 放开百科 + 聚合
  const shown = await browserSearch(svc, {
    engine: "baidu",
    query: "q",
    includeKinds: ["web", "baike", "aggregate"],
  });
  assert.equal(shown.ok, true);
  assert.equal(shown.value.visibleCount, 7);
  assert.ok(shown.value.sources.some((s) => s.kind === "baike"));
});

// ── 真机缺陷回归：new_baikan_index 落在 nourl.ubs → 必须 aggregate，不能当 baike ──
// 2026-11-30 真机抓到：nourl.ubs.baidu.com/61344 是「不可点」的百科占位卡，
// 早期按 tpl 先判 → 被标 baike → 混进默认呈现层。修法：URL 可点性优先于 tpl。
test("browserSearch: 无真链的百科占位卡（nourl.ubs）标 aggregate 而非 baike", async () => {
  const html = `<div id="content_left">
    <div class="result c-container" tpl="sg_kg_entity_san" mu="https://baike.baidu.com/item/Real/1">
      <h3 class="t"><a href="http://www.baidu.com/link?url=A">真百科卡</a></h3>
    </div>
    <div class="result c-container" tpl="new_baikan_index" mu="http://nourl.ubs.baidu.com/61344">
      <h3 class="t"><a href="http://www.baidu.com/link?url=B">百科占位卡（无真链）</a></h3>
    </div>
    <div class="result c-container" tpl="www_index" mu="https://example.com/a">
      <h3 class="t"><a href="http://www.baidu.com/link?url=C">真网页</a></h3>
    </div>
  </div>`;
  const res = await browserSearch(stubSvc(html), { engine: "baidu", query: "q", includeKinds: ["web", "baike", "aggregate"] });
  assert.equal(res.ok, true);
  const placeholder = res.value.sources.find((s) => s.url.includes("nourl.ubs"));
  assert.ok(placeholder, "占位卡应保留在数据层");
  assert.equal(placeholder.kind, "aggregate", "占位卡必须是 aggregate（不可点），不能是 baike");
  // 真百科卡仍然是 baike
  const real = res.value.sources.find((s) => s.url.includes("baike.baidu.com"));
  assert.equal(real.kind, "baike");
});

// ── M4：验证码页 → 明确错误，不是空数组 ────────────────────────────────
test("browserSearch: 验证码页返回 bot-wall 而非空数组", async () => {
  const svc = stubSvc(BAIDU_CAPTCHA_HTML, {
    finalUrl: "https://wappass.baidu.com/static/captcha/tuxing.html?ak=x",
  });
  const res = await browserSearch(svc, { engine: "baidu", query: "q" });
  assert.equal(res.ok, false);
  assert.equal(res.code, "bot-wall");
  assert.match(res.message, /captcha|verification/i);
  // 落点信息要带上，方便人判断
  assert.match(res.value.finalUrl, /wappass/);
});

// ── 选择器 0 命中 → empty-serp（不是静默空数组，且带落点）──────────────
test("browserSearch: 选择器 0 命中返回 empty-serp 并带 finalUrl", async () => {
  const svc = stubSvc("<html><body><p>nothing here</p></body></html>");
  const res = await browserSearch(svc, { engine: "baidu", query: "q" });
  assert.equal(res.ok, false);
  assert.equal(res.code, "empty-serp");
  assert.match(res.message, /no result containers matched/);
  assert.ok(res.value.finalUrl);
});

// ── 0.39.0-rc.1（task_A.2）：empty-serp 必须说出「落到哪了」────────────────
// 为什么这条重要：抽取 0 命中最常见的原因不是选择器改版，而是页面被重定向
// （地区页 / 免责页 / 首页）。旧文案只字不提落点，排查会照着「选择器变了」一路空转。
test("browserSearch: empty-serp 在落点与请求不同时带上 (landed on <url>)", async () => {
  const landed = "https://www.google.com/webhp?hl=zh-CN";
  const svc = stubSvc("<html><body><p>nothing here</p></body></html>", { finalUrl: landed });
  const res = await browserSearch(svc, { engine: "baidu", query: "q" });
  assert.equal(res.code, "empty-serp");
  assert.match(res.message, /\(landed on /, "缺落点后缀：排查会被引向「选择器改版」: " + res.message);
  assert.ok(res.message.includes(landed), "落点必须是实际落点 URL: " + res.message);
});

test("browserSearch: empty-serp 在落点与请求相同时不加落点后缀（不产生噪音）", async () => {
  // stubSvc 默认 finalUrl = 请求 URL，也就是「没被重定向、就是选择器没命中」这一支。
  const svc = stubSvc("<html><body><p>nothing here</p></body></html>");
  const res = await browserSearch(svc, { engine: "baidu", query: "q" });
  assert.equal(res.code, "empty-serp");
  // 注意：基础文案里本来就有 "the browser landed on a non-result page" 这句，
  // 所以判「有没有落点后缀」必须匹配 `(landed on ` —— 前缀括号是这个后缀的锚。
  assert.ok(!/\(landed on /.test(res.message), "落点等于请求地址时不该加后缀: " + res.message);
});

// ── 0.39.0-rc.3（task_D.1）：撞墙文案要写清「怎么过、过完怎么办」────────────
test("bot-wall 文案写明滑块需人工拖、且过完同 profile 直接重试", async () => {
  const svc = stubSvc(BAIDU_CAPTCHA_HTML, {
    finalUrl: "https://wappass.baidu.com/static/captcha/tuxing.html?ak=x",
  });
  const res = await browserSearch(svc, { engine: "baidu", query: "q" });
  assert.equal(res.code, "bot-wall");
  assert.match(res.message, /slider/i, "要说清是滑块: " + res.message);
  assert.match(res.message, /by hand|manual/i, "要说清必须人工拖（脚本过不去）: " + res.message);
  assert.match(res.message, /reused/i, "要说清同一 profile 会被复用: " + res.message);
  assert.match(res.message, /retry/i, "要给下一步动作：重试: " + res.message);
});

// ── 0.39.0-rc.2（task_B.1/B.2）：humanCheck 假阴性的兜底 ────────────────────
// 根因：百度是**导航到 ds_svcp.html 之后**才渲染滑块 UI，transport 探针在 t≈0ms
// 跑，那时 DOM 里没有验证特征 → detected:false 是必然的。旧代码在 detected:false
// 时只给 google 跑 fallback，于是百度滑块页落进 empty-serp 被报成「选择器 0 命中」。
const BAIDU_VERIFY_HTML = `<html><head><title>百度安全验证</title></head>
<body><div class="svcp"><p>拖动滑块匹配曲线</p></div></body></html>`;

test("百度：detected:false + 落点 ds_svcp.html 仍判 bot-wall（探针假阴性被兜底）", async () => {
  const svc = stubSvc(BAIDU_VERIFY_HTML, {
    finalUrl: "https://bioc-static.cdn.bcebos.com/pages/ds_svcp.html?ak=1",
    humanCheck: { detected: false, kind: null },
  });
  const res = await browserSearch(svc, { engine: "baidu", query: "q" });
  assert.equal(res.ok, false);
  assert.equal(res.code, "bot-wall", "必须是 bot-wall，不能是 empty-serp: " + JSON.stringify(res).slice(0, 200));
  assert.match(res.message, /baidu-verify/);
  assert.match(res.message, /\(landed on /, "落点要说出来: " + res.message);
});

test("百度：正常 SERP 在 detected:false 下不误判成 bot-wall", async () => {
  const svc = stubSvc(BAIDU_HTML, { humanCheck: { detected: false, kind: null } });
  const res = await browserSearch(svc, { engine: "baidu", query: "DeepSeek Harness" });
  assert.equal(res.ok, true, "正常 SERP 不能被兜底判据误伤: " + JSON.stringify(res).slice(0, 200));
});

test("百度：落点是普通搜索 URL 且无验证文案时不命中兜底", async () => {
  // 「裸 URL 不命中」：既没有 ds_svcp/wappass 落点，html 里也没有验证文案。
  const svc = stubSvc("<html><body><p>nothing here</p></body></html>", {
    finalUrl: "https://www.baidu.com/s?wd=deepseek",
    humanCheck: { detected: false, kind: null },
  });
  const res = await browserSearch(svc, { engine: "baidu", query: "q" });
  assert.equal(res.code, "empty-serp", "应当是 empty-serp（选择器没命中），不是 bot-wall");
});

test("google：detected:false 时 /sorry/ 落点仍被识别（优先级未变，只是兜底面更全）", async () => {
  const svc = stubSvc("<html><body><p>sorry</p></body></html>", {
    finalUrl: "https://www.google.com/sorry/index?continue=x",
    humanCheck: { detected: false, kind: null },
  });
  const res = await browserSearch(svc, { engine: "google", query: "deepseek" });
  assert.equal(res.code, "bot-wall");
  assert.match(res.message, /google-recaptcha/);
});

test("detected:true 时直接采信 kind，不跑 fallback（优先级不变）", async () => {
  // 落点与文案都不是验证页，只有探针说 detected:true + kind —— 结论必须来自探针。
  const svc = stubSvc(BAIDU_HTML, { humanCheck: { detected: true, kind: "captcha" } });
  const res = await browserSearch(svc, { engine: "baidu", query: "q" });
  assert.equal(res.code, "bot-wall");
  assert.match(res.message, /captcha/);
});

// ── 0.39.0-rc.3（task_C.1/C.2）：yandex 的语言参数 ─────────────────────────
// 此前 yandex 的 URL **零语言参数**：同一句中文查询在默认出口下返回俄文为主的 SERP。
// lang 直接影响界面语言与召回语言（比 lr 更贴近「用户说的是中文」这个事实）。
test("yandexLang：优先级 DSH_LANG > DSH_LOCALE > cfg 覆盖 > 兜底 en", () => {
  assert.equal(yandexLang({ DSH_LANG: "zh-CN", DSH_LOCALE: "ja" }, "de"), "zh", "DSH_LANG 最高");
  assert.equal(yandexLang({ DSH_LOCALE: "ja-JP" }, "de"), "ja", "没有 DSH_LANG 时用 DSH_LOCALE");
  assert.equal(yandexLang({}, "de-DE"), "de", "env 都没有时用 cfg 覆盖");
  assert.equal(yandexLang({}, ""), "en", "全空兜底 en（不是 ru：yandex 默认就是俄文，兜成 ru 等于没改）");
});

test("yandexLang：归一化只保留主语言段（zh-CN → zh）", () => {
  // yandex 的 lang 认两字母码，传 zh-CN 它不认、会静默退回默认。
  assert.equal(yandexLang({ DSH_LANG: "zh-CN" }), "zh");
  assert.equal(yandexLang({ DSH_LANG: "ZH_hans" }), "zh", "大小写与下划线都要归一");
  assert.equal(yandexLang({ DSH_LANG: "pt-BR" }), "pt");
});

test("yandex：搜索 URL 带 lang=，且分页 &p= 未被破坏", async () => {
  const prev = { L: process.env.DSH_LANG, C: process.env.DSH_LOCALE };
  process.env.DSH_LANG = "zh-CN";
  delete process.env.DSH_LOCALE;
  try {
    const svc = stubSvc("<html><body></body></html>");
    await browserSearch(svc, { engine: "yandex", query: "深度求索", page: 1 });
    assert.match(svc.calls[0].url, /[?&]lang=zh(&|$)/, "第一页必须带 lang=zh: " + svc.calls[0].url);
    assert.ok(!/[?&]p=/.test(svc.calls[0].url), "第一页不该有 &p=");

    const svc2 = stubSvc("<html><body></body></html>");
    await browserSearch(svc2, { engine: "yandex", query: "深度求索", page: 2 });
    assert.match(svc2.calls[0].url, /[?&]lang=zh(&|$)/, "第二页同样带 lang");
    assert.match(svc2.calls[0].url, /[?&]p=1(&|$)/, "分页 &p=1 不能被语言参数挤掉: " + svc2.calls[0].url);
  } finally {
    if (prev.L === undefined) delete process.env.DSH_LANG; else process.env.DSH_LANG = prev.L;
    if (prev.C === undefined) delete process.env.DSH_LOCALE; else process.env.DSH_LOCALE = prev.C;
  }
});

// ── 服务不在位 → browser-unavailable（不是崩）──────────────────────────
test("browserSearch: 无 browser-fetch 服务时给 browser-unavailable", async () => {
  for (const svc of [null, undefined, {}]) {
    const res = await browserSearch(svc, { engine: "baidu", query: "q" });
    assert.equal(res.ok, false);
    assert.equal(res.code, "browser-unavailable");
    assert.match(res.message, /dsh-browser-cdp/);
  }
});

// ── 参数校验 ────────────────────────────────────────────────────────────
test("browserSearch: 缺 engine/query 报 bad-request", async () => {
  const svc = stubSvc(BAIDU_HTML);
  assert.equal((await browserSearch(svc, { query: "q" })).code, "bad-request");
  assert.equal((await browserSearch(svc, { engine: "baidu" })).code, "bad-request");
  assert.equal((await browserSearch(svc, { engine: "baidu", query: "   " })).code, "bad-request");
});

test("browserSearch: 未知引擎 unknown-engine，已知不支持引擎 engine-unsupported", async () => {
  const svc = stubSvc(BAIDU_HTML);
  const unknown = await browserSearch(svc, { engine: "nosuch", query: "q" });
  assert.equal(unknown.code, "unknown-engine");
  const unsupported = await browserSearch(svc, { engine: "toutiao", query: "q" });
  assert.equal(unsupported.code, "engine-unsupported");
  assert.match(unsupported.message, /not implemented/);
});

// ── fetch 抛错/失败 → fetch-failed（不吞成空结果）──────────────────────
test("browserSearch: fetch 抛错或返回 ok:false 都给 fetch-failed", async () => {
  const thrown = await browserSearch(stubSvc("", { throw: "boom" }), { engine: "baidu", query: "q" });
  assert.equal(thrown.code, "fetch-failed");
  assert.match(thrown.message, /boom/);

  const failed = await browserSearch(stubSvc("", { fail: "timeout" }), { engine: "baidu", query: "q" });
  assert.equal(failed.code, "fetch-failed");
  assert.match(failed.message, /timeout/);
});

// ── 360：子节点 data-mdurl，壳卡自然跳过 ────────────────────────────────
test("browserSearch: so360 从 data-mdurl 取真链，跳过只有 href 壳的卡", async () => {
  const svc = stubSvc(SO360_HTML);
  const res = await browserSearch(svc, { engine: "so360", query: "q" });
  assert.equal(res.ok, true);
  assert.equal(res.value.allCount, 2, `期望 2 条真链，实际 ${res.value.allCount}`);
  for (const s of res.value.sources) {
    assert.doesNotMatch(s.url, /so\.com\/link/);
    assert.match(s.url, /^https:\/\//);
  }
});

// ── 搜狗：.r-sech[data-url]，href 是 /link? 壳 ──────────────────────────
test("browserSearch: sogou 从 .r-sech[data-url] 取真链", async () => {
  const svc = stubSvc(SOGOU_HTML);
  const res = await browserSearch(svc, { engine: "sogou", query: "q" });
  assert.equal(res.ok, true);
  assert.equal(res.value.sources.length, 2);
  for (const s of res.value.sources) {
    assert.doesNotMatch(s.url, /\/link\?/, `搜狗跳转壳漏出: ${s.url}`);
  }
});

// ── URL 构造：query 编码 + 翻页 ────────────────────────────────────────
test("browserSearch: 引擎 URL 正确编码 query 并支持翻页", async () => {
  const svc = stubSvc(BAIDU_HTML);
  await browserSearch(svc, { engine: "baidu", query: "a b&c" });
  assert.match(svc.calls[0].url, /wd=a%20b%26c/);

  const paged = stubSvc(BAIDU_HTML);
  await browserSearch(paged, { engine: "baidu", query: "q", page: 3 });
  assert.match(paged.calls[0].url, /pn=20/);
});

// ── maxResults 上限生效 ────────────────────────────────────────────────
test("browserSearch: maxResults 生效且夹在 1~50", async () => {
  const svc = stubSvc(BAIDU_HTML);
  const small = await browserSearch(svc, { engine: "baidu", query: "q", maxResults: 2 });
  assert.equal(small.value.sources.length, 2);

  const big = await browserSearch(svc, { engine: "baidu", query: "q", maxResults: 999 });
  // 上限 50，但只有 5 条 web，所以还是 5
  assert.equal(big.value.visibleCount, 5);
});

// ── 引擎表自洽 ─────────────────────────────────────────────────────────
test("listSerpEngines/SERP_ENGINES: id 与 key 一致，不支持表不重叠", () => {
  const list = listSerpEngines();
  assert.ok(list.length >= 3);
  for (const e of list) {
    assert.equal(SERP_ENGINES[e.id].id, e.id);
    assert.ok(e.label);
  }
  // 已支持 / 已知不支持 不得重叠
  const supported = new Set(Object.keys(SERP_ENGINES));
  for (const id of UNSUPPORTED_SERP_ENGINES) {
    assert.ok(!supported.has(id), `${id} 同时出现在支持与不支持表`);
  }
});

// ── rc.3：humanCheck 双路径 + 指引文案（0.22.0-rc.3）──────────────────────
test("rc.3: humanCheck.detected=true 直接采信，即使关键词层漏判也报 bot-wall", async () => {
  // 关键词层故意喂「干净」HTML：老逻辑漏判，humanCheck 兜住
  const svc = stubSvc("<html><body>looks clean</body></html>", {
    humanCheck: { detected: true, kind: "captcha" },
  });
  const res = await browserSearch(svc, { engine: "baidu", query: "q" });
  assert.equal(res.ok, false);
  assert.equal(res.code, "bot-wall");
});

test("rc.3: humanCheck.detected=false 且关键词层也没命中 → 正常抽取", async () => {
  const svc = stubSvc(BAIDU_HTML, { humanCheck: { detected: false, kind: null } });
  const res = await browserSearch(svc, { engine: "baidu", query: "q" });
  assert.equal(res.ok, true);
});

test("rc.3: humanCheck 字段缺失（老 transport）→ 退回关键词路径", async () => {
  const svc = stubSvc("<html><body>百度安全验证 wappass</body></html>", {
    finalUrl: "https://wappass.baidu.com/static/captcha/tuxing.html?ak=x",
    // 不带 humanCheck —— 模拟 1.16.0 老 transport
  });
  const res = await browserSearch(svc, { engine: "baidu", query: "q" });
  assert.equal(res.ok, false);
  assert.equal(res.code, "bot-wall");
});

test("rc.3: bot-wall 文案带 SERP URL 与 ego-LITE 措辞", async () => {
  const svc = stubSvc("<html><body>wall</body></html>", {
    humanCheck: { detected: true, kind: "captcha" },
  });
  const res = await browserSearch(svc, { engine: "baidu", query: "DeepSeek Harness" });
  assert.equal(res.code, "bot-wall");
  assert.match(res.message, /ego-LITE/);
  assert.match(res.message, /NOT your ego app/);
  assert.match(res.message, /www\.baidu\.com\/s\?/); // SERP URL 在文案里
});

test("rc.3: SERP 请求带引擎首页 referer", async () => {
  const svc = stubSvc(BAIDU_HTML);
  await browserSearch(svc, { engine: "baidu", query: "q" });
  assert.equal(svc.calls[0].headers?.referer, "https://www.baidu.com/");
});

test("rc.3: 截断 notes 用中文显性措辞", async () => {
  const svc = stubSvc(BAIDU_HTML, { truncated: true });
  const res = await browserSearch(svc, { engine: "baidu", query: "q" });
  assert.equal(res.ok, true);
  assert.ok(res.value.notes.some((n) => n.includes("结果可能不全")));
});
// ── 落点 URL 必须出现在 bot-wall 文案里（obscura 实测 run3 形态）────────
test("bot-wall 文案带上实际落点（obscura run3：跳 ds_svcp 中间页）", async () => {
  const svc = stubSvc("<html><head><title>百度安全验证</title></head><body></body></html>", {
    finalUrl: "https://bioc-static.cdn.bcebos.com/pages/ds_svcp.html?backurl=x",
  });
  const res = await browserSearch(svc, { engine: "baidu", query: "dsh plugin" });
  assert.equal(res.ok, false);
  assert.equal(res.code, "bot-wall");
  assert.match(res.message, /landed on .*ds_svcp\.html/);
  assert.equal(res.value.finalUrl, "https://bioc-static.cdn.bcebos.com/pages/ds_svcp.html?backurl=x");
});


// ── rc.4 / task_3.1：Yandex 真机 fixture（2026-12-01 走代理 + 有头采集）──────
// fixture 是从真机页面（200 / 584 KB）里切下来的 4 个 .serp-item，不是手写 HTML——
// 手写 HTML 只能证明「选择器写对了我的想象」，证明不了「真页面上能抽出东西」。
const YANDEX_HTML = readFileSync(new URL("./fixtures/engines/yandex-serp-deepseek.html", import.meta.url), "utf8");

test("yandex：真机 fixture 抽出 ≥3 条真链，且不把搜索引擎自身域名当结果", async () => {
  const calls = [];
  const svc = {
    fetchRenderedHtml: async (req) => {
      calls.push(req);
      return { ok: true, finalUrl: req.url, statusCode: 200, html: YANDEX_HTML, truncated: false, humanCheck: { detected: false, kind: null } };
    },
  };
  const res = await browserSearch(svc, { engine: "yandex", query: "deepseek" });
  assert.equal(res.ok, true, JSON.stringify(res).slice(0, 300));
  assert.ok(calls[0].url.includes("yandex.com/search/?text=deepseek"), "URL 拼接: " + calls[0].url);
  assert.equal(calls[0].headers.referer, "https://yandex.com/");
  // rc.7：外网档有头 + 代理 + 冷 profile 真机要 28–30 s，30 s 预算卡边界 → 45 s
  assert.equal(calls[0].timeoutMs, 45_000);
  const v = res.value;
  assert.ok(v.sources.length >= 3, "行数 " + v.sources.length + " < 3");
  for (const s of v.sources) {
    assert.match(s.url, /^https?:\/\//, "必须是绝对真链: " + s.url);
    assert.ok(!/(^|\.)yandex\.(com|ru)$/.test(new URL(s.url).hostname), "引擎自身域名不得当结果: " + s.url);
    assert.ok(s.title && s.title.length > 0, "标题不得为空: " + s.url);
  }
  assert.ok(v.sources.some((s) => /deepseek\.com/.test(s.url)), "真机首屏必然有 deepseek.com 结果");
  assert.ok(v.sources.every((s) => s.kind === "web"), "默认呈现层只留 web");
});


// ── rc.8：Mojeek 真机 fixture（2026-12-01 代理 30987 + 有头 + 人工过验证码后采集）──
const MOJEEK_HTML = readFileSync(new URL("./fixtures/engines/mojeek-serp-deepseek.html", import.meta.url), "utf8");

test("mojeek：真机 fixture 抽出 ≥3 条真链，且不把 mojeek 自身域名当结果", async () => {
  const calls = [];
  const svc = {
    fetchRenderedHtml: async (req) => {
      calls.push(req);
      return { ok: true, finalUrl: req.url, statusCode: 200, html: MOJEEK_HTML, truncated: false, humanCheck: { detected: false, kind: null } };
    },
  };
  const res = await browserSearch(svc, { engine: "mojeek", query: "deepseek" });
  assert.equal(res.ok, true, JSON.stringify(res).slice(0, 300));
  assert.ok(calls[0].url.includes("mojeek.com/search?q=deepseek"), "URL 拼接: " + calls[0].url);
  const v = res.value;
  assert.ok(v.sources.length >= 3, "行数 " + v.sources.length + " < 3");
  for (const s of v.sources) {
    assert.match(s.url, /^https?:\/\//);
    assert.ok(!/(^|\.)mojeek\.com$/.test(new URL(s.url).hostname), "引擎自身域名不得当结果: " + s.url);
    assert.ok(s.title && s.title.length > 0, "标题不得为空: " + s.url);
  }
  assert.ok(v.sources.some((s) => /deepseek\.com/.test(s.url)));
});


// ── rc.9：Ecosia 真机 fixture（2026-12-01 人工过 Cloudflare 后采集）──────────────
const ECOSIA_HTML = readFileSync(new URL("./fixtures/engines/ecosia-serp-deepseek.html", import.meta.url), "utf8");

test("ecosia：真机 fixture 抽出 ≥3 条真链，且不吃 learn-more/report 噪音链接", async () => {
  const calls = [];
  const svc = {
    fetchRenderedHtml: async (req) => {
      calls.push(req);
      return { ok: true, finalUrl: req.url, statusCode: 200, html: ECOSIA_HTML, truncated: false, humanCheck: { detected: false, kind: null } };
    },
  };
  const res = await browserSearch(svc, { engine: "ecosia", query: "deepseek" });
  assert.equal(res.ok, true, JSON.stringify(res).slice(0, 300));
  assert.ok(calls[0].url.includes("ecosia.org/search?q=deepseek"), "URL 拼接: " + calls[0].url);
  const v = res.value;
  assert.ok(v.sources.length >= 3, "行数 " + v.sources.length + " < 3");
  for (const s of v.sources) {
    assert.match(s.url, /^https?:\/\//);
    assert.ok(!/support\.(ecosia|google)\./.test(s.url), "学到/举报这类噪音链接不得当结果: " + s.url);
    assert.ok(!/(^|\.)ecosia\.org$/.test(new URL(s.url).hostname), "引擎自身域名不得当结果: " + s.url);
    assert.ok(s.title && s.title.length > 0, "标题不得为空");
  }
  assert.ok(v.sources.some((s) => /deepseek\.com/.test(s.url)));
});

// ── rc.11：Brave 转正（真链需逐条跟随 /go/v1）─────────────────────────────
// fixture 来自真机 20 张卡里切的 4 张 data-type=web 卡（13 KB）。
// 关键契约：**绝不把 /go/v1 壳当结果交出去**——解析不出来就丢，一条都不剩时明确失败。
const BRAVE_HTML = readFileSync(new URL("./fixtures/engines/brave-serp-deepseek.html", import.meta.url), "utf8");

function braveSvc(onResolve) {
  const calls = [];
  const svc = {
    fetchRenderedHtml: async (req) => {
      calls.push(req);
      return { ok: true, finalUrl: req.url, statusCode: 200, html: BRAVE_HTML, truncated: false, humanCheck: { detected: false, kind: null } };
    },
  };
  if (onResolve) svc.resolveUrl = onResolve;
  return { calls, svc };
}

test("brave：transport 没有 resolveUrl 时明确失败，绝不退回 /go/v1 壳", async () => {
  const { svc } = braveSvc(null);
  const res = await browserSearch(svc, { engine: "brave", query: "deepseek" });
  assert.equal(res.ok, false, "不得交壳");
  assert.equal(res.code, "resolve-failed");
  assert.match(res.message, /resolveUrl/, "错误里要说清缺什么");
});

test("brave：真链逐条展开，结果里只有真地址（默认前 5 条）", async () => {
  const seen = [];
  const { calls, svc } = braveSvc(async (req) => {
    seen.push(req);
    return { ok: true, url: `https://real.example/r${seen.length}` };
  });
  const res = await browserSearch(svc, { engine: "brave", query: "deepseek", proxy: "http://127.0.0.1:30987", slotKey: "proxy", headless: false });
  assert.equal(res.ok, true, JSON.stringify(res).slice(0, 300));
  assert.ok(calls[0].url.includes("search.brave.com/search?q=deepseek"), "URL 拼接: " + calls[0].url);
  // fixture 只有 4 张 web 卡 → 全部展开；默认上限 5 的裁剪由下面的 resolveLinks=2 用例覆盖
  assert.equal(seen.length, 4, "4 张卡应全部展开");
  // 出口一路透传到解析调用：有头 + 代理 + 槽键（否则解析会落到直连/无头实例）
  assert.equal(seen[0].quickSearchOptions.proxy, "http://127.0.0.1:30987");
  assert.equal(seen[0].quickSearchOptions.slotKey, "proxy");
  // 1.22.0：显式 headless:false 在透传前归一化成三态 "headed"（同一个意思，说得更直白；
  // 也让「钉死无头」的 "headless" 有了独立表达，不再和「有头」共用一个布尔的两端）。
  assert.equal(seen[0].quickSearchOptions.headless, "headed");
  for (const s of res.value.sources) {
    assert.match(s.url, /^https:\/\/real\.example\//, "结果必须是真链: " + s.url);
    assert.ok(!s.url.includes("/go/v1"), "绝不能出现跳转壳");
  }
  assert.ok(res.value.notes.some((n) => n.includes("已展开")), "notes 要报告展开情况");
});

test("brave：resolveLinks=2 只展开 2 条，并说明其余未展开", async () => {
  let n = 0;
  const { svc } = braveSvc(async () => { n += 1; return { ok: true, url: `https://real.example/r${n}` }; });
  const res = await browserSearch(svc, { engine: "brave", query: "deepseek", resolveLinks: 2 });
  assert.equal(res.ok, true);
  assert.equal(n, 2);
  assert.equal(res.value.sources.length, 2);
  assert.ok(res.value.notes.some((x) => /其余 \d+ 条未展开/.test(x)), "未展开的条数要说出来");
});

test("brave：解析失败的行被丢弃（不降级成壳），其余照常返回", async () => {
  let n = 0;
  const { svc } = braveSvc(async () => {
    n += 1;
    return n === 1
      ? { ok: false, error: { code: "no-redirect", message: "did not resolve" } }
      : { ok: true, url: `https://real.example/r${n}` };
  });
  const res = await browserSearch(svc, { engine: "brave", query: "deepseek", resolveLinks: 3 });
  assert.equal(res.ok, true);
  assert.equal(res.value.sources.length, 2, "1 条失败被丢弃，剩 2 条真链");
  assert.ok(res.value.notes.some((x) => /解析失败已丢弃/.test(x)), "失败要记 note");
  assert.ok(res.value.notes.some((x) => /no-redirect/.test(x)), "最后错误要带出来");
});

// ── 0.24.10（browser-google-cookie-split / task_B.5）：Google udm=14 ─────────
// ⚠️ 这里的 HTML 是**按 udm=14 已知结构手写**的最小样本，不是真机采集：
//   本机直连 google.com 超时、profile 里也没有可用代理（2026-12-03 实测），
//   所以「选择器在真页面上命中率如何」这条尚未校准，记在 findings 的 R-1 里。
//   已校准的是**契约**：URL 拼接、显式点名、bot-wall 判定、选择器形状。
const GOOGLE_HTML = `<html><body><div id="rso">
  <div class="MjjYud"><div><a href="https://www.deepseek.com/harness/"><h3>DeepSeek Harness</h3></a>
    <div class="VwiC3b">Harness now, out of the box.</div></div></div>
  <div class="MjjYud"><div><a href="https://github.com/deepseek-ai/harness"><h3>deepseek-ai/harness - GitHub</h3></a>
    <div class="VwiC3b">Open-source agent runtime.</div></div></div>
  <div class="MjjYud"><div><a href="https://zhuanlan.zhihu.com/p/2109051261307860970"><h3>DeepSeek Harness 是什么</h3></a>
    <div data-sncf>知乎专栏</div></div></div>
</div></body></html>`;

test("google_browser：注册为浏览器档且只允许显式点名", async () => {
  assert.equal(BROWSER_PROVIDER_IDS.google_browser, "google");
  assert.ok(BROWSER_EXPLICIT_ONLY.includes("google_browser"), "必须显式点名才跑");
  assert.ok(!BROWSER_FALLBACK_ENGINES.includes("google_browser"), "不得进自动回退链");
  assert.ok(listSerpEngines().some((e) => e.id === "google"), "listSerpEngines 应能看到 google");
});

test("google_browser：URL 走 udm=14（Web 档）且带页码偏移", async () => {
  const calls = [];
  const svc = { fetchRenderedHtml: async (req) => { calls.push(req);
    return { ok: true, finalUrl: req.url, statusCode: 200, html: GOOGLE_HTML, truncated: false, humanCheck: { detected: false, kind: null } }; } };
  const res = await browserSearch(svc, { engine: "google", query: "deepseek harness" });
  assert.equal(res.ok, true, JSON.stringify(res).slice(0, 300));
  // 2026-12-04：google 现在先跑一趟 `/ncr` 预热（建立 No-Country-Redirect 状态），
  // 所以 calls[0] 是预热、calls[1] 才是搜索。顺序本身也是契约，别改成只看最后一条。
  assert.equal(calls.length, 2, "应当恰好两条请求：预热 + 搜索");
  assert.match(calls[0].url, /^https:\/\/www\.google\.com\/ncr$/, "第 0 条必须是 /ncr 预热: " + calls[0].url);
  assert.match(calls[1].url, /google\.com\/search\?q=deepseek%20harness&udm=14/, "URL: " + calls[1].url);
  assert.equal(calls[1].headers.referer, "https://www.google.com/");
  const v = res.value;
  assert.equal(v.sources.length, 3, "三张 MjjYud 卡都应被抽出");
  for (const s of v.sources) {
    assert.match(s.url, /^https?:\/\//, "必须是绝对真链: " + s.url);
    assert.ok(!/(^|\.)google\.com$/.test(new URL(s.url).hostname), "引擎自身域名不得当结果: " + s.url);
  }
});

test("google_browser：/sorry/ 落点判 bot-wall（不是 empty-serp）", async () => {
  const svc = { fetchRenderedHtml: async (req) => ({
    ok: true, finalUrl: "https://www.google.com/sorry/index?continue=xxx", statusCode: 200,
    html: "<html><body>our systems have detected unusual traffic</body></html>", truncated: false,
    humanCheck: { detected: false, kind: null },
  }) };
  const res = await browserSearch(svc, { engine: "google", query: "x" });
  assert.equal(res.ok, false);
  assert.equal(res.code, "bot-wall", "落点 /sorry/ 必须报 bot-wall");
  assert.match(res.message, /captcha/i);
});

test("google_browser：consent 落点同样判 bot-wall", async () => {
  const svc = { fetchRenderedHtml: async (req) => ({
    ok: true, finalUrl: "https://consent.google.com/ml?continue=xxx", statusCode: 200,
    html: "<html><body><form id=\"consent\"></form></body></html>", truncated: false,
    humanCheck: { detected: false, kind: null },
  }) };
  const res = await browserSearch(svc, { engine: "google", query: "x" });
  assert.equal(res.ok, false);
  assert.equal(res.code, "bot-wall", "同意书页必须报 bot-wall，不能报 empty-serp");
});

// ── Phase G（0.39.0-rc.5）：百度 AI 摘要「假异步」────────────────────────
// AI 块和普通卡共用 .c-container，但没有可点真链，所以它**永远不该进 sources**；
// 唯一出路是 notes。默认（aiWaitMs=0）必须做到零额外请求、零 note。
//
// 注意两种 AI 卡：
//   ① 带真链的（引用来源卡）→ 能过 extractRows 的 URL 校验，kind 必须是 "ai"；
//   ② 不带真链的（纯摘要块）→ 在 URL 校验那一步就被丢掉（既有语义，不动），
//      它的文本只能靠 notes 旁路取（extractCardText 不经过 URL 校验）。
// 两件事分开断言，否则会把「URL 校验丢行」误当成「AI 识别失败」。
const BAIDU_NO_AI_HTML = `<html><body>
<div id="content_left">
  <div class="result c-container" tpl="www_index" mu="https://www.deepseek.com/harness/">
    <h3 class="t"><a href="http://www.baidu.com/link?url=AAA">DeepSeek Harness|共探智能上限</a></h3>
    <div class="c-abstract">Harness 现在,开箱即用</div>
  </div>
  <div class="result c-container" tpl="www_index" mu="https://github.com/deepseek-ai/harness">
    <h3 class="t"><a href="http://www.baidu.com/link?url=BBB">deepseek-ai/harness - GitHub</a></h3>
  </div>
</div></body></html>`;

const BAIDU_AI_HTML = `<html><body>
<div id="content_left">
  <div class="result c-container ai-summary" tpl="ai_summary" mu="https://www.deepseek.com/harness/overview">
    <h3 class="t"><a href="http://www.baidu.com/link?url=AI1">DeepSeek Harness 是什么？</a></h3>
    <div class="ai-summary-content">DeepSeek Harness 是深度求索推出的智能体运行时框架，支持插件、会话与工作区。</div>
  </div>
  <div class="result c-container" tpl="www_index" mu="https://www.deepseek.com/harness/">
    <h3 class="t"><a href="http://www.baidu.com/link?url=AAA">DeepSeek Harness|共探智能上限</a></h3>
    <div class="c-abstract">Harness 现在,开箱即用</div>
  </div>
  <div class="result c-container" tpl="www_index" mu="https://github.com/deepseek-ai/harness">
    <h3 class="t"><a href="http://www.baidu.com/link?url=BBB">deepseek-ai/harness - GitHub</a></h3>
  </div>
</div></body></html>`;

/** 每次调用返回不同 HTML 的 stub（首屏 / 重渲染两阶段）。 */
function seqSvc(htmls) {
  return {
    calls: [],
    async fetchRenderedHtml(req) {
      this.calls.push(req);
      const html = htmls[Math.min(this.calls.length - 1, htmls.length - 1)];
      if (html && html.__fail) return { ok: false, error: html.__fail };
      return { ok: true, finalUrl: req.url, statusCode: 200, html, truncated: false };
    },
  };
}

/** 临时改引擎的 aiWaitMs，跑完恢复（SERP_ENGINES 是共享常量表）。 */
async function withAiWait(ms, fn) {
  const engine = SERP_ENGINES.baidu;
  const prev = engine.aiWaitMs;
  engine.aiWaitMs = ms;
  try {
    return await fn(engine);
  } finally {
    engine.aiWaitMs = prev;
  }
}

test("Phase G：带真链的 AI 摘要卡判为 kind=ai，且默认不进 sources", async () => {
  const res = await browserSearch(stubSvc(BAIDU_AI_HTML), {
    engine: "baidu",
    query: "q",
    includeKinds: ["web", "ai"],
  });
  assert.equal(res.ok, true);
  assert.equal(res.value.kindCounts.ai, 1, "AI 块必须被单独标成 ai");
  assert.equal(res.value.kindCounts.web, 2, "普通网页卡不受影响");

  // 默认 includeKinds=["web"] —— AI 不进 sources（G.1 的「不改默认行为」）。
  const dflt = await browserSearch(stubSvc(BAIDU_AI_HTML), { engine: "baidu", query: "q" });
  assert.equal(dflt.ok, true);
  assert.ok(dflt.value.sources.every((s) => s.kind === "web"), "sources 里不该出现 ai 行");
  assert.ok(!dflt.value.notes.some((n) => n.includes("AI 摘要（未经核实）")), "默认路径不产生 AI note");
});

test("Phase G：aiWaitMs=0 时完全跳过（零额外请求、零 note）", async () => {
  const svc = seqSvc([BAIDU_AI_HTML, BAIDU_AI_HTML]);
  const res = await withAiWait(0, () => browserSearch(svc, { engine: "baidu", query: "q" }));
  assert.equal(res.ok, true);
  assert.equal(svc.calls.length, 1, "默认必须只发一次请求");
  assert.ok(!res.value.notes.some((n) => n.startsWith("百度 AI 摘要")), "默认不产 AI note");
});

test("Phase G：首屏无 AI → 有界重渲染一次取到 AI 文本（进 notes，不进 sources）", async () => {
  const svc = seqSvc([BAIDU_NO_AI_HTML, BAIDU_AI_HTML]);
  const res = await withAiWait(10, () => browserSearch(svc, { engine: "baidu", query: "q" }));
  assert.equal(res.ok, true);
  assert.equal(svc.calls.length, 2, "重渲染有且只有一次");
  const note = res.value.notes.find((n) => n.startsWith("百度 AI 摘要（未经核实）："));
  assert.ok(note, "AI 文本必须出现在 notes");
  assert.match(note, /智能体运行时框架/);
  assert.ok(note.length <= "百度 AI 摘要（未经核实）：".length + 300, "note 必须截断到 300 字内");
  assert.ok(res.value.sources.every((s) => s.kind === "web"), "sources 长度/内容不受 AI 影响");
  assert.equal(res.value.sources.length, 2);
});

test("Phase G：重渲染后仍无 AI → 只记一句，不影响结果", async () => {
  const svc = seqSvc([BAIDU_NO_AI_HTML, BAIDU_NO_AI_HTML]);
  const res = await withAiWait(10, () => browserSearch(svc, { engine: "baidu", query: "q" }));
  assert.equal(res.ok, true);
  assert.equal(svc.calls.length, 2);
  assert.ok(res.value.notes.some((n) => n.includes("重渲染后仍未命中")), "必须说明等过但没命中");
  assert.equal(res.value.sources.length, 2, "结果不受影响");
});

test("Phase G：重渲染失败 → 记失败原因，不抛错", async () => {
  const svc = seqSvc([BAIDU_NO_AI_HTML, { __fail: { code: "timeout", message: "cdp timeout" } }]);
  const res = await withAiWait(10, () => browserSearch(svc, { engine: "baidu", query: "q" }));
  assert.equal(res.ok, true);
  assert.ok(res.value.notes.some((n) => n.includes("重渲染失败") && n.includes("timeout")), "失败原因要可见");
  assert.equal(res.value.sources.length, 2);
});
