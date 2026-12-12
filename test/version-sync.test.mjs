// 版本同源门禁（0.24.2 · G1）。为什么加：卡头显示的 PLUGIN_VERSION（src/client/ui.ts）
// 与 star 页脚的 STAR_VERSION 曾是**各自手写的第三/第四处**，0.24.1 时卡头还停在
// 0.24.0-rc.4 —— 用户看到的版本和 npm 上的版本不是一回事，排查时先被骗一次。
// 这里把「版本三处 + 卡头 + star 页脚」钉成一处真相：全部等于 package.json。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.join(here, "..");
const read = (rel) => fs.readFileSync(path.join(repoRoot, rel), "utf8");

const packageVersion = JSON.parse(read("package.json")).version;

function constantIn(rel, name) {
  const source = read(rel);
  const match = source.match(new RegExp(`(?:export )?const ${name} = "([^"]+)"`));
  assert.ok(match, `${rel} 里找不到 ${name} 的字符串定义`);
  return match[1];
}

test("package.json 版本是 npm 台阶形态（x.y.z / x.y.z-rc.n / x.y.z-compat.n）", () => {
  // -compat.N 是 DSH 跨线适配的特别版号（随 0.3 适配引入），与 -rc.N 同属预发布台阶。
  assert.match(packageVersion, /^\d+\.\d+\.\d+(-rc\.\d+|-compat\.\d+)?$/);
});

test("host 侧 PLUGIN_VERSION == package.json", () => {
  assert.equal(constantIn("src/provider-update.ts", "PLUGIN_VERSION"), packageVersion);
});

test("客户端卡头 PLUGIN_VERSION == package.json（0.24.1 曾漂到 0.24.0-rc.4）", () => {
  assert.equal(constantIn("src/client/ui.ts", "PLUGIN_VERSION"), packageVersion);
});

test("star 页脚 STAR_VERSION == package.json", () => {
  assert.equal(constantIn("src/client/star-row-copy.ts", "STAR_VERSION"), packageVersion);
});
