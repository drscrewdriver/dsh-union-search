// 段 2 · rc.1：httpsViaProxy CONNECT 隧道单测（离线，本地假代理 + 本地 http 目标，无需外网/证书）。
import { test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import net from "node:net";
import zlib from "node:zlib";
import { httpsViaProxy, parseProxy, resolveEgress, NEVER_PROXY_ENGINES, DEFAULT_EGRESS, proxyEgressVerdict, ALL_ENGINES, REQUIRES_BROWSER_ENGINES, requiresBrowser, PLATFORM_DEFAULT_EGRESS, resolvePlatformEgress } from "../lib/index.js";

// 0.24.8：parseProxy/resolveEgress 的返回值多了协议与候选列表（socks5 支持必需），
// 这两条 rc.2 老用例只关心 host/port，因此在这里投影回去，断言语义保持不变。
const pick = (p) => (p ? { host: p.host, port: p.port } : p);

// 本地目标：/ok 长文、/gzip gz 压缩、/missing 404、/redirect 302→/ok
function startTarget() {
  const long = "<html><body>" + "深度求索 DeepSeek 内容。".repeat(60) + "</body></html>";
  const gz = zlib.gzipSync(Buffer.from(long, "utf8"));
  const srv = http.createServer((req, res) => {
    const u = req.url || "/";
    if (u.startsWith("/gzip")) {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8", "content-encoding": "gzip" });
      res.end(gz);
    } else if (u.startsWith("/missing")) {
      res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
      res.end("not found page body");
    } else if (u.startsWith("/redirect")) {
      res.writeHead(302, { location: "/ok" });
      res.end();
    } else {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      res.end(long);
    }
  });
  return new Promise((resolve) => srv.listen(0, "127.0.0.1", () => resolve({
    port: srv.address().port,
    close: () => { srv.closeAllConnections?.(); srv.close(); },
  })));
}

// 假代理：https 目标走 CONNECT 隧道，http 目标走转发式（绝对形式 GET）；deny=true 时两条路径都回 502。
function startProxy({ deny = false } = {}) {
  const proxy = http.createServer();
  const live = new Set();
  proxy.on("request", (req, res) => {
    // 转发式代理：req.url 为绝对 URL
    if (deny) { res.writeHead(502); res.end("bad gateway"); return; }
    if (!/^https?:\/\//i.test(req.url || "")) { res.writeHead(400); res.end("not absolute"); return; }
    const { host: _drop, ...restHeaders } = req.headers;
    const up = http.request(req.url, { method: req.method, headers: restHeaders }, (ur) => {
      res.writeHead(ur.statusCode || 502, ur.headers);
      ur.pipe(res);
    });
    up.on("error", () => { res.writeHead(502); res.end("proxy upstream error"); });
    req.pipe(up);
  });
  proxy.on("connect", (req, clientSocket, head) => {
    live.add(clientSocket);
    clientSocket.on("close", () => live.delete(clientSocket));
    if (deny) { clientSocket.write("HTTP/1.1 502 Bad Gateway\r\n\r\n"); clientSocket.destroy(); return; }
    const authority = req.url || req.headers.host || "";
    const idx = authority.lastIndexOf(":");
    const host = authority.slice(0, idx);
    const port = Number(authority.slice(idx + 1));
    const up = net.connect(port, host, () => {
      clientSocket.write("HTTP/1.1 200 Connection Established\r\nProxy-agent: fake\r\n\r\n");
      if (head && head.length) up.write(head);
      up.pipe(clientSocket);
      clientSocket.pipe(up);
    });
    live.add(up);
    up.on("close", () => live.delete(up));
    up.on("error", () => clientSocket.destroy());
    clientSocket.on("error", () => up.destroy());
  });
  return new Promise((resolve) => proxy.listen(0, "127.0.0.1", () => resolve({
    port: proxy.address().port,
    close: () => { for (const s of live) { try { s.destroy(); } catch { /* noop */ } } live.clear(); proxy.closeAllConnections?.(); proxy.close(); },
  })));
}

test("rc.1 httpsViaProxy: 隧道建立 + 取到目标正文", async () => {
  const t = await startTarget();
  const p = await startProxy();
  try {
    const r = await httpsViaProxy(`http://127.0.0.1:${t.port}/ok`, { host: "127.0.0.1", port: p.port });
    assert.equal(r.status, 200);
    assert.ok(r.ok);
    assert.ok(r.text.includes("DeepSeek"), "正文应含目标内容");
    assert.ok(r.text.length > 500, `期望 >500 字节，实际 ${r.text.length}`);
    assert.equal(r.finalUrl, `http://127.0.0.1:${t.port}/ok`);
  } finally { t.close(); p.close(); }
});

test("rc.1 httpsViaProxy: gzip 响应自动解压", async () => {
  const t = await startTarget();
  const p = await startProxy();
  try {
    const r = await httpsViaProxy(`http://127.0.0.1:${t.port}/gzip`, { host: "127.0.0.1", port: p.port });
    assert.equal(r.status, 200);
    assert.ok(r.text.includes("DeepSeek"), "gz 应被解压成原文");
  } finally { t.close(); p.close(); }
});

test("rc.1 httpsViaProxy: 4xx 透传（不抛错，ok=false）", async () => {
  const t = await startTarget();
  const p = await startProxy();
  try {
    const r = await httpsViaProxy(`http://127.0.0.1:${t.port}/missing`, { host: "127.0.0.1", port: p.port });
    assert.equal(r.status, 404);
    assert.equal(r.ok, false);
    assert.ok(r.text.includes("not found"), "4xx 响应体应透传");
  } finally { t.close(); p.close(); }
});

test("rc.1 httpsViaProxy: 跟随 302 到 /ok，finalUrl 落点正确", async () => {
  const t = await startTarget();
  const p = await startProxy();
  try {
    const r = await httpsViaProxy(`http://127.0.0.1:${t.port}/redirect`, { host: "127.0.0.1", port: p.port });
    assert.equal(r.status, 200);
    assert.ok(r.finalUrl.endsWith("/ok"), `finalUrl 应落在 /ok，实际 ${r.finalUrl}`);
    assert.ok(r.text.includes("DeepSeek"));
  } finally { t.close(); p.close(); }
});

test("rc.1 httpsViaProxy: 代理拒绝(502) → 转发式下回 502 非2xx（不谎报成功）", async () => {
  const t = await startTarget();
  const p = await startProxy({ deny: true });
  try {
    // http 目标经 undici ProxyAgent 走转发式，代理 502 作为响应状态回传（非抛错）；
    // 断言不会把 502 当成成功。
    const r = await httpsViaProxy(`http://127.0.0.1:${t.port}/ok`, { host: "127.0.0.1", port: p.port });
    assert.equal(r.ok, false, "502 不得判为 ok");
    assert.ok(r.status >= 500 || r.status === 0, `应回 5xx，实际 ${r.status}`);
  } finally { t.close(); p.close(); }
});

// ── rc.2：出口解析与逐引擎决策（纯函数，无需联网） ──
test("rc.2 parseProxy: host:port / 带协议前缀 / 带 user@ 都能解", () => {
  assert.deepEqual(pick(parseProxy("127.0.0.1:7890")), { host: "127.0.0.1", port: 7890 });
  assert.deepEqual(pick(parseProxy("http://127.0.0.1:7890")), { host: "127.0.0.1", port: 7890 });
  assert.deepEqual(pick(parseProxy("user:pass@proxy.lan:8080")), { host: "proxy.lan", port: 8080 });
  assert.deepEqual(pick(parseProxy("socks5://127.0.0.1:1080")), { host: "127.0.0.1", port: 1080 }, "0.24.8 起 socks5 也要能解");
});

test("rc.2 parseProxy: 空/非法/越界端口 → null", () => {
  assert.equal(parseProxy(""), null);
  assert.equal(parseProxy(undefined), null);
  assert.equal(parseProxy("garbage"), null);
  assert.equal(parseProxy("host:99999"), null);
});

test("rc.2 resolveEgress: 表标 proxy + httpsProxy 有效 → 隧道；否则直连", () => {
  const cfg = { httpsProxy: "127.0.0.1:7890", engineEgress: { ddg: "proxy", bing: "direct" } };
  const egressDdg = resolveEgress(cfg, "ddg");
  assert.deepEqual(pick(egressDdg.proxy), { host: "127.0.0.1", port: 7890 }, "首条仍是 proxy");
  assert.equal(egressDdg.proxies.length, 1, "0.24.8 起同时给出有序候选");
  assert.equal(resolveEgress(cfg, "bing"), undefined, "direct 不隧道");
  assert.equal(resolveEgress(cfg, "notable"), undefined, "不在表里不隧道");
  assert.equal(resolveEgress({ httpsProxy: "", engineEgress: { ddg: "proxy" } }, "ddg"), undefined, "未配代理不隧道");
});

test("rc.2 resolveEgress: 国内引擎即便被误标 proxy 也永不隧道（ECONNRESET 硬闸）", () => {
  assert.ok(NEVER_PROXY_ENGINES.includes("baidu") && NEVER_PROXY_ENGINES.includes("so360"));
  const cfg = { httpsProxy: "127.0.0.1:7890", engineEgress: { baidu: "proxy", so360: "proxy" } };
  assert.equal(resolveEgress(cfg, "baidu"), undefined, "百度不得走代理");
  assert.equal(resolveEgress(cfg, "so360"), undefined, "360 不得走代理");
});

// ── rc.3：proxyEgressVerdict 三态判定（纯函数，离线） ──
test("rc.3 proxyEgressVerdict: 直连与代理都可达 → both", () => {
  const v = proxyEgressVerdict([
    { url: "a", directOk: true, proxyOk: true },
    { url: "b", directOk: true, proxyOk: true },
  ]);
  assert.equal(v.state, "both");
  assert.deepEqual(v.direct, ["a", "b"]);
  assert.deepEqual(v.proxy, ["a", "b"]);
});

test("rc.3 proxyEgressVerdict: 仅直连 → direct-only；仅代理 → proxy-only", () => {
  assert.equal(proxyEgressVerdict([{ url: "a", directOk: true, proxyOk: false }]).state, "direct-only");
  assert.equal(proxyEgressVerdict([{ url: "a", directOk: false, proxyOk: true }]).state, "proxy-only");
});

test("rc.3 proxyEgressVerdict: 都不达 → none；空入参不炸", () => {
  assert.equal(proxyEgressVerdict([{ url: "a", directOk: false, proxyOk: false }]).state, "none");
  assert.equal(proxyEgressVerdict([]).state, "none");
  assert.equal(proxyEgressVerdict(undefined).state, "none");
});

// ── rc.4：DEFAULT_EGRESS 兜底（ddg/ddg-lite 默认 proxy） ──
test("rc.4 DEFAULT_EGRESS: 配了 httpsProxy 且未显式设 engineEgress 时，ddg 默认走隧道", () => {
  assert.equal(DEFAULT_EGRESS.ddg, "proxy");
  const cfg = { httpsProxy: "127.0.0.1:7890" };
  assert.deepEqual(pick(resolveEgress(cfg, "ddg").proxy), { host: "127.0.0.1", port: 7890 });
  assert.deepEqual(pick(resolveEgress(cfg, "ddg-lite").proxy), { host: "127.0.0.1", port: 7890 });
  assert.equal(resolveEgress(cfg, "bing"), undefined, "bing 默认 direct");
});

test("rc.4 DEFAULT_EGRESS: 用户显式 engineEgress 覆盖默认（ddg 可手动改回 direct）", () => {
  const cfg = { httpsProxy: "127.0.0.1:7890", engineEgress: { ddg: "direct" } };
  assert.equal(resolveEgress(cfg, "ddg"), undefined, "显式 direct 赢过默认 proxy");
});

// ── rc.5：海外不可用引擎前向声明为仅浏览器档（元数据不变量，离线） ──
test("rc.5 requiresBrowser: brave/ecosia/mojeek/yandex 与 baike/bimage 同列为仅浏览器档", () => {
  for (const e of ["baike", "bimage", "brave", "ecosia", "mojeek", "yandex"]) {
    assert.ok(REQUIRES_BROWSER_ENGINES.includes(e), `${e} 应在 REQUIRES_BROWSER_ENGINES`);
    assert.equal(requiresBrowser(e), true, `${e} requiresBrowser() 应为 true`);
  }
  for (const e of ["ddg", "ddg-lite", "bing", "baidu", "so360"]) {
    assert.equal(requiresBrowser(e), false, `${e} 不该标为仅浏览器档`);
  }
});

test("rc.5 不变量：requiresBrowser 引擎与 ALL_ENGINES / DEFAULT_EGRESS 无交集（不会被 HTTP 分发或误路由代理）", () => {
  for (const e of REQUIRES_BROWSER_ENGINES) {
    assert.ok(!ALL_ENGINES.includes(e), `${e} 不应同时在 ALL_ENGINES（否则会被 HTTP 分发）`);
    assert.ok(!(e in DEFAULT_EGRESS), `${e} 不应出现在 DEFAULT_EGRESS（不塞代理）`);
    assert.equal(resolveEgress({ httpsProxy: "127.0.0.1:7890" }, e), undefined, `${e} 不得被路由到代理`);
  }
});

// ── rc.6：平台族出口表与解析（纯函数，离线） ──
test("rc.6 PLATFORM_DEFAULT_EGRESS: wikipedia/v2ex/reddit→proxy；github/hn/npm/stackoverflow/bilibili 不入表（默认 direct）", () => {
  assert.deepEqual(PLATFORM_DEFAULT_EGRESS, { wikipedia: "proxy", v2ex: "proxy", reddit: "proxy" });
});

test("rc.6 resolvePlatformEgress: 配了 httpsProxy 时 wiki/v2ex/reddit 走代理，github/npm 直连", () => {
  const cfg = { httpsProxy: "127.0.0.1:7890" };
  assert.deepEqual(resolvePlatformEgress(cfg, "wikipedia"), { host: "127.0.0.1", port: 7890 });
  assert.deepEqual(resolvePlatformEgress(cfg, "v2ex"), { host: "127.0.0.1", port: 7890 });
  assert.deepEqual(resolvePlatformEgress(cfg, "reddit"), { host: "127.0.0.1", port: 7890 });
  assert.equal(resolvePlatformEgress(cfg, "github"), null, "github 直连不回退");
  assert.equal(resolvePlatformEgress(cfg, "npm"), null, "npm 直连不回退");
  assert.equal(resolvePlatformEgress(cfg, "bilibili"), null, "bilibili 国内 direct");
});

test("rc.6 resolvePlatformEgress: 未配 httpsProxy → 全部 null（不挂）；platformEgress 显式项覆盖默认", () => {
  assert.equal(resolvePlatformEgress({}, "wikipedia"), null, "无 httpsProxy 不走代理");
  assert.equal(resolvePlatformEgress(undefined, "wikipedia"), null);
  // 显式覆盖：github 强制 proxy（需 httpsProxy）；wikipedia 强制 direct
  assert.deepEqual(resolvePlatformEgress({ httpsProxy: "127.0.0.1:7890", platformEgress: { github: "proxy" } }, "github"), { host: "127.0.0.1", port: 7890 });
  assert.equal(resolvePlatformEgress({ httpsProxy: "127.0.0.1:7890", platformEgress: { wikipedia: "direct" } }, "wikipedia"), null, "显式 direct 赢过默认 proxy");
});

// ── 0.21.0 收口：出口矩阵可复现（跨引擎/平台一次性断言） ──
// 0.40.0：外源对齐的外网 6 档（yahoo/yahoojp/daum/seznam/naver/googlenews）默认也走代理（国内直连=硬超时）；
// sogou-video 属国内直连垂直档，不入本表。
const PROXY_ENGINES = ["ddg", "ddg-lite", "yahoo", "yahoojp", "daum", "seznam", "naver", "googlenews", "wikipedia"];
const PROXY_PLATFORMS = ["wikipedia", "v2ex", "reddit"];
const OTHER_PLATFORMS = ["github", "hn", "npm", "stackoverflow", "bilibili", "youtube", "vimeo"];

test("0.21.0 出口矩阵：开 httpsProxy 后，引擎中只有 ddg/ddg-lite + 0.40.0 外网 6 档走代理，平台中只有 wiki/v2ex/reddit 走代理", () => {
  const cfg = { httpsProxy: "127.0.0.1:7890" };
  for (const e of ALL_ENGINES) {
    const routed = resolveEgress(cfg, e) !== undefined;
    assert.equal(routed, PROXY_ENGINES.includes(e), `引擎 ${e} 出口判定应=${PROXY_ENGINES.includes(e) ? "proxy" : "direct"}`);
  }
  for (const p of [...PROXY_PLATFORMS, ...OTHER_PLATFORMS]) {
    const routed = resolvePlatformEgress(cfg, p) !== null;
    assert.equal(routed, PROXY_PLATFORMS.includes(p), `平台 ${p} 出口判定应=${PROXY_PLATFORMS.includes(p) ? "proxy" : "direct"}`);
  }
});

test("0.21.0 出口矩阵：国内硬闸不可越——engineEgress 强标 proxy 也无法把 baidu/so360* 路由到代理（防 ECONNRESET 回归）", () => {
  const cfg = { httpsProxy: "127.0.0.1:7890", engineEgress: Object.fromEntries(NEVER_PROXY_ENGINES.map((e) => [e, "proxy"])) };
  for (const e of NEVER_PROXY_ENGINES) {
    assert.equal(resolveEgress(cfg, e), undefined, `${e} 受硬闸保护，永不走代理`);
  }
});

test("0.21.0 出口矩阵：未配 httpsProxy 时全局一律 direct（无残留代理依赖）", () => {
  for (const e of ALL_ENGINES) assert.equal(resolveEgress({}, e), undefined, `${e} 无 httpsProxy 应直连`);
  for (const p of PROXY_PLATFORMS) assert.equal(resolvePlatformEgress({}, p), null, `${p} 无 httpsProxy 应直连`);
});
