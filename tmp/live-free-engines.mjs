// 免 key 免费引擎实测：ddg / ddg-lite / bing / searxng / anysearch / so360 / so360-baike / so360-image / so360-news
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const m = require("../lib/index.js");

const QUERIES = process.env.Q ? [process.env.Q] : ["DeepSeek Harness", "2026 春节"];
const cfg = { httpsProxy: process.env.PROXY || "", safeSearch: "off", bingMarket: "zh-CN" };

const ENGINES = [
  ["ddg", (q, n) => m.searchDdgHtml(q, n, cfg)],
  ["ddg-lite", (q, n) => m.searchDdgLite(q, n, cfg)],
  ["bing", (q, n) => m.searchBing(q, n, cfg)],
  ["searxng", (q, n) => m.searchSearxng(q, n, cfg)],
  ["anysearch", (q, n) => m.searchAnysearch(q, n, undefined, process.env.ANYSEARCH_KEY || "")],
  ["so360", (q, n) => m.searchSo360(q, n, cfg)],
  ["so360-baike", (q, n) => m.searchSo360Baike(q, n, cfg)],
  ["so360-image", (q, n) => m.searchSo360Image(q, n, cfg)],
  ["so360-news", (q, n) => m.searchSo360News(q, n, cfg)],
];

const out = [];
for (const [name, fn] of ENGINES) {
  for (const q of QUERIES) {
    const t0 = Date.now();
    try {
      const res = await fn(q, 6);
      const ms = Date.now() - t0;
      const src = res?.sources ?? [];
      const noTitle = src.filter((s) => !s.title).length;
      const noSnippet = src.filter((s) => !s.snippet).length;
      const dates = src.filter((s) => s.publishedAt).length;
      out.push({ engine: name, query: q, ms, ok: true, n: src.length, noTitle, noSnippet, dates,
        sample: src.slice(0, 3).map((s) => ({ u: (s.url || "").slice(0, 90), t: (s.title || "").slice(0, 50), p: s.publishedAt || "" })) });
      console.log(`[ok] ${name} "${q}" -> ${src.length} 条, ${ms}ms`);
    } catch (e) {
      const ms = Date.now() - t0;
      out.push({ engine: name, query: q, ms, ok: false, error: String(e?.message || e).slice(0, 300) });
      console.log(`[FAIL] ${name} "${q}" -> ${ms}ms ${String(e?.message || e).slice(0, 200)}`);
    }
  }
}
const fs = await import("node:fs");
fs.writeFileSync(new URL("./live-free-engines-result.json", import.meta.url), JSON.stringify(out, null, 2));
console.log("\n== summary ==");
for (const r of out) console.log(`${r.ok ? "OK  " : "FAIL"} ${r.engine.padEnd(14)} ${String(r.ms).padStart(6)}ms ${r.ok ? r.n + " 条" : r.error}`);
