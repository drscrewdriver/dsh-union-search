// 0.24.7 效果图生成：从 src/client/css.ts 抽真实 CSS，渲染优先级列表拖动前后三态。
// 用法：node .tmp/render-priority-drag.mjs  → 产出 .tmp/priority-drag.html（再由浏览器截图）
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "..");
const src = fs.readFileSync(path.join(repo, "src", "client", "css.ts"), "utf8");

// 抽出 const css = [ ... ]; 里的字符串数组（逐字复用真实样式，不手抄）
const start = src.indexOf("const css = [");
const end = src.indexOf('].join("")', start);
if (start < 0 || end < 0) throw new Error("css 数组抽取失败");
const arrSource = src.slice(src.indexOf("[", start), end + 1);
const cssList = eval(arrSource);
const cssText = cssList.join("\n");

const ROWS = [
  ["1", "Bing (FREE)", ""],
  ["2", "Exa (FREE)", ""],
  ["3", "SearXNG · 多实例 (FREE)", ""],
  ["4", "Keenable (FREE)", ""],
  ["5", "Perplexity (API KEY)", " · 已禁用"],
  ["6", "DeepSeek official (FREE)", " · 已禁用"],
];

const row = ([idx, name, tail], cls = "") =>
  `<div class="dshfs-priorityRow${tail ? " dshfs-priorityRowDisabled" : ""}${cls ? " " + cls : ""}" draggable="true">
     <span class="dshfs-priorityIndex">${idx}</span>
     <span class="dshfs-priorityName">${name}${tail}</span>
     <span class="dshfs-priorityActions">
       <button type="button" class="dshfs-btn dshfs-priorityBtn">↑</button>
       <button type="button" class="dshfs-btn dshfs-priorityBtn">↓</button>
     </span>
   </div>`;

// 拖动中态：第 1 行被拖起（.dshfs-priDrag），落点线在第 4 行上沿（.dshfs-priDropBefore）
const dragging = [
  row(ROWS[0], "dshfs-priDrag"),
  row(ROWS[1]),
  row(ROWS[2]),
  row(ROWS[3], "dshfs-priDropBefore"),
  row(ROWS[4]),
  row(ROWS[5]),
].join("\n");

// 跨区拒绝态：启用行悬停在禁用行上 → 无落点线 + 提示条切成拒绝原因
const blocked = [
  row(ROWS[0], "dshfs-priDrag"),
  row(ROWS[1]),
  row(ROWS[2]),
  row(ROWS[3]),
  row(ROWS[4]),
  row(ROWS[5]),
].join("\n");

const before = ROWS.map((r) => row(r)).join("\n");

const panel = (title, sub, body, hint) => `
  <section class="panel">
    <h2>${title}</h2>
    <p class="sub">${sub}</p>
    <div class="dshfs-label">回退优先级</div>
    <div class="dshfs-priorityList">${body}</div>
    <p class="dshfs-hint">${hint}</p>
  </section>`;

const html = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<title>dsh-union-search 0.24.7 · 优先级拖动</title>
<style>
@font-face{font-family:"ShotSC";src:url("./NotoSansSC-VF.ttf") format("truetype"),local("Noto Sans SC"),local("Microsoft YaHei");font-weight:100 900;font-display:block}
*{box-sizing:border-box}
body{margin:0;padding:28px;background:#f5f5f7;font-family:"ShotSC",-apple-system,"SF Pro Text","PingFang SC","Microsoft YaHei","Noto Sans SC","Segoe UI",system-ui,sans-serif;color:#1d1d1f}
h1{font-size:19px;margin:0 0 4px}
.lead{color:#6e6e73;font-size:13px;margin:0 0 20px}
.grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;align-items:start}
.panel{background:#fff;border-radius:14px;padding:16px;box-shadow:0 1px 2px rgba(0,0,0,.04),0 10px 30px rgba(0,0,0,.06)}
.panel h2{font-size:14px;margin:0 0 2px}
.panel .sub{color:#6e6e73;font-size:12px;margin:0 0 12px;line-height:1.4}
.dshfs-label{margin-bottom:8px}
.dshfs-hint{margin-top:8px}
${cssText}
</style></head>
<body>
<h1>dsh-union-search 0.24.7 · 回退优先级：拖动排序</h1>
<p class="lead">CSS 逐字取自 src/client/css.ts（真实样式，非手绘 mock）。拖起行为半透明，落点线为强调色 2px 内阴影；禁用行固定沉底且不接收落点。</p>
<div class="grid">
${panel("① 拖动前", "启用组 4 行在上、禁用组 2 行沉底，↑↓ 按钮原样保留", before, "拖动任意一行可调整顺序（聚焦某行后 Alt+↑/↓ 亦可）")}
${panel("② 拖动中：同组落点", "第 1 行拖起（半透明），落点线画在第 4 行上沿", dragging, "拖动任意一行可调整顺序（聚焦某行后 Alt+↑/↓ 亦可）")}
${panel("③ 跨组拒绝", "启用行悬停到禁用行上：无落点线，提示条切成拒绝原因", blocked, "不能跨「启用 / 禁用」拖动：未启用的引擎固定沉底")}
</div>
</body></html>`;

const out = path.join(here, "priority-drag.html");
fs.writeFileSync(out, html, "utf8");
console.log(out, fs.statSync(out).size + "B", "cssRules=" + cssList.length);
