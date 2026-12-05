// 0.41.0 翻页 note：请求 N 条实得 M 条时的「如实回报」文案。
//
// 为什么必须离线钉死：这段 note 是模型判断「还要不要继续翻页」的**唯一依据**。
// 旧文案对所有引擎都说 `pass a higher page to fetch more` —— 对 bing 是假指引
// （count/first/FPIG/RSS 四通道实测全部无效，见 src/engines/free/bing.ts 顶部记录），
// 模型照做只会反复要 page=3/4 并拿到同一批 URL，表现为「翻页没生效」。
// 本测试锁四件事：
//   ① 只有**真翻到了**才允许出现 `from page N`（否则等于替引擎撒谎）；
//   ② 无视 page 的引擎必须明说「page=N 被忽略 / 不支持翻页」；
//   ③ 支持翻页的引擎才给「换更高 page」的建议；
//   ④ 其余引擎（付费 API、垂直档等）不瞎给翻页建议，也不谎称翻到了页。
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const mod = await import("file://" + path.join(here, "..", "lib", "index.js").replace(/\\/g, "/"));
const { buildPaginationNote, BROWSER_TIER_ENGINES } = mod;

test("0.41.0 翻页 note：bing 在 page>1 时明说 page 被忽略，不给「换更高 page」的假建议", () => {
  const note = buildPaginationNote("bing", 20, 10, 2);
  assert.ok(note, "条数不足时应产出 note");
  assert.match(note, /requested 20 results/, `未报请求条数：${note}`);
  assert.match(note, /returned 10/, `未报实得条数：${note}`);
  // 关键：不能说 "from page 2" —— bing 无视 page，它给的仍是第 1 页，写 from page 2 等于替引擎撒谎。
  assert.ok(!/from page/.test(note), `bing 未真翻页，不该出现 from page：${note}`);
  assert.match(note, /page=2 was ignored/, `未说明 page=2 被忽略：${note}`);
  assert.match(note, /does not support pagination/, `未说明不支持翻页：${note}`);
  // 关键否定断言：绝不能建议继续翻页
  assert.ok(!/pass a higher page|pass page=2/.test(note), `bing 不该被建议翻页：${note}`);
});

test("0.41.0 翻页 note：bing 即使条数拿满，page>1 也要说明「请求被忽略」", () => {
  // 这是「看起来翻页了但内容重复」的根因场景：条数够，所以旧逻辑完全沉默。
  const note = buildPaginationNote("bing", 10, 10, 3);
  assert.ok(note, "bing 收到 page=3 必须回报被忽略");
  assert.match(note, /page=3 was ignored/, `未回显被忽略的页码：${note}`);
  assert.match(note, /does not support pagination/, `未说明不支持翻页：${note}`);
  assert.ok(!/from page/.test(note), `bing 未真翻页，不该出现 from page：${note}`);
});

test("0.41.0 翻页 note：bing 在 page 缺省时不提翻页（避免噪音）", () => {
  const note = buildPaginationNote("bing", 20, 10, undefined);
  assert.ok(note, "条数不足仍应回报实际条数");
  assert.match(note, /returned 10/, `未报实得条数：${note}`);
  // 注意 `(single page)` 是「单页上限」的意思，不是页码指引 —— 断言只针对页码/忽略/建议三类字样。
  assert.ok(!/from page|was ignored|page=|pass (a higher )?page/.test(note), `未请求翻页时不该出现页码指引：${note}`);
});

test("0.41.0 翻页 note：so360 支持翻页，应给出换页建议", () => {
  const firstPage = buildPaginationNote("so360", 20, 10, undefined);
  assert.ok(firstPage, "条数不足应产出 note");
  assert.match(firstPage, /pass page=2 to fetch more/, `so360 第 1 页应提示 page=2：${firstPage}`);

  const secondPage = buildPaginationNote("so360", 20, 10, 2);
  assert.ok(secondPage, "第 2 页条数不足也应产出 note");
  assert.match(secondPage, /from page 2/, `未标注页码：${secondPage}`);
  assert.match(secondPage, /pass a higher page to fetch more/, `so360 第 2 页应提示继续换页：${secondPage}`);
  assert.ok(!/was ignored/.test(secondPage), `so360 真翻了页，不该说被忽略：${secondPage}`);
});

test("0.41.0 翻页 note：九家浏览器档一律视为支持翻页", () => {
  assert.ok(BROWSER_TIER_ENGINES.length >= 9, `浏览器档数量异常：${BROWSER_TIER_ENGINES.length}`);
  for (const engine of BROWSER_TIER_ENGINES) {
    const note = buildPaginationNote(engine, 20, 10, 2);
    assert.ok(note, `${engine} 条数不足应产出 note`);
    assert.match(note, /from page 2/, `${engine} 未标注页码：${note}`);
    assert.match(note, /pass a higher page to fetch more/, `${engine} 属支持翻页档，应给换页建议：${note}`);
    assert.ok(!/was ignored/.test(note), `${engine} 被误判为忽略 page：${note}`);
  }
});

test("0.41.0 翻页 note：未接 page 的引擎只说实际条数，既不瞎建议也不谎称翻页", () => {
  // 付费 API / 垂直档根本没接 page 参数：建议翻页等于把模型引向死路，
  // 而写 `from page 2` 则等于谎报（它们只跑了第 1 页）。
  for (const engine of ["baidu", "exa", "tavily", "google", "searxng"]) {
    const note = buildPaginationNote(engine, 20, 10, 2);
    assert.ok(note, `${engine} 条数不足应产出 note`);
    assert.ok(!/pass a higher page|pass page=2/.test(note), `${engine} 没接 page，不该被建议翻页：${note}`);
    assert.ok(!/from page/.test(note), `${engine} 没真翻页，不该出现 from page：${note}`);
    assert.match(note, /page=2 was ignored/, `${engine} 应说明 page 被忽略：${note}`);
  }
});

test("0.41.0 翻页 note：条数拿满且无话可说时保持沉默", () => {
  assert.equal(buildPaginationNote("so360", 10, 10, 2), null, "拿满且支持翻页时不该有 note");
  assert.equal(buildPaginationNote("bing", 10, 10, undefined), null, "拿满且未请求翻页时不该有 note");
  assert.equal(buildPaginationNote("baidu", 5, 8, undefined), null, "超过请求数时不该有 note");
  assert.equal(buildPaginationNote("bing", 5, 8, undefined), null, "bing 拿满且未请求翻页时不该有 note");
});

test("0.41.0 翻页 note：非法页码（0 / 负数 / NaN / 小数）按「未翻页」处理", () => {
  for (const bad of [0, -3, Number.NaN, "abc"]) {
    const note = buildPaginationNote("bing", 20, 10, bad);
    assert.ok(note, `非法页码 ${String(bad)} 仍应回报条数`);
    assert.ok(!/from page|was ignored/.test(note), `非法页码 ${String(bad)} 不该提页码：${note}`);
  }
  // 小数向下取整，且仍被识别为「翻了页」
  const frac = buildPaginationNote("bing", 20, 10, 2.9);
  assert.match(frac, /page=2 was ignored/, `小数页码应取整为 2：${frac}`);
});

test("0.41.0 翻页 note：一句话里不得同时出现「真翻页」与「被忽略」两种矛盾断言", () => {
  // 自证防回归：任何引擎都不该既说 from page N 又说 page=N was ignored。
  for (const engine of ["bing", "so360", "baidu", "baidu_browser", "exa", "ddg", "sogou"]) {
    const note = buildPaginationNote(engine, 20, 10, 2);
    assert.ok(note, `${engine} 应产出 note`);
    const claimsPaged = /from page 2/.test(note);
    const claimsIgnored = /page=2 was ignored/.test(note);
    assert.ok(!(claimsPaged && claimsIgnored), `${engine} 的 note 自相矛盾：${note}`);
    assert.ok(claimsPaged || claimsIgnored, `${engine} 请求了 page=2 却既没说翻到了也没说被忽略：${note}`);
  }
});
