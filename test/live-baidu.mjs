// 真机回归：把 ego 浏览器抓下的真实百度 SERP HTML 喂给编译产物里的 browserSearch。
// 这不是单测（不进 npm test），是验收脚本 —— 只有手动在真机跑时才需要。
//
// 用法：node test/live-baidu.mjs
// 通过判据（MVP M1~M5）：
//   M1 sources[] 带 url/title
//   M2 零 baidu.com/link 壳
//   M3 真机 ≥5 条
//   M4 验证码页给明确错误（本脚本另跑一次 captcha fixture）
//   M5 一条命令可观测
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { browserSearch } from "../lib/index.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const livePath = path.join(here, "fixtures", "baidu-serp-live.html");

function fail(msg) {
  console.error(`\n  ✗ ${msg}`);
  process.exitCode = 1;
}
function ok(msg) {
  console.log(`  ✓ ${msg}`);
}

if (!fs.existsSync(livePath)) {
  console.error(`missing live fixture: ${livePath}\n(run the ego probe first: navigate to baidu SERP, dump outerHTML)`);
  process.exit(2);
}
const html = fs.readFileSync(livePath, "utf8");
console.log(`live fixture: ${(html.length / 1024).toFixed(0)} KB\n`);

// ── 真机 SERP ────────────────────────────────────────────────────────────
const svc = {
  async fetchRenderedHtml(req) {
    return { ok: true, finalUrl: req.url, statusCode: 200, html, truncated: false };
  },
};

const res = await browserSearch(svc, { engine: "baidu", query: "DeepSeek Harness", includeKinds: ["web", "baike", "aggregate"] });

console.log("── M1/M3: 抽取结果 ──");
if (!res.ok) {
  fail(`browserSearch 失败: ${res.code} — ${res.message}`);
  process.exit(1);
}
const v = res.value;
console.log(`  allCount=${v.allCount} visibleCount=${v.visibleCount} kindCounts=${JSON.stringify(v.kindCounts)}`);

// M1: url/title
const badField = v.sources.filter((s) => !/^https?:\/\//.test(s.url) || !s.title);
if (badField.length > 0) fail(`M1: ${badField.length} 条缺 url/title`);
else ok(`M1: ${v.sources.length} 条全部有 url + title`);

// M2: 零跳转壳
const shells = v.sources.filter((s) => /baidu\.com\/link|so\.com\/link|\/link\?/i.test(s.url));
if (shells.length > 0) fail(`M2: ${shells.length} 条是跳转壳\n${shells.map((s) => "     " + s.url).join("\n")}`);
else ok("M2: 零跳转壳");

// M3: ≥5
if (v.sources.length < 5) fail(`M3: 只有 ${v.sources.length} 条 (<5)`);
else ok(`M3: ${v.sources.length} 条 (≥5)`);

// 重复率（质量附加观察，不作硬判据）
const urls = new Set(v.sources.map((s) => s.url));
if (urls.size !== v.sources.length) fail(`URL 有重复: ${v.sources.length} 条 / ${urls.size} 唯一`);
else ok(`URL 唯一: ${urls.size}`);

console.log("\n── 结果明细 ──");
for (const [i, s] of v.sources.entries()) {
  console.log(`  ${String(i + 1).padStart(2)}. [${s.kind}] ${s.title}`);
  console.log(`      ${s.url}`);
}
if (v.notes.length > 0) {
  console.log("\n  notes:");
  for (const n of v.notes) console.log(`    - ${n}`);
}

// ── M4: 验证码页必须报错（不能是空数组）─────────────────────────────────
console.log("\n── M4: 验证码页 ──");
const captchaSvc = {
  async fetchRenderedHtml(req) {
    return {
      ok: true,
      finalUrl: "https://wappass.baidu.com/static/captcha/tuxing.html?ak=x",
      statusCode: 200,
      html: "<html><head><title>百度安全验证</title></head><body>请完成安全验证</body></html>",
      truncated: false,
    };
  },
};
const cap = await browserSearch(captchaSvc, { engine: "baidu", query: "q" });
if (cap.ok) fail(`M4: 验证码页被当成成功返回 (${cap.value.sources.length} 条)`);
else if (cap.code !== "bot-wall") fail(`M4: 期望 bot-wall，实际 ${cap.code} — ${cap.message}`);
else ok(`M4: bot-wall — ${cap.message}`);

console.log("");
if (process.exitCode) console.error("结论：未通过\n");
else console.log("结论：M1–M5 全过\n");
