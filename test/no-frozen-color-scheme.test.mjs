// 0.41.4（native-select 深色跟进）：设置面不许把原生控件的配色方案钉死。
//
// 缺陷形态：卡片在挂载时读一次 body 的 --dsw-alias-bg-base 亮度，得出 dark/light，
// 然后把这个值写进每个 <select>/<textarea> 的 style.colorScheme。用户随后在设置里切深浅，
// 内联样式仍是首帧那个值 —— 原生下拉弹层、滚动条不跟随主题（docs/native-control-color-scheme.md §3）。
//
// 本用例守两层：
//   ① 源码层：src/client 里不许再出现 colorScheme 写入，也不许再有那个探测块；
//   ② 产物层：lib/client.js（真正被宿主加载的 bundle）里同样不许出现。
// 只断言源码会漏掉「源码删了但忘了 build」的中间态，所以产物层是必须的那一半。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "..");
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");

// 注释里提到这个词是允许的（解释「为什么删」），所以判据落在「写入」形态上：
// 属性赋值 / 对象键 / 模板串里的 colorScheme 都不许有。
const WRITE_PATTERNS = [
  /\bcolorScheme\s*:/, // style 对象键
  /\bcolorScheme\s*=/, // 直接赋值
  /\.colorScheme\b/, // 属性写入/读取
  /\bselectColorScheme\b/, // 被删掉的那个常量
];

function offenders(text) {
  return WRITE_PATTERNS.flatMap((re) => {
    const hits = [];
    const lines = text.split(/\r?\n/);
    lines.forEach((line, i) => {
      if (re.test(line)) hits.push(`:${i + 1} ${line.trim().slice(0, 100)}`);
    });
    return hits;
  });
}

test("源码层：src/client 内没有任何 colorScheme 写入形态", () => {
  const dir = path.join(root, "src", "client");
  const files = fs.readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isFile() && /\.(ts|tsx)$/.test(e.name))
    .map((e) => path.join("src", "client", e.name));
  assert.ok(files.length > 0, "src/client 下没扫到任何 ts/tsx 文件（判据失效）");
  const found = [];
  for (const rel of files) {
    for (const hit of offenders(read(rel))) found.push(`${rel}${hit}`);
  }
  assert.deepEqual(found, [], `src/client 里仍有钉死配色方案的写入：\n${found.join("\n")}`);
});

test("源码层：探测块（读 --dsw-alias-bg-base 亮度）已删除", () => {
  const src = read("src/client/ui.ts");
  assert.equal(/--dsw-alias-bg-base/.test(src), false,
    "src/client/ui.ts 里仍读 --dsw-alias-bg-base 判深浅 —— 探测块没删干净");
  assert.equal(/isDarkScheme/.test(src), false, "src/client/ui.ts 里仍有 isDarkScheme");
});

test("产物层：lib/client.js 内没有任何 colorScheme 写入形态（build 后的真身）", () => {
  const bundle = read("lib/client.js");
  const found = offenders(bundle);
  assert.deepEqual(found, [], `lib/client.js 里仍有钉死配色方案的写入（是否忘了 build？）：\n${found.join("\n")}`);
});

test("产物层：lib/client.js 里探测块同样不存在", () => {
  const bundle = read("lib/client.js");
  assert.equal(/--dsw-alias-bg-base/.test(bundle), false, "lib/client.js 仍在读 --dsw-alias-bg-base（build 未生效）");
});
