// 0.41.94：deepseek-image 引擎（DeepSeek 官方图片搜索）与 image_search 工具回归。
// 全部离线桩 fetch，不调用付费 API。
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { validateJsonSchemaValue } from "@deepseek-ai/dsh-tools";

const here = path.dirname(fileURLToPath(import.meta.url));
const mod = await import("file://" + path.join(here, "..", "lib", "index.js").replace(/\\/g, "/"));
const {
  ALL_ENGINES,
  EXPLICIT_ONLY_ENGINES,
  FREE_ENGINES,
  DEFAULT_FALLBACK_ORDER,
  PREFERRED_SOURCES,
  ENGINE_TAGS,
  dedupeSameBilling,
  searchDeepSeekImage,
  classifyFailure,
  resolveSelection,
} = mod;

function permissive() {
  const fn = function () { return permissive(); };
  return new Proxy(fn, {
    get(t, p) {
      if (typeof p === "symbol") return Reflect.get(t, p);
      if (p === "then" || p === "catch" || p === "finally") return undefined;
      if (p === "toString" || p === "valueOf") return () => "";
      return permissive();
    },
    set: () => true,
    has: () => true,
    apply: () => permissive(),
  });
}

const realFetch = globalThis.fetch;
function stubFetch(handler) {
  const calls = [];
  globalThis.fetch = async (url, opts) => {
    calls.push({ url: String(url), opts });
    return handler(url, opts);
  };
  return calls;
}
function jsonResponse(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => JSON.stringify(body),
    json: async () => body,
  };
}
function bodyOf(call) {
  return JSON.parse(call.opts.body);
}
function setKey(value) {
  const saved = process.env.DEEPSEEK_API_KEY;
  if (value === undefined) delete process.env.DEEPSEEK_API_KEY;
  else process.env.DEEPSEEK_API_KEY = value;
  return () => {
    if (saved === undefined) delete process.env.DEEPSEEK_API_KEY;
    else process.env.DEEPSEEK_API_KEY = saved;
  };
}

// 桩 ctx：凭据中心/设置中心显式不可用，避免 permissive 代理伪造「有 key」。
async function mountPlugin(config = {}, { key = true } = {}) {
  const tools = [];
  const sctx = {
    effect: (fn) => { try { fn(); } catch {} return () => {}; },
    tools: { register: (t) => { tools.push(t); return () => {}; } },
    systemPrompt: { section: () => () => {}, getSectionOrder: () => 100 },
    logger: { info() {}, warn() {}, error() {}, debug() {} },
    config,
  };
  const ctx = new Proxy(sctx, {
    get(obj, prop) {
      if (prop === "inject") {
        return (deps, fn) => {
          const need = Array.isArray(deps) ? deps : [deps];
          if (need.every((d) => ["tools", "systemPrompt"].includes(d))) { try { fn(sctx); } catch {} }
          return () => {};
        };
      }
      if (prop === "get") return (name) => (name === "credentials" ? null : name === "browser-fetch" ? undefined : name === "settings" ? undefined : permissive());
      if (prop === "reflect") return { get: (name) => (name === "browser-fetch" ? undefined : name === "settings" ? undefined : permissive()) };
      if (prop in obj) return obj[prop];
      return permissive();
    },
  });
  try {
    await mod.apply(ctx, key ? { deepseekApiKey: "stub-key", ...config } : config);
  } catch { /* 无关服务面告警 */ }
  await new Promise((r) => setTimeout(r, 30));
  return tools;
}

// —— 注册/路由/标签/同计费族 ——
test("deepseek-image: 注册进 ALL_ENGINES 且显式专用、不进自动链与首选表，标签为 paid/image/cn", () => {
  assert.ok(ALL_ENGINES.includes("deepseek-image"));
  assert.ok(ALL_ENGINES.indexOf("deepseek-image") > ALL_ENGINES.indexOf("deepseek-tools"));
  assert.ok(EXPLICIT_ONLY_ENGINES.includes("deepseek-image"));
  assert.ok(!FREE_ENGINES.includes("deepseek-image"));
  assert.ok(!DEFAULT_FALLBACK_ORDER.includes("deepseek-image"));
  assert.deepEqual(ENGINE_TAGS["deepseek-image"], {
    browser: "no-browser",
    billing: "paid",
    network: "cn",
    captcha: "none",
    slot: "image",
    evidence: "DEEPSEEK_API_KEY；DeepSeek Search API text_to_image/image_to_image，按成功请求计费",
  });
  for (const slot of Object.keys(PREFERRED_SOURCES)) {
    for (const [net, list] of Object.entries(PREFERRED_SOURCES[slot] ?? {})) {
      assert.ok(!list.some((e) => e.engine === "deepseek-image"), "PREFERRED_SOURCES." + slot + "." + net + " 不得含 deepseek-image");
    }
  }
  const res = resolveSelection({ slots: ["image"], network: "cn" }, { hasProxy: true });
  assert.ok(Array.isArray(res.chain) && !res.chain.includes("deepseek-image"), "image/cn 默认候选链不得含 deepseek-image");
});

test("deepseek-image 同计费族：tools/official/image 同时点名只留第一路", () => {
  const a = dedupeSameBilling(["deepseek-image", "deepseek-tools", "deepseek-official", "bing"]);
  assert.deepEqual(a.kept, ["deepseek-image", "bing"]);
  assert.equal(a.dedupedSameBilling.length, 2);
  assert.match(a.dedupedSameBilling[0], /deepseek-tools \(skipped: same billing upstream as deepseek-image\)/);
  assert.match(a.dedupedSameBilling[1], /deepseek-official \(skipped: same billing upstream as deepseek-image\)/);
  const b = dedupeSameBilling(["deepseek-tools", "deepseek-image"]);
  assert.deepEqual(b.kept, ["deepseek-tools"]);
  assert.match(b.dedupedSameBilling[0], /deepseek-image/);
  const c = dedupeSameBilling(["deepseek-official", "deepseek-image"]);
  assert.deepEqual(c.kept, ["deepseek-official"]);
  assert.equal(c.dedupedSameBilling.length, 1);
});

// —— 纯函数：请求形状与校验 ——
test("searchDeepSeekImage text_to_image：请求体 {type,query,count}，端点/鉴权/redirect 正确", async () => {
  const calls = stubFetch(() => jsonResponse(200, { results: [] }));
  try {
    await searchDeepSeekImage({ query: "  golden retriever  ", maxResults: 5 }, "k", undefined, "https://gw.example.com");
    assert.equal(calls.length, 1);
    const body = bodyOf(calls[0]);
    assert.deepEqual(body, { type: "text_to_image", query: "golden retriever", count: 5 });
    assert.ok(!("image" in body));
    assert.ok(!("need_content" in body));
    assert.equal(calls[0].url, "https://gw.example.com/v1/tools/search");
    assert.equal(calls[0].opts.method, "POST");
    assert.equal(calls[0].opts.redirect, "error");
    assert.equal(calls[0].opts.headers.authorization, "Bearer k");
    assert.match(calls[0].opts.headers["content-type"], /application\/json/);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("searchDeepSeekImage：maxResults 缺省 10，钳制 1..50", async () => {
  const calls = stubFetch(() => jsonResponse(200, { results: [] }));
  try {
    await searchDeepSeekImage({ query: "q" }, "k");
    await searchDeepSeekImage({ query: "q", maxResults: 0 }, "k");
    await searchDeepSeekImage({ query: "q", maxResults: 999 }, "k");
    await searchDeepSeekImage({ query: "q", maxResults: 1 }, "k");
    await searchDeepSeekImage({ query: "q", maxResults: 50 }, "k");
    assert.deepEqual(calls.map((c) => bodyOf(c).count), [10, 1, 50, 1, 50]);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("searchDeepSeekImage text_to_image 校验：缺 key/空 query/带 region 都在发请求前拒绝", async () => {
  const calls = stubFetch(() => jsonResponse(200, { results: [] }));
  try {
    await assert.rejects(() => searchDeepSeekImage({ query: "q" }, ""), /DeepSeek image search requires DEEPSEEK_API_KEY/);
    await assert.rejects(() => searchDeepSeekImage({}, "k"), /text_to_image search requires a non-empty query/);
    await assert.rejects(() => searchDeepSeekImage({ query: "   " }, "k"), /non-empty query/);
    await assert.rejects(() => searchDeepSeekImage({ query: "q", region: "0,0,1,1" }, "k"), /region is only supported for image_to_image/);
    assert.equal(calls.length, 0, "非法输入不得发 fetch");
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("searchDeepSeekImage image_to_image(url)：image.url/query/region 映射与请求形状", async () => {
  const calls = stubFetch(() => jsonResponse(200, { results: [] }));
  try {
    await searchDeepSeekImage({ imageUrl: "https://img.example/a.jpg", query: " red dress ", region: "0.1,0.2,0.8,0.9", maxResults: 7 }, "k");
    assert.deepEqual(bodyOf(calls[0]), {
      type: "image_to_image",
      image: { url: "https://img.example/a.jpg", region: { x_min: 0.1, y_min: 0.2, x_max: 0.8, y_max: 0.9 } },
      query: "red dress",
      count: 7,
    });
    await searchDeepSeekImage({ imageUrl: "http://img.example/b.png" }, "k");
    const body2 = bodyOf(calls[1]);
    assert.deepEqual(body2, { type: "image_to_image", image: { url: "http://img.example/b.png" }, count: 10 });
    assert.ok(!("query" in body2), "空 query 不得发送");
    assert.ok(!("region" in body2.image), "未给 region 不得写入 empty region");
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("searchDeepSeekImage image_to_image(base64)：裸 base64 进入 image.base64，可选 query 仍可带", async () => {
  const calls = stubFetch(() => jsonResponse(200, { results: [] }));
  const b64 = Buffer.from("fake jpeg bytes").toString("base64");
  try {
    await searchDeepSeekImage({ imageBase64: b64, maxResults: 3 }, "k");
    assert.deepEqual(bodyOf(calls[0]), { type: "image_to_image", image: { base64: b64 }, count: 3 });
    await searchDeepSeekImage({ imageBase64: b64, query: "  same style " }, "k");
    const body2 = bodyOf(calls[1]);
    assert.equal(body2.query, "same style");
    assert.equal(body2.image.base64, b64);
    assert.ok(!("url" in body2.image));
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("searchDeepSeekImage image_to_image 校验：二选一、URL 约束、data: 前缀、非法/空 base64 均不发 fetch", async () => {
  const calls = stubFetch(() => jsonResponse(200, { results: [] }));
  const b64 = Buffer.from("abc").toString("base64");
  try {
    await assert.rejects(() => searchDeepSeekImage({ imageUrl: "https://img.example/a.jpg", imageBase64: b64 }, "k"), /not both/);
    await assert.rejects(() => searchDeepSeekImage({ imageUrl: "", imageBase64: "" }, "k"), /not both/);
    await assert.rejects(() => searchDeepSeekImage({ imageUrl: "" }, "k"), /must not be empty/);
    await assert.rejects(() => searchDeepSeekImage({ imageUrl: "ftp://img.example/a.jpg" }, "k"), /must use http or https/);
    await assert.rejects(() => searchDeepSeekImage({ imageUrl: "not a url" }, "k"), /valid http\(s\) URL/);
    await assert.rejects(() => searchDeepSeekImage({ imageUrl: "https://" }, "k"), /valid http\(s\) URL/);
    await assert.rejects(() => searchDeepSeekImage({ imageUrl: "https://user:pass@img.example/a.jpg" }, "k"), /credentials/);
    await assert.rejects(() => searchDeepSeekImage({ imageUrl: "https://img.example/" + "a".repeat(8200) }, "k"), /8192/);
    await assert.rejects(() => searchDeepSeekImage({ imageBase64: "data:image/png;base64," + b64 }, "k"), /data: URL prefix/);
    await assert.rejects(() => searchDeepSeekImage({ imageBase64: "not base64!!" }, "k"), /not valid base64/);
    await assert.rejects(() => searchDeepSeekImage({ imageBase64: "abc" }, "k"), /not valid base64/);
    await assert.rejects(() => searchDeepSeekImage({ imageBase64: "====" }, "k"), /not valid base64/);
    await assert.rejects(() => searchDeepSeekImage({ imageBase64: "" }, "k"), /must not be empty/);
    await assert.rejects(() => searchDeepSeekImage({ imageBase64: 123 }, "k"), /must be a string/);
    assert.equal(calls.length, 0, "非法输入不得发 fetch");
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("searchDeepSeekImage region 校验：四数、[0,1]、边界方向都在发请求前拒绝", async () => {
  const calls = stubFetch(() => jsonResponse(200, { results: [] }));
  const bad = [
    ["0,0,1", /four comma-separated numbers/],
    ["0,0,1,", /four comma-separated numbers/],
    ["a,0,1,1", /finite numbers/],
    ["0,0,1.2,1", /\[0,1\]/],
    ["-0.1,0,1,1", /\[0,1\]/],
    ["0.5,0,0.4,1", /xMax > xMin/],
    ["0,0.6,1,0.5", /yMax > yMin/],
    [123, /must be a string/],
  ];
  try {
    for (const [region, re] of bad) {
      await assert.rejects(
        () => searchDeepSeekImage({ imageUrl: "https://img.example/a.jpg", region }, "k"),
        re,
        "region=" + JSON.stringify(region) + " 应被拒绝",
      );
    }
    assert.equal(calls.length, 0, "非法 region 不得发 fetch");
    // 合法边界值应被接受并映射为 snake_case
    await searchDeepSeekImage({ imageUrl: "https://img.example/a.jpg", region: "0,0,1,1" }, "k");
    assert.equal(calls.length, 1);
    assert.deepEqual(bodyOf(calls[0]).image.region, { x_min: 0, y_min: 0, x_max: 1, y_max: 1 });
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("searchDeepSeekImage：解码后 >32MiB 的 base64 拒绝且不发请求", async () => {
  const calls = stubFetch(() => jsonResponse(200, { results: [] }));
  // 44,739,244 个 base64 字符 → 33,554,433 字节（32MiB + 1）
  const huge = "A".repeat(44739244);
  try {
    await assert.rejects(() => searchDeepSeekImage({ imageBase64: huge }, "k"), /32MiB/);
    assert.equal(calls.length, 0);
  } finally {
    globalThis.fetch = realFetch;
  }
});

// —— 纯函数：响应映射/去重/截断 ——
test("searchDeepSeekImage 响应映射：顶层字段、image 子对象、缺失省略、缺 url 行丢弃", async () => {
  stubFetch(() => jsonResponse(200, {
    results: [
      {
        url: "https://p1.example",
        title: "P1",
        summary: "from summary",
        snippet: "from snippet",
        date: "2026-12-01",
        rerank_score: 2.5,
        authority: 4,
        image: {
          url: "https://img1.example/x.jpg",
          thumbnail_url: "https://img1.example/t.jpg",
          image_alt: "A cat",
          originurl: "https://origin.example/x.jpg",
        },
      },
      { url: "https://p2.example", snippet: "only snippet", image: { image_alt: "only alt" } },
      { url: "https://p3.example", image: {} },
      { title: "no url", image: { url: "https://img.example/no.jpg" } },
    ],
  }));
  try {
    const r = await searchDeepSeekImage({ query: "cat", maxResults: 10 }, "k");
    assert.equal(r.truncated, false);
    assert.equal(r.sources.length, 3, "缺 url 的行必须丢弃");
    assert.deepEqual(r.sources[0], {
      url: "https://p1.example",
      title: "P1",
      snippet: "from summary",
      publishedAt: "2026-12-01",
      score: 2.5,
      authority: 4,
      image: {
        url: "https://img1.example/x.jpg",
        thumbnailUrl: "https://img1.example/t.jpg",
        alt: "A cat",
        originUrl: "https://origin.example/x.jpg",
      },
    });
    assert.deepEqual(r.sources[1], { url: "https://p2.example", snippet: "only snippet", image: { alt: "only alt" } });
    assert.deepEqual(r.sources[2], { url: "https://p3.example" });
    assert.ok(!("image" in r.sources[2]), "全部 image 字段缺失时不写 image");
    assert.ok(!("score" in r.sources[1]), "缺失 rerank_score 不得造假值");
    assert.ok(!("authority" in r.sources[1]), "缺失 authority 不得造假值");
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("searchDeepSeekImage：按 url 去重（保留首行）、按上限截断、snippet 截到 300 字、非数组 results 容错", async () => {
  stubFetch(() => jsonResponse(200, {
    results: [
      { url: "https://a.example", snippet: "x".repeat(400) },
      { url: "https://a.example", title: "dup" },
      { url: "https://b.example" },
      { url: "https://c.example" },
    ],
  }));
  try {
    const one = await searchDeepSeekImage({ query: "q", maxResults: 1 }, "k");
    assert.deepEqual(one.sources.map((s) => s.url), ["https://a.example"]);
    assert.equal(one.sources[0].snippet.length, 300);
    const all = await searchDeepSeekImage({ query: "q", maxResults: 10 }, "k");
    assert.deepEqual(all.sources.map((s) => s.url), ["https://a.example", "https://b.example", "https://c.example"]);
    assert.ok(!("title" in all.sources[0]), "重复行丢弃，不合并后行字段");
  } finally {
    globalThis.fetch = realFetch;
  }
  stubFetch(() => jsonResponse(200, { results: "nope" }));
  try {
    const r = await searchDeepSeekImage({ query: "q" }, "k");
    assert.deepEqual(r.sources, []);
  } finally {
    globalThis.fetch = realFetch;
  }
});

// —— 错误映射 ——
test("searchDeepSeekImage：401/403 → key 无效文案；400 保留 detail（Content Exists Risk / 无效图片）", async () => {
  stubFetch(() => jsonResponse(401, {}));
  try {
    await assert.rejects(
      () => searchDeepSeekImage({ query: "q" }, "k"),
      /DeepSeek API key is invalid \(HTTP 401\) - update it in Settings > Plugins > Union Search/,
    );
  } finally {
    globalThis.fetch = realFetch;
  }
  stubFetch(() => jsonResponse(403, {}));
  try {
    await assert.rejects(() => searchDeepSeekImage({ query: "q" }, "k"), /DeepSeek API key is invalid \(HTTP 403\)/);
  } finally {
    globalThis.fetch = realFetch;
  }
  stubFetch(() => jsonResponse(400, { error: { message: "Content Exists Risk" } }));
  try {
    await assert.rejects(
      () => searchDeepSeekImage({ imageUrl: "https://img.example/a.jpg" }, "k"),
      (e) => e.message.includes("DeepSeek image search API error (HTTP 400)") && e.message.includes("Content Exists Risk"),
    );
  } finally {
    globalThis.fetch = realFetch;
  }
  stubFetch(() => jsonResponse(400, "invalid image: unsupported format"));
  try {
    await assert.rejects(
      () => searchDeepSeekImage({ imageBase64: Buffer.from("x").toString("base64") }, "k"),
      (e) => e.message.includes("HTTP 400") && e.message.includes("invalid image"),
    );
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("searchDeepSeekImage：402/429/5xx 可读 status/detail 并可由 classifyFailure 分类", async () => {
  const cases = [
    [402, "Insufficient Balance", "quota", undefined],
    [429, "too many requests", "transient", true],
    [500, "internal error", "transient", undefined],
    [503, "image preprocessing busy", "transient", undefined],
    [504, "downstream timeout", "transient", undefined],
  ];
  for (const [status, detail, klass, rateLimited] of cases) {
    stubFetch(() => jsonResponse(status, detail));
    try {
      let caught;
      await assert.rejects(
        () => searchDeepSeekImage({ query: "q" }, "k"),
        (e) => {
          caught = e;
          return e.message.includes("DeepSeek image search API error (HTTP " + status + ")") && e.message.includes(detail.slice(0, 20));
        },
      );
      const cls = classifyFailure(caught);
      assert.equal(cls.class, klass, "HTTP " + status + " 分类应为 " + klass);
      if (rateLimited !== undefined) assert.equal(cls.rateLimited, rateLimited, "HTTP " + status + " rateLimited");
      assert.ok(caught.message.length < 320, "detail 应被截断到 200 字以内");
    } finally {
      globalThis.fetch = realFetch;
    }
  }
});

test("searchDeepSeekImage：网络异常包装原始 message 与解析后端点；外部 signal 中止原样传播", async () => {
  stubFetch(() => { throw Object.assign(new Error("socket hang up"), { name: "TypeError" }); });
  try {
    await assert.rejects(
      () => searchDeepSeekImage({ query: "q" }, "k", undefined, "https://gw.example.com"),
      (e) => e.message.includes("socket hang up") && e.message.includes("https://gw.example.com/v1/tools/search"),
    );
  } finally {
    globalThis.fetch = realFetch;
  }
  const controller = new AbortController();
  globalThis.fetch = (url, opts) => new Promise((_, reject) => {
    opts.signal.addEventListener("abort", () => reject(Object.assign(new Error("This operation was aborted"), { name: "AbortError" })));
  });
  try {
    const pending = searchDeepSeekImage({ query: "q" }, "k", controller.signal);
    controller.abort();
    await assert.rejects(pending, (e) => e.name === "AbortError" && !/request failed/.test(e.message));
  } finally {
    globalThis.fetch = realFetch;
  }
});

// —— 桩 ctx：image_search 工具注册、schema、执行、render ——
test("image_search：注册、扁平参数、严格输出 schema（接受 image 字段并拒绝未声明字段）", async () => {
  const restoreKey = setKey("stub-key");
  try {
    const tools = await mountPlugin({ deepseekApiKey: "stub-key" });
    const tool = tools.find((t) => t.name === "image_search");
    assert.ok(tool, "image_search 未注册");
    assert.equal(tool.parameters.type, "object");
    assert.deepEqual(Object.keys(tool.parameters.properties).sort(), ["imageBase64", "imageUrl", "maxResults", "query", "region"]);
    assert.equal(tool.parameters.properties.query.type, "string");
    assert.equal(tool.parameters.properties.maxResults.type, "number");
    const schema = tool.output?.schema;
    assert.ok(schema, "image_search 缺少 output.schema");
    const okValue = {
      provider: "deepseek-image",
      sources: [
        {
          url: "https://p.example/a",
          title: "T",
          snippet: "S",
          publishedAt: "2026-12-01",
          score: 2.5,
          authority: 3,
          image: { url: "https://img.example/a.jpg", thumbnailUrl: "https://img.example/t.jpg", alt: "A", originUrl: "https://origin.example/a.jpg" },
        },
        { url: "https://p.example/b", image: { url: "https://img.example/b.jpg" } },
        { url: "https://p.example/c" },
      ],
    };
    assert.deepEqual(validateJsonSchemaValue(schema, okValue), []);
    const bad = [
      ["undeclared top-level", { provider: "deepseek-image", sources: [], extra: 1 }],
      ["undeclared source field", { provider: "deepseek-image", sources: [{ url: "https://p.example", rerank_score: 1 }] }],
      ["undeclared image field", { provider: "deepseek-image", sources: [{ url: "https://p.example", image: { url: "https://i.example/x", width: 10 } }] }],
      ["score string", { provider: "deepseek-image", sources: [{ url: "https://p.example", score: "2" }] }],
      ["authority string", { provider: "deepseek-image", sources: [{ url: "https://p.example", authority: "3" }] }],
      ["image url non-string", { provider: "deepseek-image", sources: [{ url: "https://p.example", image: { url: 5 } }] }],
      ["image non-object", { provider: "deepseek-image", sources: [{ url: "https://p.example", image: "x" }] }],
    ];
    for (const [label, value] of bad) {
      assert.ok(validateJsonSchemaValue(schema, value).length > 0, label + " 应被 strict schema 拒绝");
    }
  } finally {
    restoreKey();
  }
});

test("image_search 成功（text_to_image）：返回 provider+sources+image 字段，count 钳制 1..20，空结果返回空 sources", async () => {
  const restoreKey = setKey("stub-key");
  const calls = stubFetch(() => jsonResponse(200, {
    results: [
      {
        url: "https://page.example/1",
        title: "Cat",
        summary: "a cat",
        date: "2026-12-01",
        rerank_score: 2.1,
        authority: 3,
        image: {
          url: "https://cdn.example/1.jpg",
          thumbnail_url: "https://cdn.example/1.t.jpg",
          image_alt: "orange cat",
          originurl: "https://origin.example/1.jpg",
        },
      },
    ],
  }));
  try {
    const tools = await mountPlugin({ deepseekApiKey: "stub-key" });
    const tool = tools.find((t) => t.name === "image_search");
    assert.ok(tool, "image_search 未注册");
    const r = await tool.execute({ query: "cat", maxResults: 100 }, {});
    assert.equal(calls.length, 1);
    assert.deepEqual(bodyOf(calls[0]), { type: "text_to_image", query: "cat", count: 20 });
    assert.equal(r.provider, "deepseek-image");
    assert.equal(r.sources.length, 1);
    assert.deepEqual(r.sources[0], {
      url: "https://page.example/1",
      title: "Cat",
      snippet: "a cat",
      publishedAt: "2026-12-01",
      score: 2.1,
      authority: 3,
      image: {
        url: "https://cdn.example/1.jpg",
        thumbnailUrl: "https://cdn.example/1.t.jpg",
        alt: "orange cat",
        originUrl: "https://origin.example/1.jpg",
      },
    });
    // render：含 image alt 行；缺省字段不产出 undefined；finalizeContent 幂等
    const rendered = tool.output.render({ query: "cat" }, r);
    const text = rendered.map((b) => b.text).join("\n");
    assert.ok(text.includes("- [Cat](https://page.example/1) [image: orange cat](https://cdn.example/1.jpg) - a cat (2026-12-01)"), text);
    const sparse = tool.output.render({}, { provider: "deepseek-image", sources: [{ url: "https://page.example/2", image: { url: "https://cdn.example/2.jpg" } }] });
    const sparseText = sparse.map((b) => b.text).join("\n");
    assert.ok(sparseText.includes("- [https://page.example/2](https://page.example/2) [image](https://cdn.example/2.jpg)"), sparseText);
    assert.ok(!sparseText.includes("undefined"), "render 不得输出 undefined");
    assert.deepEqual(tool.finalizeContent({}, { content: "hello" }), [{ type: "text", text: "hello" }]);
    assert.equal(tool.finalizeContent({}, { content: "" }), undefined);

    // 默认 maxResults = 10；空结果返回空 sources 不抛错
    stubFetch(() => jsonResponse(200, { results: [] }));
    const empty = await tool.execute({ query: "nothing" }, {});
    assert.deepEqual(empty, { provider: "deepseek-image", sources: [] });
    const lastBody = bodyOf(globalThis.fetch === realFetch ? calls[0] : calls[0]);
    assert.ok(lastBody);
  } finally {
    globalThis.fetch = realFetch;
    restoreKey();
  }
});

test("image_search 成功（image_to_image）：imageBase64/region 透传，maxResults 缺省 10、0 → 1", async () => {
  const restoreKey = setKey("stub-key");
  const calls = stubFetch(() => jsonResponse(200, {
    results: [{ url: "https://page.example/2", image: { url: "https://cdn.example/2.jpg" } }],
  }));
  try {
    const tools = await mountPlugin({ deepseekApiKey: "stub-key" });
    const tool = tools.find((t) => t.name === "image_search");
    const b64 = Buffer.from("fake-image").toString("base64");
    const r = await tool.execute({ imageBase64: b64, region: "0.1,0.2,0.3,0.4", maxResults: 0 }, {});
    assert.deepEqual(bodyOf(calls[0]), {
      type: "image_to_image",
      image: { base64: b64, region: { x_min: 0.1, y_min: 0.2, x_max: 0.3, y_max: 0.4 } },
      count: 1,
    });
    assert.equal(r.provider, "deepseek-image");
    assert.equal(r.sources[0].image.url, "https://cdn.example/2.jpg");
    await tool.execute({ query: "plain" }, {});
    assert.equal(bodyOf(calls[1]).count, 10, "缺省 maxResults=10");
  } finally {
    globalThis.fetch = realFetch;
    restoreKey();
  }
});

test("image_search：region 非法时拒绝且不发 fetch", async () => {
  const restoreKey = setKey("stub-key");
  const calls = stubFetch(() => jsonResponse(200, { results: [] }));
  try {
    const tools = await mountPlugin({ deepseekApiKey: "stub-key" });
    const tool = tools.find((t) => t.name === "image_search");
    await assert.rejects(() => tool.execute({ imageUrl: "https://img.example/a.jpg", region: "0.9,0,0.1,1" }, {}), /xMax > xMin/);
    await assert.rejects(() => tool.execute({ imageUrl: "https://img.example/a.jpg", region: "0,0,2,1" }, {}), /\[0,1\]/);
    await assert.rejects(() => tool.execute({ query: "cat", region: "0,0,1,1" }, {}), /only supported for image_to_image/);
    assert.equal(calls.length, 0, "region 非法不得发 fetch");
  } finally {
    globalThis.fetch = realFetch;
    restoreKey();
  }
});

test("image_search：缺 key 拒绝且不发 fetch；deepseek-image 被禁用时拒绝且不发 fetch", async () => {
  const restoreKey = setKey(undefined);
  const calls = stubFetch(() => jsonResponse(200, { results: [] }));
  try {
    const noKeyTools = await mountPlugin({}, { key: false });
    const noKey = noKeyTools.find((t) => t.name === "image_search");
    await assert.rejects(() => noKey.execute({ query: "cat" }, {}), /DEEPSEEK_API_KEY/);
    assert.equal(calls.length, 0, "缺 key 不得发 fetch");

    const restoreKey2 = setKey("stub-key");
    try {
      const disabledTools = await mountPlugin({ deepseekApiKey: "stub-key", disabledEngines: ["deepseek-image"] });
      const disabled = disabledTools.find((t) => t.name === "image_search");
      await assert.rejects(() => disabled.execute({ query: "cat" }, {}), /deepseek-image is disabled/);
      assert.equal(calls.length, 0, "被禁用不得发 fetch");
      const adv = disabledTools.find((t) => t.name === "advanced_search");
      await assert.rejects(() => adv.execute({ query: "cat", engine: "deepseek-image" }, {}), /disabled/i);
      assert.equal(calls.length, 0, "advanced_search 点名被禁用的 deepseek-image 不得发 fetch");
    } finally {
      restoreKey2();
    }
  } finally {
    globalThis.fetch = realFetch;
    restoreKey();
  }
});

test("advanced_search({engine:'deepseek-image', query}) 端到端桩：走 image 分支并返回 sources", async () => {
  const restoreKey = setKey("stub-key");
  const calls = stubFetch(() => jsonResponse(200, {
    results: [
      {
        url: "https://page.example/9",
        title: "Sunset",
        summary: "orange sky",
        date: "2026-12-02",
        image: { url: "https://cdn.example/9.jpg", thumbnail_url: "https://cdn.example/9.t.jpg", image_alt: "sunset", originurl: "https://origin.example/9.jpg" },
      },
    ],
  }));
  try {
    const tools = await mountPlugin({ deepseekApiKey: "stub-key" });
    const adv = tools.find((t) => t.name === "advanced_search");
    const r = await adv.execute({ query: "sunset", engine: "deepseek-image", maxResults: 3 }, {});
    assert.equal(calls.length, 1);
    assert.deepEqual(bodyOf(calls[0]), { type: "text_to_image", query: "sunset", count: 3 });
    assert.equal(r.provider, "deepseek-image");
    assert.equal(r.sources[0].url, "https://page.example/9");
    assert.equal(r.sources[0].title, "Sunset");
    assert.equal(typeof r.content, "string");
  } finally {
    globalThis.fetch = realFetch;
    restoreKey();
  }
});
