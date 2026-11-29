// 段 2 · rc.1：httpsViaProxy CONNECT 隧道单测（离线，本地假代理 + 本地 http 目标，无需外网/证书）。
import { test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import net from "node:net";
import zlib from "node:zlib";
import { httpsViaProxy, parseProxy, resolveEgress, NEVER_PROXY_ENGINES, proxyEgressVerdict } from "../lib/index.js";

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

// 假 CONNECT 代理：放行 → net 管道；deny=true 时对任何 CONNECT 回 502。跟踪所有 socket 以便彻底关闭。
function startProxy({ deny = false } = {}) {
  const proxy = http.createServer();
  const live = new Set();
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

test("rc.1 httpsViaProxy: 代理拒绝 CONNECT(502) → 抛 proxy CONNECT failed", async () => {
  const t = await startTarget();
  const p = await startProxy({ deny: true });
  try {
    await assert.rejects(
      () => httpsViaProxy(`http://127.0.0.1:${t.port}/ok`, { host: "127.0.0.1", port: p.port }),
      /proxy CONNECT failed: HTTP 502/,
    );
  } finally { t.close(); p.close(); }
});

// ── rc.2：出口解析与逐引擎决策（纯函数，无需联网） ──
test("rc.2 parseProxy: host:port / 带协议前缀 / 带 user@ 都能解", () => {
  assert.deepEqual(parseProxy("127.0.0.1:7890"), { host: "127.0.0.1", port: 7890 });
  assert.deepEqual(parseProxy("http://127.0.0.1:7890"), { host: "127.0.0.1", port: 7890 });
  assert.deepEqual(parseProxy("user:pass@proxy.lan:8080"), { host: "proxy.lan", port: 8080 });
});

test("rc.2 parseProxy: 空/非法/越界端口 → null", () => {
  assert.equal(parseProxy(""), null);
  assert.equal(parseProxy(undefined), null);
  assert.equal(parseProxy("garbage"), null);
  assert.equal(parseProxy("host:99999"), null);
});

test("rc.2 resolveEgress: 表标 proxy + httpsProxy 有效 → 隧道；否则直连", () => {
  const cfg = { httpsProxy: "127.0.0.1:7890", engineEgress: { ddg: "proxy", bing: "direct" } };
  assert.deepEqual(resolveEgress(cfg, "ddg"), { proxy: { host: "127.0.0.1", port: 7890 } });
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
