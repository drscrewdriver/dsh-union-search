// 0.41.91（task_7.8 方向修正）：反机器人验证的通用识别 / 整页证据留存 / 文案已下沉到传输层
// dsh-browser-cdp（src/antibot-evidence.ts，≥1.35.0）；union-search 只消费 FetchRenderedOk.verification
// 并在搜索层中断（不自动重试、不换引擎），以及维护「各搜索引擎反机器人表现」的档案（docs/ANTIBOT.md）。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { browserSearch } from "../lib/index.js";

const baseEv = (over = {}) => ({
  suspected: true,
  signals: ["url:/captcha", "url:/antip", "body:SourceVerifyCode"],
  evidence: { ok: true, dir: "C:/ev/captcha-sample", files: ["page.html", "meta.json"], signals: ["url:/captcha", "url:/antip", "body:SourceVerifyCode"] },
  note: " | verification page evidence retained at C:/ev/captcha-sample (page.html, meta.json; signals: url:/captcha, url:/antip, body:SourceVerifyCode); not solved automatically",
  ...over,
});

test("browserSearch：humanCheck 命中 → bot-wall 且消费传输层证据（不重写、不重试、不换引擎）", async () => {
  const html = "<html><head><title>百度安全验证</title></head><body><div>请拖动滑块</div></body></html>";
  const verification = baseEv();
  const svc = { fetchRenderedHtml: async () => ({ ok: true, finalUrl: "https://www.baidu.com/s?wd=deepseek", statusCode: 200, html, humanCheck: { detected: true, kind: "slider" }, verification }) };
  const res = await browserSearch(svc, { engine: "baidu", query: "deepseek" });
  assert.equal(res.ok, false);
  assert.equal(res.code, "bot-wall");
  assert.equal(res.value.wall, "slider");
  assert.equal(res.value.verifyGrade, "strong");
  assert.equal(res.value.evidence.dir, "C:/ev/captcha-sample");
  assert.equal(res.value.evidence.ok, true);
  assert.ok(res.value.evidence.signals.includes("humanCheck:slider"), "搜索层追加 humanCheck 信号");
  assert.ok(res.value.evidence.signals.includes("url:/captcha"));
  assert.match(res.message, /evidence retained at C:\/ev\/captcha-sample/);
  assert.match(res.message, /not solved automatically/);
  assert.ok(res.message.indexOf("retry this search") < res.message.indexOf("evidence retained"));
});

test("browserSearch：抽取 0 行且传输层判疑似验证页 → bot-wall(suspected)，不误报 empty-serp", async () => {
  const html = "<html><head><title>Yandex verification</title></head><body><p>Please confirm you are not a robot</p></body></html>";
  const verification = baseEv({ signals: ["title:verify", "body:human-check"], evidence: { ok: true, dir: "C:/ev/yandex-susp", files: ["page.html", "meta.json"], signals: ["title:verify", "body:human-check"] }, note: " | verification page evidence retained at C:/ev/yandex-susp (page.html, meta.json; signals: title:verify, body:human-check); not solved automatically" });
  const svc = { fetchRenderedHtml: async () => ({ ok: true, finalUrl: "https://yandex.com/search/?text=deepseek", statusCode: 200, html, humanCheck: { detected: false, kind: null }, verification }) };
  const res = await browserSearch(svc, { engine: "yandex", query: "deepseek" });
  assert.equal(res.ok, false);
  assert.equal(res.code, "bot-wall");
  assert.equal(res.value.wall, "suspected-verification-page");
  assert.equal(res.value.verifyGrade, "suspected");
  assert.equal(res.value.evidence.ok, true);
  assert.equal(res.value.evidence.dir, "C:/ev/yandex-susp");
  assert.match(res.message, /extracted 0 results and the landed page looks like an anti-bot verification page/);
  assert.match(res.message, /not solved automatically/);
});

test("browserSearch：抽取 0 行、传输层无 verification → 仍是 empty-serp + 落点提示", async () => {
  const html = "<html><head><title>deepseek_百度搜索</title></head><body><div id='content_left'></div><p>没有找到相关结果</p></body></html>";
  const svc = { fetchRenderedHtml: async () => ({ ok: true, finalUrl: "https://www.baidu.com/s?wd=deepseek", statusCode: 200, html, humanCheck: { detected: false, kind: null } }) };
  const res = await browserSearch(svc, { engine: "baidu", query: "deepseek" });
  assert.equal(res.ok, false);
  assert.equal(res.code, "empty-serp");
  assert.equal(res.value.evidence, undefined);
  assert.match(res.message, /no result containers matched/);
});

test("browserSearch：老传输层（无 verification 字段）撞墙 → 仍是 bot-wall，证据字段如实说明传输层未提供", async () => {
  const html = "<html><head><title>百度安全验证</title></head><body><div>请拖动滑块</div></body></html>";
  const svc = { fetchRenderedHtml: async () => ({ ok: true, finalUrl: "https://www.baidu.com/s?wd=deepseek", statusCode: 200, html, humanCheck: { detected: true, kind: "slider" } }) };
  const res = await browserSearch(svc, { engine: "baidu", query: "deepseek" });
  assert.equal(res.ok, false);
  assert.equal(res.code, "bot-wall");
  assert.equal(res.value.verifyGrade, "strong");
  assert.equal(res.value.evidence.ok, false);
  assert.match(res.value.evidence.error, /dsh-browser-cdp >= 1\.35\.0/);
  assert.ok(res.value.evidence.signals.includes("humanCheck:slider"));
  assert.doesNotMatch(res.message, /evidence retained at/);
});

test("源码钉点：通用验证页识别/落盘只在传输层；本仓 serp.ts 只读 rendered.verification", () => {
  const serp = fs.readFileSync("src/engines/browser/serp.ts", "utf8");
  assert.ok(serp.includes("rendered.verification"), "必须消费传输层字段");
  assert.ok(serp.includes("export interface TransportVerification"));
  assert.ok(!serp.includes("detectSuspectedVerificationPage"), "不得在搜索插件里重复实现通用检测");
  assert.ok(!serp.includes("saveVerificationEvidence"), "不得在搜索插件里重复实现证据落盘");
  assert.equal(fs.existsSync("src/engines/browser/verification-evidence.ts"), false, "旧的本仓通用模块应已删除（下沉到 dsh-browser-cdp）");
});

test("引擎反机器人档案：docs/ANTIBOT.md 留档各引擎实测拦截形态，并引用真机样本", () => {
  const doc = fs.readFileSync("docs/ANTIBOT.md", "utf8");
  for (const key of ["搜狗百科", "搜狗资讯", "Google", "/captcha", "antip=new_hd", "SourceVerifyCode", "ds_svcp", "/sorry", "sogou-baike-botwall-live.html", "browser-cdp"]) {
    assert.ok(doc.includes(key), "档案缺 " + key);
  }
  const live = fs.readFileSync("test/fixtures/engines/sogou-baike-botwall-live.html", "utf8");
  assert.ok(live.includes("tcaptchaAppId") && live.includes("SourceVerifyCode"), "真机验证页样本必须保留特征");
});
