// 0.40.0 垂直档：搜狗视频（union-search-verticals task_3.3/3.4）
// 离线：base32 解码用可逆编码自造 token，验证 decode/resolve 对称；extract 用合成卡片。
// 真链结构依据 2026-12-03 本机探针（findings 三轮补采：/vc/np link 为小写 base32，\t 分隔四段）。
import { test } from "node:test";
import assert from "node:assert/strict";

const host = await import("../lib/index.js");
const { ALL_ENGINES, ENGINE_TAGS, extractSogouVideo, decodeSogouBase32, resolveSogouVideoLink, slotOf } = host;

const A32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
// RFC4648 base32 编码（再把 A-Z 转小写，模拟搜狗前端的小写字母表）。
function b32EncodeLower(str) {
  const bytes = Array.from(new TextEncoder().encode(str));
  let bits = 0;
  let value = 0;
  let out = "";
  for (const b of bytes) {
    value = (value << 8) | b;
    bits += 8;
    while (bits >= 5) {
      out += A32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += A32[(value << (5 - bits)) & 31];
  return out.toLowerCase();
}

test("注册面：sogou-video 进入 ALL_ENGINES / ENGINE_TAGS，slot=video", () => {
  assert.ok(ALL_ENGINES.includes("sogou-video"));
  assert.equal(ENGINE_TAGS["sogou-video"]?.slot, "video");
  assert.equal(slotOf("sogou-video"), "video");
});

test("decodeSogouBase32：与小写 base32 编码互逆（含 \\t 分隔四段）", () => {
  const payload = "d41d8cd98f00b204e9800998ecf8427e\t8000085151\tnormal_play\thttps://www.bilibili.com/video/BV1wXPaeaE1m/";
  const token = b32EncodeLower(payload);
  assert.equal(decodeSogouBase32(token), payload);
});

test("resolveSogouVideoLink：取 \\t 分段里唯一的 http 真链", () => {
  const payload = "md5hash\t12345\tnormal_play\thttps://www.bilibili.com/video/BV1test/?fromvsogou=1";
  assert.equal(resolveSogouVideoLink(b32EncodeLower(payload)), "https://www.bilibili.com/video/BV1test/?fromvsogou=1");
  // 无 http 段 → null
  assert.equal(resolveSogouVideoLink(b32EncodeLower("a\tb\tc\td")), null);
});

test("extractSogouVideo：多卡去重、解真链、抽标题/作者/日期", () => {
  const mk = (url, title, author, date) => {
    const token = b32EncodeLower(`md5\t1\tnormal_play\t${url}`);
    return `<li class="cur short-video-item"><a href="/vc/np?type=play&link=${token}&fr=seo.bilibili.com">x</a><div class="sort_lst_tit2">${title}</div><span class="short-video-author-name">${author}</span><span class="short-video-date">${date}</span></li>`;
  };
  const html =
    mk("https://www.bilibili.com/video/BV1a/", "视频标题A", "UP主A", "2025-02-25") +
    mk("https://www.bilibili.com/video/BV1b/", "视频标题B", "UP主B", "2026-01-15") +
    // 同真链重复卡 → 去重
    mk("https://www.bilibili.com/video/BV1a/", "重复", "dup", "2025-02-25");
  const out = extractSogouVideo(html);
  assert.equal(out.length, 2);
  assert.equal(out[0].url, "https://www.bilibili.com/video/BV1a/");
  assert.equal(out[0].title, "视频标题A");
  assert.equal(out[0].publisher, "UP主A");
  assert.equal(out[0].publishedAt, "2025-02-25");
  assert.equal(out[1].url, "https://www.bilibili.com/video/BV1b/");
});

test("extractSogouVideo：无卡 / 无可解链接 → 空数组", () => {
  assert.deepEqual(extractSogouVideo("<html><body>nothing</body></html>"), []);
  assert.deepEqual(extractSogouVideo(""), []);
});

test("2026-12-21 回归：href 里 & 被序列化成 &amp; 时仍能取到卡片（真机 20 卡现状）", () => {
  const token = b32EncodeLower("md5\t2\tnormal_play\thttps://www.bilibili.com/video/BV1esc/");
  // 真机 v.sogou.com/v 的原始 HTML：/vc/np?type=play&amp;link=<token>&amp;query=…
  // 旧提取正则只认 `?link=` / `&link=` → 整页 20 张卡被判 0 行。
  const html = `<li class="cur short-video-item"><a href="/vc/np?type=play&amp;link=${token}&amp;query=x">x</a><div class="sort_lst_tit2">实体化链接卡</div><span class="short-video-author-name">UP主C</span><span class="short-video-date">2026-12-20</span></li>`;
  const out = extractSogouVideo(html);
  assert.equal(out.length, 1);
  assert.equal(out[0].url, "https://www.bilibili.com/video/BV1esc/");
  assert.equal(out[0].title, "实体化链接卡");
});
