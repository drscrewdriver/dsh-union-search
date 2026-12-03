// 0.40.0 · Phase 3b：wiki/dev 槽 HTTP 档离线测试（不联网，读 lib 产物）
import { test } from "node:test";
import assert from "node:assert/strict";
const host = await import("../lib/index.js");
const {
  ALL_ENGINES, ENGINE_TAGS, slotOf, filterEnginesBySlot,
  cleanCsdnUrl, extractCsdn, searchSo51Cto,
} = host;

test("注册面：wikipedia/stackoverflow/csdn/so_51cto ∈ ALL_ENGINES 且槽正确", () => {
  for (const id of ["wikipedia", "stackoverflow", "csdn", "so_51cto"]) {
    assert.ok(ALL_ENGINES.includes(id), `${id} 应注册进 ALL_ENGINES`);
    assert.ok(ENGINE_TAGS[id], `${id} 应有 ENGINE_TAGS 条目`);
  }
  assert.equal(slotOf("wikipedia"), "wiki");
  assert.equal(slotOf("csdn"), "dev");
  assert.equal(slotOf("stackoverflow"), "dev");
  assert.equal(slotOf("so_51cto"), "dev");
  // R4：wiki 与 baike 不混
  assert.notEqual(slotOf("wikipedia"), slotOf("so360-baike"));
});

test("filterEnginesBySlot：dev 槽命中三档、wiki 槽只 wikipedia", () => {
  const list = ALL_ENGINES.map((id) => ({ id }));
  assert.deepEqual(filterEnginesBySlot(list, ["dev"]).map((e) => e.id).sort(), ["csdn", "so_51cto", "stackoverflow"]);
  assert.deepEqual(filterEnginesBySlot(list, ["wiki"]).map((e) => e.id), ["wikipedia"]);
});

test("cleanCsdnUrl：剥 ops_request_misc / utm_* / request_id / spm，保留业务参数", () => {
  const dirty = "https://blog.csdn.net/abc/article/details/123?ops_request_misc=%7Bx%7D&utm_medium=distribute.pc_search_result&request_id=9&spm=1018&page=2";
  const clean = cleanCsdnUrl(dirty);
  assert.ok(!/ops_request_misc|utm_|request_id|spm=/.test(clean), `仍残留追踪参数: ${clean}`);
  assert.ok(clean.includes("article/details/123"), "路径应保留");
  assert.ok(clean.includes("page=2"), "业务参数应保留");
});

test("extractCsdn：result_vos → 剥参真链 + 标题/摘要/日期，去重、无 url 跳过", () => {
  const data = {
    result_vos: [
      { url: "https://blog.csdn.net/a/article/details/1?utm_source=x", title: "<em>标题</em>一", digest: "摘<em>要</em>一号", create_time_str: "2026-11-02", nickname: "作者A" },
      { url: "https://blog.csdn.net/a/article/details/1?request_id=2", title: "重复但同链", digest: "", create_time_str: "2026-11-02" },
      { url: "https://blog.csdn.net/b/article/details/2", title: "标题二", digest: "摘要二", created_at: "2026-10-01T00:00:00Z" },
      { title: "无链接被跳过" },
    ],
  };
  const out = extractCsdn(data);
  assert.equal(out.length, 2, "同 url 去重 + 无 url 跳过");
  assert.equal(out[0].url, "https://blog.csdn.net/a/article/details/1");
  assert.equal(out[0].title, "标题一", "应去高亮标签");
  assert.equal(out[0].snippet, "摘要一号");
  assert.equal(out[0].publisher, "作者A");
  assert.equal(out[0].publishedAt, "2026-11-02");
  assert.equal(out[1].publishedAt, "2026-10-01");
});

test("extractCsdn：空/畸形 result_vos → 空数组", () => {
  assert.deepEqual(extractCsdn({}), []);
  assert.deepEqual(extractCsdn(null), []);
  assert.deepEqual(extractCsdn({ result_vos: "notarray" }), []);
});

test("searchSo51Cto：blocked —— 抛错且文案点明反爬壳，不发请求", async () => {
  await assert.rejects(() => searchSo51Cto("q", 5, {}), /blocked/i);
  await assert.rejects(() => searchSo51Cto("q", 5, {}), /EO_Bot_Ssid|anti-bot/i);
});
