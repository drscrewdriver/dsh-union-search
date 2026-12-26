// 0.41.0：手册 `engines` 主题必须遵守设置页勾选。
// 旧版把 FREE_ENGINES / ALL_ENGINES 两个**静态常量**直接倒给模型 —— 用户取消勾选 N 个引擎后，
// 模型调一次 search_fetch_tool_manual(topic:"engines") 就能拿回全部 69 个 id，包括那些已关闭的。
// 本测试用桩 ctx 真挂载插件、真跑 execute，断言输出只含已启用 id。
//
// ⚠️ 断言必须按**逗号分隔的列表项**判等，不能直接正则搜 `\bso360\b`：
//    `so360-baike` / `so360-image` / `so360-news` 是三个独立引擎，正则会把它们误算成 `so360`。
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const mod = await import("file://" + path.join(here, "..", "lib", "index.js").replace(/\\/g, "/"));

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

// 按给定 config 挂载一次插件，返回注册表里的 search_fetch_tool_manual 工具。
// `credentials` 显式传 null 时，插件走「凭据中心不可用」分支 —— 判定「无 key」必须确定性，
// 否则 permissive 代理会让 credentials.resolve() 返回 truthy，看起来每个 key 都已配置。
// `browserDep` 控制 browser-fetch 服务在不在位（默认在位）：readService 优先走
// `ctx.reflect.get`，所以**必须同时拦 reflect**，否则 permissive 代理会让
// serviceLooksReady() 看到「有 fetchRenderedHtml」而永远判成就位。
let lastPrompt = "";
async function mountWith(config, { credentials, browserDep = true } = {}) {
  const tools = [];
  const browserService = () => (browserDep ? permissive() : undefined);
  const sctx = {
    effect: (fn) => { try { fn(); } catch {} return () => {}; },
    tools: { register: (t) => { tools.push(t); return () => {}; } },
    systemPrompt: { section: (opts) => { lastPrompt = String(opts?.text ?? ""); return () => {}; }, getSectionOrder: () => 100 },
    logger: { info() {}, warn() {}, error() {}, debug() {} },
  };
  const ctx = new Proxy(sctx, {
    get(obj, prop) {
      if (prop === "inject") {
        return (deps, fn) => {
          const need = Array.isArray(deps) ? deps : [deps];
          // 只放行 tools / systemPrompt：settings / webServer / commands 面与本测试无关
          if (need.every((d) => ["tools", "systemPrompt"].includes(d))) { try { fn(sctx); } catch {} }
          return () => {};
        };
      }
      if (prop === "get") return (name) => (name === "credentials" ? (credentials ?? null) : name === "browser-fetch" ? browserService() : name === "settings" ? undefined : permissive());
      // settings 也不给：否则 trip 路径会走 settings.mutate()，而 permissive 的 `.catch` 是
      // undefined（防 thenable 陷阱），会以 uncaughtException 形式污染整个测试文件。
      // 拿不到 settings 正是「trip 仅内存态」的真实分支，测起来更干净。
      if (prop === "reflect") return { get: (name) => (name === "browser-fetch" ? browserService() : name === "settings" ? undefined : permissive()) };
      if (prop in obj) return obj[prop];
      return permissive();
    },
  });
  try { await mod.apply(ctx, config); } catch { /* 缺服务面的告警不影响工具注册 */ }
  // 探测是异步的：两个 tick 足够跑完并触发 refreshPrompt
  await new Promise((r) => setTimeout(r, 50));
  await new Promise((r) => setTimeout(r, 50));
  return tools.find((t) => t.name === "search_fetch_tool_manual");
}

const enginesText = async (config, opts) => {
  const tool = await mountWith(config, opts);
  assert.ok(tool, "search_fetch_tool_manual 未注册");
  const out = await tool.execute({ topic: "engines" });
  return out.text;
};

/** 从某段前缀抓出 "a, b, c" 形式的列表项（逗号 + 空格分隔）。 */
const listAfter = (text, prefix) => {
  const start = text.indexOf(prefix);
  if (start < 0) return null;
  const rest = text.slice(start + prefix.length);
  const end = rest.search(/\.(?:\s|$)/);
  const body = end < 0 ? rest : rest.slice(0, end);
  return body === "" || body === "none" ? [] : body.split(", ").map((s) => s.trim()).filter(Boolean);
};

test("0.41.0 手册 engines：取消勾选的引擎不出现在任何列表里", async () => {
  const text = await enginesText({ disabledEngines: ["so360", "bing"] });
  const enabled = listAfter(text, "Currently enabled: ");
  const ids = listAfter(text, "Enabled ids (pass as engine): ");
  assert.ok(enabled && ids, `段落缺失：${text}`);

  for (const banned of ["so360", "bing"]) {
    assert.ok(!enabled.includes(banned), `${banned} 已禁用却出现在 Currently enabled`);
    assert.ok(!ids.includes(banned), `${banned} 已禁用却出现在 Enabled ids`);
  }
  // 邻近 id 不能被误伤：so360-baike/image/news 是独立引擎，未禁用，必须还在
  for (const kept of ["so360-baike", "so360-image", "so360-news"]) {
    assert.ok(ids.includes(kept), `${kept} 未禁用却从 Enabled ids 消失`);
  }
});

test("0.41.0 手册 engines：不再倒出 Every known id 全量清单", async () => {
  const text = await enginesText({});
  assert.ok(!/Every known id/.test(text), `仍在倒全量清单：${text}`);
  assert.ok(text.includes("Enabled ids (pass as engine):"), "缺少 Enabled ids 段落");
});

test("0.41.0 手册 engines：Free keyless 只列已勾选的免 key 引擎", async () => {
  const text = await enginesText({ disabledEngines: ["so360", "ddg"] });
  const free = listAfter(text, "Free keyless: ");
  assert.ok(free && free.length > 0, `Free keyless 行丢失或为空：${text}`);
  assert.ok(!free.includes("so360"), "Free keyless 仍含 so360");
  assert.ok(!free.includes("ddg"), "Free keyless 仍含 ddg");
  assert.ok(free.includes("bing"), "bing 未禁用却从 Free keyless 消失");
});

test("0.41.0 手册 engines：blockSystemSearch 联动把 deepseek-official 挡掉", async () => {
  const text = await enginesText({ blockSystemSearch: true });
  const enabled = listAfter(text, "Currently enabled: ");
  const ids = listAfter(text, "Enabled ids (pass as engine): ");
  assert.ok(!enabled.includes("deepseek-official"), "deepseek-official 仍在 Currently enabled");
  assert.ok(!ids.includes("deepseek-official"), "deepseek-official 仍在 Enabled ids");
});

test("0.41.0 手册 engines：browserTierEnabled=false 联动把九家浏览器档挡掉", async () => {
  const text = await enginesText({ browserTierEnabled: false });
  const ids = listAfter(text, "Enabled ids (pass as engine): ");
  const enabled = listAfter(text, "Currently enabled: ");
  for (const id of ["baidu_browser", "so360_browser", "sogou_browser", "yandex_browser",
    "mojeek_browser", "ecosia_browser", "brave_browser", "google_browser", "google_hk_browser"]) {
    assert.ok(!ids.includes(id), `浏览器档 ${id} 未从 Enabled ids 挡掉`);
    assert.ok(!enabled.includes(id), `浏览器档 ${id} 未从 Currently enabled 挡掉`);
  }
});

// ── 提示词面（0.41.0 需求 3）：无 key 的引擎不该出现在系统提示词里 ──────────────────
// 这里要**确定性地**制造「没有 key」：凭据中心返回 null + 清掉相关环境变量。
// 只清本测试关心的几个，跑完恢复，避免污染同进程的其它测试。
async function mountCapturingPrompt(config, { credentials } = {}) {
  const tools = [];
  const sections = [];
  const sctx = {
    effect: (fn) => { try { const d = fn(); if (typeof d === "function") d._cleanup = true; } catch {} return () => {}; },
    tools: { register: (t) => { tools.push(t); return () => {}; } },
    systemPrompt: {
      section: ({ text }) => { sections.push(text); return () => {}; },
      getSectionOrder: () => 100,
    },
    logger: { info() {}, warn() {}, error() {}, debug() {} },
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
      // ctx.get(name)：credentials 显式给 null 时，插件会走「凭据中心不可用」分支
      if (prop === "get") return (name) => (name === "credentials" ? (credentials ?? null) : permissive());
      if (prop in obj) return obj[prop];
      return permissive();
    },
  });
  try { await mod.apply(ctx, config); } catch {}
  // 探测是异步的：等它跑完并触发第二次 refreshPrompt
  await new Promise((r) => setTimeout(r, 50));
  await new Promise((r) => setTimeout(r, 50));
  return { sections, tools };
}

const sectionText = (sections) => sections.filter((t) => t.startsWith("## Web search")).at(-1) ?? "";

test("0.41.0 提示词：无 BAIDU_API_KEY 时 baidu 不出现，且指引去用 baidu_browser", async () => {
  const saved = process.env.BAIDU_API_KEY;
  delete process.env.BAIDU_API_KEY;
  try {
    const { sections } = await mountCapturingPrompt({});
    const text = sectionText(sections);
    assert.ok(text.length > 0, "系统提示词段落未生成");
    const enabledLine = listAfter(text, "Current mode: " + "bing" + ". Enabled engines: ") ?? [];
    assert.ok(!enabledLine.includes("baidu"), `无 key 的 baidu 仍被列出：${enabledLine.join(",")}`);
    // 隐藏段只报数量，不点 id —— 旧版写成 "Hidden until an API key is configured (do not name
    // them): <21 个 id>"，一边说别点名一边把全部死 id 逐字列出来，自相矛盾且白占上下文。
    assert.ok(/more enabled engine\(s\) need an API key or prerequisite before they can run - ask the user before naming one/.test(text),
      `缺少「按数量隐藏」说明段：${text}`);
    assert.ok(!/Hidden until an API key is configured \(do not name them\):/.test(text),
      `仍在用旧的自相矛盾文案逐字列 id：${text}`);
    assert.ok(/For Baidu results use baidu_browser \(keyless\)/.test(text), `缺少百度指引句：${text}`);
  } finally {
    if (saved !== undefined) process.env.BAIDU_API_KEY = saved;
  }
});

// 真正的契约：无 key 的引擎在**任何**模型面文本里都不得被点名。
// 这条比逐条文案断言更硬 —— 以后无论谁把死 id 塞回哪一句（隐藏段、显式专用段、
// 回退链段），都会在这里变红。断言按独立 token 匹配，避免 so360 / so360-baike 误伤。
const KEY_GATED_ENGINES = [
  "baidu", "kimi", "aliyun", "doubao", "zhihu_global", "zhihu_site", "zhipu", "bocha", "metaso",
  "perplexity", "serpbase", "serply", "deepseek-tools", "deepseek-image", "deepseek-official", "you", "openai",
  "gemini", "claude", "grok", "brave_api", "serper", "outcrawl", "google", "yandex_api",
  "yuanbao", "specstream", "tapline", "tinyfish", "jina", "degoog", "agy",
];
const mentionsToken = (text, id) => new RegExp(`(^|[^\\w-])${id.replace(/-/g, "\\-")}([^\\w-]|$)`).test(text);

test("0.41.0 提示词：无 key 的引擎在提示词全文里零点名", async () => {
  const restore = clearEnv(KEY_GATED_ENGINES.flatMap(() => []).concat([
    "BAIDU_API_KEY", "MOONSHOT_API_KEY", "DASHSCOPE_API_KEY", "DOUBAO_SEARCH_API_KEY", "WEB_SEARCH_API_KEY",
    "ZHIHU_API_KEY", "ZHIPU_API_KEY", "BOCHA_API_KEY", "METASO_API_KEY", "PERPLEXITY_API_KEY",
    "SERPBASE_API_KEY", "SERPLY_API_KEY", "DEEPSEEK_API_KEY", "YOUCOM_API_KEY", "OPENAI_API_KEY",
    "GEMINI_API_KEY", "GOOGLE_API_KEY", "ANTHROPIC_API_KEY", "XAI_API_KEY", "BRAVE_API_KEY",
    "SERPER_API_KEY", "OUTCRAWL_API_KEY", "GOOGLE_CSE_API_KEY", "YANDEX_API_KEY", "YUANBAO_API_KEY",
    "SPECSTREAM_API_KEY", "TAPLINE_API_KEY", "TINYFISH_API_KEY", "JINA_API_KEY",
  ]));
  try {
    const { sections } = await mountCapturingPrompt({}, { credentials: null });
    const text = sectionText(sections);
    assert.ok(text.length > 0, "系统提示词段落未生成");
    const leaked = KEY_GATED_ENGINES.filter((id) => mentionsToken(text, id));
    assert.deepEqual(leaked, [], `无 key 的引擎仍被提示词点名：${leaked.join(", ")}`);
  } finally { restore(); }
});

test("0.41.0 手册：无 key 的引擎在手册全文里零点名", async () => {
  const restore = clearEnv([
    "BAIDU_API_KEY", "MOONSHOT_API_KEY", "DASHSCOPE_API_KEY", "DOUBAO_SEARCH_API_KEY", "WEB_SEARCH_API_KEY",
    "ZHIHU_API_KEY", "ZHIPU_API_KEY", "BOCHA_API_KEY", "METASO_API_KEY", "PERPLEXITY_API_KEY",
    "SERPBASE_API_KEY", "SERPLY_API_KEY", "DEEPSEEK_API_KEY", "YOUCOM_API_KEY", "OPENAI_API_KEY",
    "GEMINI_API_KEY", "GOOGLE_API_KEY", "ANTHROPIC_API_KEY", "XAI_API_KEY", "BRAVE_API_KEY",
    "SERPER_API_KEY", "OUTCRAWL_API_KEY", "GOOGLE_CSE_API_KEY", "YANDEX_API_KEY", "YUANBAO_API_KEY",
    "SPECSTREAM_API_KEY", "TAPLINE_API_KEY", "TINYFISH_API_KEY", "JINA_API_KEY",
  ]);
  try {
    const text = await enginesText({}, { credentials: null });
    const leaked = KEY_GATED_ENGINES.filter((id) => mentionsToken(text, id));
    assert.deepEqual(leaked, [], `无 key 的引擎仍被手册点名：${leaked.join(", ")}`);
  } finally { restore(); }
});

test("0.41.0 提示词：配了 BAIDU_API_KEY 后 baidu 重新出现（env 三源判定之一）", async () => {
  const saved = process.env.BAIDU_API_KEY;
  process.env.BAIDU_API_KEY = "sk-test-not-a-real-key";
  try {
    const { sections } = await mountCapturingPrompt({});
    const text = sectionText(sections);
    assert.ok(text.length > 0, "系统提示词段落未生成");
    const enabledLine = listAfter(text, "Current mode: bing. Enabled engines: ") ?? [];
    assert.ok(enabledLine.includes("baidu"), `env 有 key 却把 baidu 藏了：${enabledLine.join(",")}`);
  } finally {
    if (saved === undefined) delete process.env.BAIDU_API_KEY; else process.env.BAIDU_API_KEY = saved;
  }
});

test("0.41.0 提示词：key 写在 config 字段（非 env、非凭据中心）时同样不隐藏", async () => {
  const saved = process.env.BAIDU_API_KEY;
  delete process.env.BAIDU_API_KEY;
  try {
    // 三源判定：凭据中心为 null + 环境变量为空，只有本条目 config 里有 key
    const { sections } = await mountCapturingPrompt({ baiduApiKey: "sk-from-settings-page" });
    const text = sectionText(sections);
    const enabledLine = listAfter(text, "Current mode: bing. Enabled engines: ") ?? [];
    assert.ok(enabledLine.includes("baidu"), `config 有 key 却把 baidu 藏了（三源判定漏了 config 源）：${enabledLine.join(",")}`);
  } finally {
    if (saved !== undefined) process.env.BAIDU_API_KEY = saved;
  }
});

test("0.41.0 提示词：keyless 引擎（exa/tavily/keenable/firecrawl/parallel）永不因缺 key 被隐藏", async () => {
  const saved = Object.fromEntries(["EXA_API_KEY", "TAVILY_API_KEY", "KEENABLE_API_KEY", "FIRECRAWL_API_KEY", "PARALLEL_API_KEY"].map((k) => [k, process.env[k]]));
  for (const k of Object.keys(saved)) delete process.env[k];
  try {
    const { sections } = await mountCapturingPrompt({});
    const text = sectionText(sections);
    const enabledLine = listAfter(text, "Current mode: bing. Enabled engines: ") ?? [];
    for (const id of ["exa", "tavily", "keenable", "firecrawl", "parallel"]) {
      assert.ok(enabledLine.includes(id), `keyless 引擎 ${id} 被误藏（它们无 key 也能跑）`);
    }
  } finally {
    for (const [k, v] of Object.entries(saved)) { if (v !== undefined) process.env[k] = v; }
  }
});

// ── 手册面（0.41.0 补包）：缺 key / 缺前置的引擎同样不该出现在 engines 主题 ──────────
// 上一版这里只过滤了「设置页勾选」，没过滤「有没有 key」——模型调一次手册就能把
// baidu 这类必然失败的 id 又捡回去，与系统提示词里的隐藏自相矛盾。
const clearEnv = (names) => {
  const saved = Object.fromEntries(names.map((k) => [k, process.env[k]]));
  for (const k of names) delete process.env[k];
  return () => { for (const [k, v] of Object.entries(saved)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; } };
};

test("0.41.0 手册 engines：无 key 的付费引擎不出现在 Enabled ids 里", async () => {
  const restore = clearEnv(["BAIDU_API_KEY", "MOONSHOT_API_KEY", "PERPLEXITY_API_KEY", "JINA_API_KEY"]);
  try {
    const text = await enginesText({}, { credentials: null });
    const ids = listAfter(text, "Enabled ids (pass as engine): ");
    assert.ok(ids, `Enabled ids 段落缺失：${text}`);
    for (const banned of ["baidu", "kimi", "perplexity", "jina"]) {
      assert.ok(!ids.includes(banned), `无 key 的 ${banned} 仍出现在 Enabled ids`);
    }
    // 隐藏只报数量，不列 id —— 列出来等于又把死 id 塞回上下文
    assert.ok(/enabled but unusable until their API key or prerequisite is configured/.test(text), `缺少隐藏计数说明：${text}`);
    for (const banned of ["baidu", "perplexity"]) {
      assert.ok(!text.includes(` ${banned} `) && !text.includes(`, ${banned},`) && !text.includes(`, ${banned}.`),
        `隐藏说明里点名了 ${banned}`);
    }
  } finally { restore(); }
});

test("0.41.0 手册 engines：keyless 引擎不因缺 key 被误藏", async () => {
  const restore = clearEnv(["EXA_API_KEY", "TAVILY_API_KEY", "KEENABLE_API_KEY", "FIRECRAWL_API_KEY", "PARALLEL_API_KEY", "ANYSEARCH_API_KEY"]);
  try {
    const text = await enginesText({}, { credentials: null });
    const ids = listAfter(text, "Enabled ids (pass as engine): ");
    for (const id of ["exa", "tavily", "keenable", "firecrawl", "parallel", "anysearch", "bing", "so360"]) {
      assert.ok(ids.includes(id), `keyless 引擎 ${id} 被误藏`);
    }
  } finally { restore(); }
});

test("0.41.0 手册 engines：第二凭据缺失（google 无 cx / yandex 无 folderId）仍算不可用", async () => {
  const restore = clearEnv(["GOOGLE_CSE_API_KEY", "YANDEX_API_KEY"]);
  try {
    // 有 key、无第二凭据 → 隐藏
    const partial = await enginesText(
      { googleCseApiKey: "k", yandexApiKey: "k" },
      { credentials: null },
    );
    const idsPartial = listAfter(partial, "Enabled ids (pass as engine): ");
    assert.ok(!idsPartial.includes("google"), "有 key 无 cx 的 google 仍被列为可用");
    assert.ok(!idsPartial.includes("yandex_api"), "有 key 无 folderId 的 yandex_api 仍被列为可用");

    // 补齐第二凭据 → 出现
    const full = await enginesText(
      { googleCseApiKey: "k", googleCseId: "cx123", yandexApiKey: "k", yandexFolderId: "f1" },
      { credentials: null },
    );
    const idsFull = listAfter(full, "Enabled ids (pass as engine): ");
    assert.ok(idsFull.includes("google"), "key + cx 齐备却把 google 隐藏了");
    assert.ok(idsFull.includes("yandex_api"), "key + folderId 齐备却把 yandex_api 隐藏了");
  } finally { restore(); }
});

test("0.41.0 手册 engines：非 key 前置（degoog 实例池 / agy CLI）也纳入可用性判定", async () => {
  // degoog：空实例池 → 隐藏；给了实例 → 出现
  const noPool = await enginesText({}, { credentials: null });
  const idsNoPool = listAfter(noPool, "Enabled ids (pass as engine): ");
  assert.ok(!idsNoPool.includes("degoog"), "degoogInstances 为空却把 degoog 列为可用");

  const withPool = await enginesText({ degoogInstances: ["https://d.example.com"] }, { credentials: null });
  const idsWithPool = listAfter(withPool, "Enabled ids (pass as engine): ");
  assert.ok(idsWithPool.includes("degoog"), "给了实例池却仍把 degoog 隐藏");

  // agy：本机无 CLI → 隐藏（测试机上通常没装；装了则断言反向，避免环境依赖导致假红）
  const agyText = await enginesText({}, { credentials: null });
  const idsAgy = listAfter(agyText, "Enabled ids (pass as engine): ");
  const cliPresent = idsAgy.includes("agy");
  const cliProbe = await import("node:child_process").then(({ execSync }) => {
    try { execSync("agy --version", { stdio: "ignore" }); return true; } catch { return false; }
  });
  assert.equal(cliPresent, cliProbe, `agy 可用性与本机 CLI 实际状态不一致（CLI=${cliProbe}，列为可用=${cliPresent}）`);
});

// 0.41.2：浏览器档（baidu_browser / so360_browser / sogou_browser / …）**不参与**可用性隐藏。
// 0.41.1 曾把「缺 dsh-browser-cdp」并入同一张表，结果依赖未装时九个免 key 引擎整体从
// 提示词消失 —— 用户反而找不到「装个依赖就能用」的入口。修正后的契约：依赖装没装都照常列出，
// 点名后由 provider.search 抛 gateClosedReason 并给出可执行指引（失败信息本身就是入口）。
// 本用例钉住「依赖未就位 → 提示词与手册仍然点名」。
const BROWSER_TIER = ["baidu_browser", "so360_browser", "sogou_browser", "yandex_browser",
  "mojeek_browser", "ecosia_browser", "brave_browser", "google_browser", "google_hk_browser"];

test("0.41.2 浏览器档：依赖未就位时提示词与手册仍然点名（依赖态不参与隐藏）", async () => {
  const tool = await mountWith({}, { credentials: null, browserDep: false });
  assert.ok(tool, "search_fetch_tool_manual 未注册");
  const manual = (await tool.execute({ topic: "engines" })).text;
  const ids = listAfter(manual, "Enabled ids (pass as engine): ");
  assert.ok(ids, `手册缺少 Enabled ids 段落：${manual}`);

  // 提示词段：按独立 token 判，避免 `so360_browser` 被 `so360` 的前缀匹配误伤
  const promptMentions = (engine) => new RegExp(`(^|[\\s,(:])${engine}([\\s,.)]|$)`).test(lastPrompt);

  for (const engine of BROWSER_TIER) {
    assert.ok(ids.includes(engine), `browser-fetch 不在位，${engine} 却从手册 Enabled ids 消失（依赖态不该参与隐藏）`);
    assert.ok(promptMentions(engine), `browser-fetch 不在位，${engine} 却从系统提示词消失（依赖态不该参与隐藏）`);
  }
});

test("0.41.2 浏览器档：依赖就位时同样在列表（两种依赖态一致）", async () => {
  const tool = await mountWith({}, { credentials: null, browserDep: true });
  assert.ok(tool, "search_fetch_tool_manual 未注册");
  const manual = (await tool.execute({ topic: "engines" })).text;
  const ids = listAfter(manual, "Enabled ids (pass as engine): ");
  for (const engine of BROWSER_TIER) {
    assert.ok(ids.includes(engine), `browser-fetch 就位，${engine} 却从手册 Enabled ids 消失`);
  }
  assert.ok(/baidu_browser/.test(lastPrompt), "browser-fetch 就位，提示词里却没有 baidu_browser");
});

test("0.41.2 浏览器档：无 key 也照常列出（它们本来就不需要 key）", async () => {
  // 清空所有 key 后，付费引擎被隐藏，但浏览器档必须仍在 —— 否则「无 key 也能搜」的路就断了。
  const tool = await mountWith({}, { credentials: null, browserDep: false });
  assert.ok(tool, "search_fetch_tool_manual 未注册");
  const manual = (await tool.execute({ topic: "engines" })).text;
  const ids = listAfter(manual, "Enabled ids (pass as engine): ");
  assert.ok(ids.includes("baidu_browser"), "无 key 场景把 baidu_browser 也藏了（它是百度唯一免 key 通路）");
  assert.ok(ids.includes("so360_browser"), "无 key 场景把 so360_browser 也藏了");
  // 对照：付 key 档仍应被隐藏
  assert.ok(!ids.includes("baidu"), "无 key 的 baidu（付费档）未被隐藏");
  assert.ok(!ids.includes("perplexity"), "无 key 的 perplexity（付费档）未被隐藏");
});
