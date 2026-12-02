// 0.24.5：star 行必须在抽屉外、挂到 .dshfs-body 末尾（卡最底）；抽屉节奏收紧。
// 纯源码/产物级门禁：不依赖浏览器，坏了立刻红。
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const ui = readFileSync(join(root, "src", "client", "ui.ts"), "utf8");
const css = readFileSync(join(root, "src", "client", "css.ts"), "utf8");

test("star 锚点不在「版本与更新」抽屉里", () => {
  const updateIdx = ui.indexOf('id: "update", title: t.sec_update');
  assert.ok(updateIdx > 0, "找不到 update 抽屉");
  const slotIdx = ui.indexOf('key: "star-slot"');
  assert.ok(slotIdx > 0, "找不到 star 锚点");
  assert.ok(slotIdx < updateIdx, "star 锚点必须排在 update 抽屉之前（抽屉外）");
  assert.equal(ui.indexOf('key: "star-row"'), -1, "旧的抽屉内 star-row 挂载点必须已移除");
});

test("star 节点挂到 .dshfs-body 末尾而不是锚点内", () => {
  assert.ok(ui.includes('const body = n.closest(".dshfs-body");'), "必须走 closest(.dshfs-body)");
  assert.ok(ui.includes("body.appendChild(foot);"), "必须 append 到 body 末尾");
  assert.ok(ui.includes('foot.className = "dshfs-starFoot";'), "必须有 dshfs-starFoot 容器类");
});

test("抽屉节奏收紧 + 左缩进 14px", () => {
  assert.ok(css.includes(".dshfs-sec{border:1px solid rgba(0,0,0,.09);border-radius:10px;margin:0;overflow:hidden}"), "抽屉自身 margin 必须归零");
  assert.ok(css.includes(".dshfs-sec+.dshfs-sec{margin-top:-6px}"), "相邻抽屉要收紧");
  assert.ok(css.includes("padding:9px 14px"), "抽屉标题左缩进 14px");
  assert.ok(css.includes(".dshfs-secBody{padding:4px 14px 10px}"), "抽屉内容左缩进 14px");
  assert.ok(css.includes(".dshfs-starFoot{margin-top:-6px;padding-left:14px}"), "star 槽左缩进 14px");
});
