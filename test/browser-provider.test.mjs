// 浏览器档引擎族的**路由语义**回归（0.22.0-rc.2）
//
// 为什么单开一个文件：这次改动的风险不在「抽取对不对」（row-extract/browser-serp 已覆盖），
// 而在「注册进 ALL_ENGINES 之后，它会不会被自动调用」。routeEngines 的 remaining 分支
// 会把 ALL_ENGINES 里所有未禁用引擎追加进链——一旦误判，sogou_browser 就会自动跑，
// 每次都撞验证码并触发 60s 冷却。这类错误跑通测试是看不出来的。
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ALL_ENGINES,
  FREE_ENGINES,
  EXPLICIT_ONLY_ENGINES,
  DEFAULT_FALLBACK_ORDER,
  BROWSER_PROVIDER_IDS,
  BROWSER_EXPLICIT_ONLY,
  BROWSER_FALLBACK_ENGINES,
  SERP_ENGINES,
  isBrowserProvider,
  searchBrowserProvider,
  routeEngines,
  REQUIRES_BROWSER_ENGINES,
  requiresBrowser,
} from "../lib/index.js";

// ── 注册自洽 ────────────────────────────────────────────────────────────
test("全部 _browser 引擎都进了 ALL_ENGINES，且 id 与 SERP 引擎表一一对应", () => {
  const ids = Object.keys(BROWSER_PROVIDER_IDS);
  // rc.11：brave_browser 转正后是第 7 个
  // 0.41.4：+bing_browser（接续档，只在 bing 降级时定向插入）→ 10 个
  // 0.41.85：+6 国内垂直浏览器档 → 16 个；0.41.88（task_4.11）：+google_video_browser / google_shorts_browser → 18 个；0.41.89：+google_image_browser → 19 个；0.41.90：+google_news_browser → 20 个
  assert.deepEqual(ids.sort(), ["baidu_baike_browser", "baidu_browser", "baidu_image_browser", "baidu_news_browser", "baidu_video_browser", "bing_browser", "brave_browser", "ecosia_browser", "google_browser", "google_hk_browser", "google_image_browser", "google_news_browser", "google_shorts_browser", "google_video_browser", "mojeek_browser", "so360_browser", "so360_video_browser", "sogou_browser", "sogou_news_browser", "yandex_browser"]);
  for (const id of ids) {
    assert.ok(ALL_ENGINES.includes(id), `${id} 未进 ALL_ENGINES`);
    const serpId = BROWSER_PROVIDER_IDS[id];
    assert.ok(SERP_ENGINES[serpId], `${id} 映射到不存在的 SERP 引擎 ${serpId}`);
  }
});

test("_browser 引擎全部标 FREE（免 key）", () => {
  for (const id of Object.keys(BROWSER_PROVIDER_IDS)) {
    assert.ok(FREE_ENGINES.includes(id), `${id} 应标为 FREE`);
  }
});

test("isBrowserProvider 正确识别，且不误判 keyed baidu", () => {
  assert.equal(isBrowserProvider("baidu_browser"), true);
  assert.equal(isBrowserProvider("so360_browser"), true);
  assert.equal(isBrowserProvider("sogou_browser"), true);
  // 关键：keyed 官方 baidu 不能被当成浏览器族，否则会覆盖掉 API 通路
  assert.equal(isBrowserProvider("baidu"), false);
  assert.equal(isBrowserProvider("so360"), false);
  assert.equal(isBrowserProvider("baidu-browser"), false); // 连字符不是我们的命名
});

// ── 回退链语义（本次改动的核心风险点）──────────────────────────────────
test("baidu_browser 进默认回退链（百度唯一免 key 通路）", () => {
  assert.ok(BROWSER_FALLBACK_ENGINES.includes("baidu_browser"));
  assert.ok(DEFAULT_FALLBACK_ORDER.includes("baidu_browser"));
  // 必须排在 keyed baidu 之后：有 key 时先用官方 API
  const iKeyed = DEFAULT_FALLBACK_ORDER.indexOf("baidu");
  const iBrowser = DEFAULT_FALLBACK_ORDER.indexOf("baidu_browser");
  assert.ok(iKeyed >= 0 && iBrowser > iKeyed, `baidu_browser(${iBrowser}) 应在 baidu(${iKeyed}) 之后`);
});

test("so360_browser / sogou_browser 不进默认回退链，且在 EXPLICIT_ONLY 里", () => {
  for (const id of ["so360_browser", "sogou_browser"]) {
    assert.ok(EXPLICIT_ONLY_ENGINES.includes(id), `${id} 必须在 EXPLICIT_ONLY_ENGINES`);
    assert.ok(!DEFAULT_FALLBACK_ORDER.includes(id), `${id} 不该进 DEFAULT_FALLBACK_ORDER`);
    assert.ok(!BROWSER_FALLBACK_ENGINES.includes(id), `${id} 不该进 BROWSER_FALLBACK_ENGINES`);
  }
});

test("BROWSER_EXPLICIT_ONLY 与 EXPLICIT_ONLY_ENGINES 保持一致", () => {
  for (const id of BROWSER_EXPLICIT_ONLY) {
    assert.ok(EXPLICIT_ONLY_ENGINES.includes(id), `${id} 在 serp.ts 标了显式专用，但 route.ts 没同步`);
  }
});

// ── 真跑路由：显式专用引擎绝不能自动出现在链里 ────────────────────────
test("routeEngines：中文查询下 sogou_browser/so360_browser 不出现在自动链", () => {
  const chain = routeEngines("深度求索", {});
  for (const id of ["so360_browser", "sogou_browser"]) {
    assert.ok(!chain.includes(id), `自动链里出现了显式专用引擎 ${id}: ${chain.join(",")}`);
  }
});

test("routeEngines：英文查询下同样不出现在自动链", () => {
  const chain = routeEngines("deepseek harness", {});
  for (const id of ["so360_browser", "sogou_browser"]) {
    assert.ok(!chain.includes(id), `自动链里出现了显式专用引擎 ${id}`);
  }
});

test("routeEngines：自定义 fallbackOrder 时也只保留用户点名且非显式专用的", () => {
  const order = ["bing", "sogou_browser", "ddg"];
  const chain = routeEngines("q", { fallbackOrder: order });
  assert.ok(!chain.includes("sogou_browser"), "显式专用引擎不该出现在自定义链里");
  assert.ok(chain.includes("bing"));
});

// ── provider 适配层：失败必须 throw，不能返回空数组 ────────────────────
const stub = (html, opts = {}) => ({
  async fetchRenderedHtml(req) {
    if (opts.throw) throw new Error(opts.throw);
    if (opts.fail) return { ok: false, error: opts.fail };
    return { ok: true, finalUrl: opts.finalUrl ?? req.url, statusCode: 200, html, truncated: false };
  },
});

const BAIDU_OK = `<div id="content_left">
  <div class="result c-container" tpl="www_index" mu="https://www.deepseek.com/harness/">
    <h3 class="t"><a href="http://www.baidu.com/link?url=A">DeepSeek Harness</a></h3>
    <div class="c-abstract">开箱即用</div>
  </div>
  <div class="result c-container" tpl="www_index" mu="https://github.com/deepseek-ai/harness">
    <h3 class="t"><a href="http://www.baidu.com/link?url=B">GitHub</a></h3>
  </div>
  <div class="result c-container" tpl="sg_kg_entity_san" mu="https://baike.baidu.com/item/X/1">
    <h3 class="t"><a href="http://www.baidu.com/link?url=C">百科卡</a></h3>
  </div>
</div>`;

test("searchBrowserProvider：成功时返回 provider 形状 {sources, truncated}", async () => {
  const r = await searchBrowserProvider("baidu", stub(BAIDU_OK), "DeepSeek Harness", 10);
  assert.ok(Array.isArray(r.sources));
  assert.equal(typeof r.truncated, "boolean");
  // 百科卡不进 provider 输出（默认 includeKinds=["web"]）
  assert.equal(r.sources.length, 2);
  for (const s of r.sources) {
    assert.match(s.url, /^https:\/\//);
    assert.doesNotMatch(s.url, /baidu\.com\/link/);
  }
});

test("searchBrowserProvider：验证码页必须 throw（供 classifyFailure 归 bot-wall）", async () => {
  const svc = stub("<html><body>请完成安全验证</body></html>", {
    finalUrl: "https://wappass.baidu.com/static/captcha/tuxing.html?ak=x",
  });
  await assert.rejects(
    () => searchBrowserProvider("baidu", svc, "q"),
    (err) => {
      assert.match(err.message, /bot-wall/);
      // classifyFailure 靠 "captcha" 关键词认 bot-wall，这里必须能匹配上
      assert.match(err.message, /captcha/i);
      return true;
    },
  );
});

test("searchBrowserProvider：空结果页也必须 throw，不能静默返回 []", async () => {
  await assert.rejects(
    () => searchBrowserProvider("baidu", stub("<html><body>空页</body></html>"), "q"),
    /empty-serp/,
  );
});

test("searchBrowserProvider：服务不在位 → throw browser-unavailable", async () => {
  await assert.rejects(
    () => searchBrowserProvider("baidu", null, "q"),
    /browser-unavailable/,
  );
});

test("searchBrowserProvider：底层抛错要包一层带引擎名的信息", async () => {
  await assert.rejects(
    () => searchBrowserProvider("baidu", stub("", { throw: "boom" }), "q"),
    /baidu_browser.*fetch-failed.*boom/s,
  );
});


// ── rc.5 / task_3.2：yandex_browser 注册 ─────────────────────────────────
test("yandex_browser：映射到 yandex、只显式点名、不进默认回退链", () => {
  assert.equal(BROWSER_PROVIDER_IDS.yandex_browser, "yandex");
  assert.ok(isBrowserProvider("yandex_browser"));
  // rc.11：brave 已注册（真链靠 resolveUrl 逐条跟随 /go/v1），这里断言的是「它确实注册了」
  assert.equal(BROWSER_PROVIDER_IDS.brave_browser, "brave", "brave 已转正（rc.11）");
  assert.ok(isBrowserProvider("brave_browser"));
  assert.ok(!isBrowserProvider("brave"), "HTTP 档 id 不是浏览器引擎（brave 的 HTTP 路径仍按 REQUIRES_BROWSER 拒发）");
  assert.equal(BROWSER_PROVIDER_IDS.mojeek_browser, "mojeek", "mojeek 已转正（rc.8）");
  assert.equal(BROWSER_PROVIDER_IDS.ecosia_browser, "ecosia", "ecosia 已转正（rc.9）");
  assert.ok(BROWSER_EXPLICIT_ONLY.includes("yandex_browser"), "无头必撞验证码 → 必须显式点名");
  assert.ok(!BROWSER_FALLBACK_ENGINES.includes("yandex_browser"), "不得进默认回退链");
});

test("yandex_browser 不进自动路由链：注册 ≠ 允许自动调用", () => {
  const chain = routeEngines("deepseek", {});
  assert.ok(chain.includes("yandex_browser") === false, "自动链里不得出现 yandex_browser");
  assert.ok(chain.includes("baidu_browser"), "baidu_browser 仍应在链上（唯一免 key 百度通路）");
});

// ── rc.6 / task_3.4：REQUIRES_BROWSER_ENGINES 是 egress 分组，不是「必须浏览器」────
test("REQUIRES_BROWSER_ENGINES 装的是 HTTP id：拒发 HTTP，但不影响 _browser 档", () => {
  for (const id of ["brave", "ecosia", "mojeek", "yandex"]) {
    assert.ok(REQUIRES_BROWSER_ENGINES.includes(id), id + " 应继续拦 HTTP 路径");
    assert.equal(requiresBrowser(id), true);
  }
  // 浏览器档 id 不带后缀混淆：yandex_browser 是已注册引擎，不得被当成「要拒发」
  assert.equal(requiresBrowser("yandex_browser"), false);
  assert.equal(requiresBrowser("brave_browser"), false, "brave_browser 未注册，但也不在这张表里");
});

// ── 0.41.0 翻页接线：page 必须真的落进 URL ─────────────────────────────
// 为什么必须在这里钉：`buildUrl(q, page)` 早在 0.2x 就实现了各家偏移，但
// `searchBrowserProvider` 的签名一直没接 page —— 于是「有翻页能力」和「能翻页」
// 之间断了一根线，且断在中间层：引擎单测全绿，整条 provider 链永远只抓第 1 页。
// 这里用桩 transport 捕获真实构建出的 URL，逐家断言 p1 ≠ p2。
test("0.41.0 翻页：九家浏览器档的 page 都真的进了 URL（p1 ≠ p2）", async () => {
  const ids = ["baidu", "so360", "sogou", "yandex", "mojeek", "ecosia", "brave", "google", "google_hk"];
  for (const id of ids) {
    const urls = [];
    const svc = {
      async fetchRenderedHtml(req) {
        urls.push(req.url);
        return { ok: true, finalUrl: req.url, statusCode: 200, html: "<html><body></body></html>", truncated: false };
      },
    };
    const seen = {};
    for (const page of [1, 2]) {
      urls.length = 0;
      // 空 SERP 会 throw（empty-serp），但 URL 已经发出去了 —— 这正是我们要观测的
      try { await searchBrowserProvider(id, svc, "deepseek", 10, undefined, undefined, page); } catch { /* 只要 URL */ }
      seen[page] = urls[urls.length - 1] ?? "";
    }
    assert.ok(seen[1] && seen[2], `${id} 未发出请求`);
    assert.notEqual(seen[1], seen[2], `${id} 的 page=2 URL 与 page=1 相同，翻页接线断了：${seen[1]}`);
  }
});

test("0.41.0 翻页：page 缺省与 page=1 逐字相同（缓存键不漂）", async () => {
  const capture = async (page) => {
    const urls = [];
    const svc = {
      async fetchRenderedHtml(req) {
        urls.push(req.url);
        return { ok: true, finalUrl: req.url, statusCode: 200, html: "<html><body></body></html>", truncated: false };
      },
    };
    try { await searchBrowserProvider("baidu", svc, "deepseek", 10, undefined, undefined, page); } catch { /* 只要 URL */ }
    return urls[urls.length - 1] ?? "";
  };
  const missing = await capture(undefined);
  const one = await capture(1);
  assert.ok(missing, "缺省 page 未发出请求");
  assert.equal(one, missing, "page=1 应与缺省逐字相同");
  assert.doesNotMatch(missing, /[?&]pn=/, "第 1 页不该带 pn");
});
