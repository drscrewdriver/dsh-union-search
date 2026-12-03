#!/usr/bin/env node
// 0.40.0 · Phase 5 摸底排查探针
// 读 lib/index.js（构建产物），逐个跑 HTTP 垂直档真实请求 + 遍历 SLOT_SERP 浏览器格元数据，
// 输出「三态」Markdown 表：ok / degraded / blocked。
//
// 用法：
//   node bin/probe-verticals.mjs              # 打印到 stdout
//   node bin/probe-verticals.mjs --write      # 同时写入 docs/verticals-probe.md
//   node bin/probe-verticals.mjs --query "关键词" --timeout 9000
//
// 设计约束（spec §6 / R7 证据门禁）：
//   - 浏览器格不发网络请求，只读 SLOT_SERP 元数据（blocked/pending/covered 由证据等级决定）。
//   - HTTP 档发一次真实短超时请求；失败/超时可复现，落 blocked（附原因），不当作红。
//   - 本探针不进 `pnpm test` 离线门禁（依赖外网，易 flaky），只作发版前人工摸底。
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");

// 每槽 minRows 基线（spec §7 / G9）
const MIN_ROWS = { news: 5, baike: 3, wiki: 3, image: 8, video: 8, dev: 5 };

function parseArgs(argv) {
  const out = { write: false, query: "DeepSeek Harness", timeout: 9000 };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--write") out.write = true;
    else if (a === "--query") out.query = String(argv[++i] ?? out.query);
    else if (a === "--timeout") out.timeout = Number(argv[++i]) || out.timeout;
  }
  return out;
}

// 从 lib 产物动态取函数；缺失记为 blocked（未导出=骨架未接线）
async function loadLib() {
  const mod = await import(pathToFileURL(join(ROOT, "lib", "index.js")).href);
  return mod;
}

// 归一化引擎搜索结果 → sources 数组
function sourcesOf(res) {
  if (!res) return [];
  if (Array.isArray(res)) return res;
  if (Array.isArray(res.sources)) return res.sources;
  if (Array.isArray(res.items)) return res.items;
  return [];
}

// 首条真链样本（url + title 截断）
function firstLink(sources) {
  const s = sources[0];
  if (!s) return "";
  const url = String(s.url || s.link || "");
  const title = String(s.title || "").replace(/\s+/g, " ").slice(0, 40);
  return `${title}${url ? " → " + url.slice(0, 60) : ""}`;
}

function classify(errMsg) {
  const m = String(errMsg || "").toLowerCase();
  if (m.includes("blocked") || m.includes("below minrows") || m.includes("non-json") || m.includes("invalid-response")) return "blocked";
  return "blocked"; // 网络/超时/解析异常统一 blocked，原因列注明
}

async function probeHttp(mod, entry, query, timeoutMs) {
  const fn = mod[entry.fn];
  if (typeof fn !== "function") {
    return { state: "blocked", rows: 0, detail: `未导出 ${entry.fn}（骨架未接线）`, link: "" };
  }
  const signal = AbortSignal.timeout(timeoutMs);
  try {
    const res = await fn(query, 5, {}, signal);
    const sources = sourcesOf(res);
    const min = MIN_ROWS[entry.slot] ?? 1;
    if (sources.length === 0) return { state: "blocked", rows: 0, detail: "返回 0 行", link: "" };
    const state = sources.length >= min ? "ok" : "degraded";
    return { state, rows: sources.length, detail: state === "ok" ? `≥ minRows ${min}` : `< minRows ${min}`, link: firstLink(sources) };
  } catch (e) {
    return { state: classify(e && e.message), rows: 0, detail: String((e && e.message) || e).replace(/\s+/g, " ").slice(0, 120), link: "" };
  }
}

// 浏览器格：只读 SLOT_SERP 元数据，不发请求
function probeBrowserCell(spec) {
  const status = spec.status || "pending-evidence";
  const state = status === "covered-by-http" ? "covered" : (status === "ready" ? "ok" : (spec.evidence === "E3" ? "blocked" : "pending"));
  const reason = spec.blockedReason ? String(spec.blockedReason).replace(/\s+/g, " ").slice(0, 100) : (status === "covered-by-http" ? `HTTP 覆盖：${spec.coveredBy || ""}` : `证据 ${spec.evidence || "?"} / ${status}`);
  return { state, reason, hasUrl: typeof spec.buildUrl === "function", hasSel: !!spec.rowSel };
}

const HTTP_TABLE = [
  { id: "so360", slot: "web", fn: "searchSo360" },
  { id: "so360-news", slot: "news", fn: "searchSo360News" },
  { id: "so360-baike", slot: "baike", fn: "searchSo360Baike" },
  { id: "so360-image", slot: "image", fn: "searchSo360Image" },
  { id: "googlenews", slot: "news", fn: "searchGoogleNews" },
  { id: "bilibili", slot: "video", fn: "searchBilibiliVideo" },
  { id: "sogou-video", slot: "video", fn: "searchSogouVideo" },
  { id: "wikipedia", slot: "wiki", fn: "searchWikipediaVertical" },
  { id: "stackoverflow", slot: "dev", fn: "searchStackOverflowVertical" },
  { id: "csdn", slot: "dev", fn: "searchCsdn" },
  { id: "so_51cto", slot: "dev", fn: "searchSo51Cto" },
];

const ICON = { ok: "✅ ok", degraded: "⚠️ degraded", blocked: "⛔ blocked", pending: "❓ pending", covered: "🔗 covered-by-http" };

async function main() {
  const args = parseArgs(process.argv);
  const mod = await loadLib();

  const lines = [];
  lines.push("# 垂直槽摸底报告 (verticals-probe)");
  lines.push("");
  lines.push(`> 生成方式：\`node bin/probe-verticals.mjs --write\`（读 \`lib/index.js\`，真实网络）。查询词：\`${args.query}\`，HTTP 超时 ${args.timeout}ms。`);
  lines.push(`> 三态：✅ ok（≥minRows）/ ⚠️ degraded（>0 且 <minRows）/ ⛔ blocked（0 行或抛错/超时/未导出）。浏览器格不发请求，只读 \`SLOT_SERP\` 元数据。`);
  lines.push(">");
  lines.push("> 读表须知：HTTP 档的 blocked 需区分两类——(a) 设计性 blocked：so_51cto（代码主动抛 blocked，反爬壳）等，属预期；(b) 环境性 blocked：fetch failed / aborted / 0 rows 多因本机出口未挂对应代理（wikipedia、googlenews 需 global 代理，见 DEFAULT_EGRESS）或外网抖动，非代码缺陷。探针传空 cfg（无代理），故 global 档在此环境普遍 blocked 属正常；在正确 egress 的重试下应转 ok。");
  lines.push("");

  // ── HTTP 档 ──
  lines.push("## HTTP 垂直档（真实请求）");
  lines.push("");
  lines.push("| 引擎 | 槽 | 状态 | 行数 | 首条真链样本 | 备注 |");
  lines.push("|---|---|---|---|---|---|");
  for (const e of HTTP_TABLE) {
    const r = await probeHttp(mod, e, args.query, args.timeout);
    lines.push(`| \`${e.id}\` | ${e.slot} | ${ICON[r.state] || r.state} | ${r.rows} | ${r.link || "—"} | ${r.detail} |`);
    process.stderr.write(`  http ${e.id}: ${r.state} (${r.rows})\n`);
  }
  lines.push("");

  // ── 浏览器格 ──
  lines.push("## 浏览器槽矩阵（SLOT_SERP 元数据，不发请求）");
  lines.push("");
  lines.push("| provider | 槽 | 状态 | buildUrl | 选择器 | 依据 |");
  lines.push("|---|---|---|---|---|---|");
  const listSlotSerp = mod.listSlotSerp;
  if (typeof listSlotSerp === "function") {
    for (const spec of listSlotSerp()) {
      const c = probeBrowserCell(spec);
      lines.push(`| ${spec.provider} | ${spec.slot} | ${ICON[c.state] || c.state} | ${c.hasUrl ? "有" : "无"} | ${c.hasSel ? "有" : "无（门禁）"} | ${c.reason} |`);
      process.stderr.write(`  browser ${spec.provider}/${spec.slot}: ${c.state}\n`);
    }
  } else {
    lines.push("| — | — | ⛔ blocked | — | — | listSlotSerp 未导出 |");
  }
  lines.push("");

  // ── 复现命令 ──
  lines.push("## 复现");
  lines.push("");
  lines.push("```bash");
  lines.push("pnpm run build");
  lines.push("node bin/probe-verticals.mjs --write");
  lines.push("```");
  lines.push("");

  const report = lines.join("\n");
  process.stdout.write(report);
  if (args.write) {
    const outDir = join(ROOT, "docs");
    mkdirSync(outDir, { recursive: true });
    const outPath = join(outDir, "verticals-probe.md");
    writeFileSync(outPath, report, "utf8");
    process.stderr.write(`\nwritten: ${outPath}\n`);
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
