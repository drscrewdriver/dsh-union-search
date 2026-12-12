// 相关性守卫判据（0.11.3-rc.1 起，移植上游 5001357 + d019d04 终版三条件）。
// 消费面：searchBing 既有接线 + searchDdgHtml/searchDdgLite/searchSearxng 出口（rc.2 接线）。
// 引擎函数本体需网络，此处测判据与 guardRelevance 出口语义。
import { test } from "node:test";
import assert from "node:assert/strict";
import { looksRelevant, queryOverlapTokens, guardRelevance } from "../lib/index.js";

test("tokens: 中文单字不再入判据，二元组保留", () => {
  const t = queryOverlapTokens("系统");
  assert.deepEqual(t, ["系统"]);
  const t2 = queryOverlapTokens("水"); // 单字 run → 无 token（判据放行，不拦截）
  assert.deepEqual(t2, []);
});

test("强命中：标题含中文 bigram + 另一 token 命中 → 相关", () => {
  const sources = [
    { title: "DeepSeek V3 推理成本分析", snippet: "讨论推理成本与部署", url: "https://a.example/x" },
    { title: "无关新闻一", snippet: "另一条新闻", url: "https://b.example" },
    { title: "无关新闻二", snippet: "又一条新闻", url: "https://c.example" },
  ];
  assert.equal(looksRelevant("DeepSeek 推理成本", sources), true);
});

test("标题零命中：token 只泡在正文/URL 里 → 判无关（缓存页形态）", () => {
  const sources = [
    { title: "每日热点快讯", snippet: "页面导航含 DeepSeek 话题标签", url: "https://news.example/tag/DeepSeek" },
    { title: "财经早报", snippet: "提及推理成本一词", url: "https://news.example/a" },
    { title: "科技早报", snippet: "无关内容", url: "https://news.example/b" },
  ];
  assert.equal(looksRelevant("DeepSeek 推理成本", sources), false);
});

test("纯符号/单字查询无法判定 → 放行不误杀", () => {
  assert.equal(looksRelevant("????", [{ title: "任何", snippet: "页面", url: "u" }]), true);
  assert.equal(looksRelevant("水", [{ title: "任何", snippet: "页面", url: "u" }]), true);
});

test("短 ASCII 词不算标题强命中（gt/max 型号后缀教训）", () => {
  // 标题只含 "gt"（2 字母），不含 ≥4 位词或中文 bigram → titleTokens 回退 usable 前，
  // titleStrong 为空时 titleTokens=usable，gt 可作标题 token——真正把关在 token 重叠与源数。
  const sources = [{ title: "gt vs max 对比", snippet: "讨论 gt 与 max 的差异", url: "https://x.example" }];
  assert.equal(looksRelevant("gt max", sources), true);
  // 标题不含任何查询 token、仅在 URL 出现 → titleMatched=0 → 判无关
  const junk = [{ title: "首页", snippet: "欢迎光临", url: "https://site.example/gtmax" }];
  assert.equal(looksRelevant("gtmax", junk), false);
});

test("命中源占比：6 条里仅 1 条命中 → 不足 1/3 判无关", () => {
  const hit = { title: "Kiro 使用指南", snippet: "Kiro 是什么", url: "https://a.example/kiro" };
  const noise = (i) => ({ title: `新闻标题${i}`, snippet: `内容${i}`, url: `https://n.example/${i}` });
  assert.equal(looksRelevant("Kiro 使用指南", [hit, noise(1), noise(2), noise(3), noise(4), noise(5)]), false);
  // 3 条里 1 条命中：ceil(3/3)=1 → 达标
  assert.equal(looksRelevant("Kiro 使用指南", [hit, noise(1), noise(2)]), true);
});

test("纯数字查询：标题含数字才放行", () => {
  assert.equal(looksRelevant("2026", [{ title: "2026 年展望", snippet: "正文", url: "u" }]), true);
  assert.equal(looksRelevant("2026", [{ title: "年展望", snippet: "正文", url: "u" }]), false);
});

test("guardRelevance: 无关批次洗空且清掉 content 残留", () => {
  const dirty = {
    sources: [
      { title: "每日热点快讯", snippet: "导航里提到 DeepSeek 标签", url: "https://n.example/1" },
      { title: "财经早报", snippet: "推理成本四个字", url: "https://n.example/2" },
      { title: "体育早报", snippet: "无关", url: "https://n.example/3" },
    ],
    truncated: false,
    content: "聚合提示文本",
  };
  const out = guardRelevance("DeepSeek 推理成本", dirty);
  assert.deepEqual(out.sources, []);
  assert.equal(out.truncated, false);
  assert.equal(out.content, undefined, "洗空后不得残留聚合文案");
});

test("guardRelevance: 相关批次与空结果原样透传", () => {
  const good = { sources: [{ title: "DeepSeek 推理成本分析", snippet: "分析推理成本", url: "https://a.example" }], truncated: false };
  assert.equal(guardRelevance("DeepSeek 推理成本", good), good);
  const empty = { sources: [], truncated: false };
  assert.equal(guardRelevance("anything", empty), empty);
});

// ── 0.41.4（改动 2）：双向修正的真机样本 ─────────────────────────────────────
// 两组 fixture 都是 cn.bing.com 真机抓取（test/lib/bing-serp-*.json），
// 采集方式见 .tmp/capture-relevance-fixtures.mjs：按 bing.ts 的 b_algo 正则重放解析，
// **不跑守卫**，所以落盘的是守卫看到的原始 sources。
// 这两条是「回退即失败」的钉子：把 FILLER_BIGRAMS 或标题比例门去掉，对应一条立刻变红。
import fs from "node:fs";

const fixture = (name) => JSON.parse(fs.readFileSync(new URL(`./lib/${name}`, import.meta.url), "utf8"));

test("真机样本 · 防误杀：NTSTATUS 长中文查询不再被判无关（旧守卫 matched/usable=1/6<0.5）", () => {
  const { query, sources } = fixture("bing-serp-relevant.json");
  assert.equal(sources.length, 10, "fixture 应为 10 条真机结果");
  // 前提：填充二元组确实进了 token 集（否则这条样本测不到停用表）
  const tokens = queryOverlapTokens(query);
  assert.ok(tokens.includes("是什") && tokens.includes("东西"), `token 集未含填充二元组：${tokens.join(",")}`);
  assert.equal(looksRelevant(query, sources), true, "真相关的 NTSTATUS 批次被误杀");
});

test("真机样本 · 防放行：EXIT 降级 SERP 必须被判无关（旧守卫放行了）", () => {
  const { query, sources } = fixture("bing-serp-degraded.json");
  assert.equal(sources.length, 10, "fixture 应为 10 条降级结果");
  assert.equal(looksRelevant(query, sources), false, "服务端降级 SERP（exit 词典页）被放行");
});

test("停用表：填充二元组被剔除，但纯填充查询回退原集（不洗成空）", () => {
  // 「是什么东西」剔完为空 → 必须回退原集，否则 token 集变空会被判 true 而失去判据
  const tokens = queryOverlapTokens("是什么东西");
  assert.ok(tokens.length > 0, "token 集为空");
  // 该查询若配一批完全无关的结果，仍要判无关（证明回退后判据还在）
  const junk = [
    { title: "剑桥词典", snippet: "无关", url: "https://d.example" },
    { title: "百度百科", snippet: "无关", url: "https://b.example" },
    { title: "菜鸟教程", snippet: "无关", url: "https://c.example" },
  ];
  assert.equal(looksRelevant("是什么东西", junk), false, "纯填充查询在回退原集后失去了判据");
});

test("标题比例门：usable>=4 时只命中首个 token 不足以放行", () => {
  // 构造 4 个 token 的查询，结果标题只含第一个 token → titleMatched=1 < ceil(4*0.25)=1？不，
  // ceil(4*0.25)=1，故 4 token 时 1 个仍达标；用 5 个 token 让门槛升到 2。
  const sources = [
    { title: "exit 相关页面", snippet: "exit code status npm install 全都在正文里", url: "https://a.example" },
    { title: "另一页 exit", snippet: "exit code status npm install 同样在正文", url: "https://b.example" },
  ];
  // token: exit/code/status/npm/install → usable=5，titleMatched 只有 exit（1）< ceil(5*0.25)=2
  assert.equal(looksRelevant("exit code status npm install", sources), false,
    "标题只命中首个 token 却放行（标题比例门失效）");
  // 对照：把另外两个 token 也写进标题 → 达标
  const better = [
    { title: "exit code 与 npm install 排错", snippet: "status 相关", url: "https://a.example" },
    { title: "另一页", snippet: "exit code status npm install 正文", url: "https://b.example" },
  ];
  assert.equal(looksRelevant("exit code status npm install", better), true,
    "标题命中足够却仍被判无关（比例门过严）");
});
