// bot-wall 判定单测：真机实测形态固化为回归用例。
//
// 数据来源（findings §3，本机 2026-06-21 实测）：obscura CDP 路径跑百度 SERP 3 次，
// run3 落到百度安全验证中间页。形态固定为：落点域名 bioc-static.cdn.bcebos.com、
// 正文 10 KB 无常规关键词、<title>百度安全验证</title>。
// 两个判据必须都成立：只认 URL 会在「中间页挂到别的域名」时漏判，只认正文会在
// 正文是渲染脚本时漏判（run3 的 captcha 自检就漏了，因为正文里没有关键词）。
import { test } from "node:test";
import assert from "node:assert/strict";
import { detectDomesticBotWall } from "../lib/index.js";

const RUN3_URL = "https://bioc-static.cdn.bcebos.com/pages/ds_svcp.html?backurl=https%3A%2F%2Fwww.baidu.com%2Fs%3Fwd%3Ddsh";
const RUN3_HTML = "<!doctype html><html><head><title>百度安全验证</title></head><body><div id=app></div><script src=m.js></script></body></html>";

test("识别 ds_svcp / bioc-static 中间页（真机 run3 落点）", () => {
  assert.equal(detectDomesticBotWall(RUN3_URL, RUN3_HTML), "baidu");
  // 正文没有常规关键词时也必须命中：run3 的正文只有渲染脚本。
  assert.equal(detectDomesticBotWall(RUN3_URL, "<html><body></body></html>"), "baidu");
});

test("识别 seccaptcha 域名", () => {
  assert.equal(detectDomesticBotWall("https://seccaptcha-gs.baidu.com/captcha/verify", ""), "baidu");
});

test("只看标题也能认出中间页（落点域名不是 bcebos 时）", () => {
  assert.equal(detectDomesticBotWall("https://example.com/verify", RUN3_HTML), "generic");
  assert.equal(detectDomesticBotWall("https://www.baidu.com/s?wd=x", RUN3_HTML), "baidu");
});

test("正常百度结果页不算墙（防误杀）", () => {
  const ok = "<!doctype html><html><head><title>dsh plugin_百度搜索</title></head><body><div class=\"c-container\"></div></body></html>";
  assert.equal(detectDomesticBotWall("https://www.baidu.com/s?wd=dsh+plugin", ok), null);
});

test("360 / 其它引擎的正常页不被标题判据误伤", () => {
  const ok360 = "<!doctype html><html><head><title>dsh plugin_360搜索</title></head><body></body></html>";
  assert.equal(detectDomesticBotWall("https://www.so.com/s?q=dsh", ok360), null);
});
