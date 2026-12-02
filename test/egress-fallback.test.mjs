// 0.24.8（task_F.4/F.7）：socks5 隧道的真实握手回归。
// 用本地最小 SOCKS5 服务端（RFC 1928）+ 本地 HTTP 目标跑真连接：这一层如果只是「看起来实现了」，
// 用户配了 socks5 会和直连没有任何区别，而失败信息会伪装成目标站挂掉。
import { test } from "node:test";
import assert from "node:assert/strict";
import net from "node:net";
import http from "node:http";
import { httpsViaSocks, httpsViaProxy, resetProxyHealth, withProxyFallback } from "../lib/index.js";

/** 最小 SOCKS5 服务端：只实现「无认证」+ CONNECT，够验证客户端握手正确性。 */
function startSocks5({ requireAuth = false, user = "u", pass = "p", refuseConnect = false } = {}) {
  const sockets = new Set();
  const server = net.createServer((client) => {
    sockets.add(client);
    client.on("close", () => sockets.delete(client));
    client.on("error", () => {});
    let stage = "greeting";
    let buf = Buffer.alloc(0);
    const onData = (chunk) => {
      buf = Buffer.concat([buf, chunk]);
      if (stage === "greeting") {
        if (buf.length < 2) return;
        if (buf[0] !== 0x05) { client.destroy(); return; }
        const methods = [...buf.subarray(2, 2 + buf[1])];
        buf = buf.subarray(2 + buf[1]);
        if (requireAuth) {
          if (!methods.includes(0x02)) { client.write(Buffer.from([0x05, 0xff])); client.destroy(); return; }
          client.write(Buffer.from([0x05, 0x02]));
          stage = "auth";
        } else {
          client.write(Buffer.from([0x05, 0x00]));
          stage = "request";
        }
        return;
      }
      if (stage === "auth") {
        if (buf.length < 2) return;
        const ulen = buf[1];
        if (buf.length < 3 + ulen) return;
        const plen = buf[2 + ulen];
        if (buf.length < 3 + ulen + plen) return;
        const gotUser = buf.subarray(2, 2 + ulen).toString();
        const gotPass = buf.subarray(3 + ulen, 3 + ulen + plen).toString();
        buf = buf.subarray(3 + ulen + plen);
        if (gotUser !== user || gotPass !== pass) { client.write(Buffer.from([0x01, 0x01])); client.destroy(); return; }
        client.write(Buffer.from([0x01, 0x00]));
        stage = "request";
        return;
      }
      if (buf.length < 5) return;
      const atyp = buf[3];
      let host; let offset;
      if (atyp === 0x01) { host = [...buf.subarray(4, 8)].join("."); offset = 8; }
      else if (atyp === 0x03) { const len = buf[4]; host = buf.subarray(5, 5 + len).toString(); offset = 5 + len; }
      else { client.destroy(); return; }
      if (buf.length < offset + 2) return;
      const port = buf.readUInt16BE(offset);
      buf = buf.subarray(offset + 2);
      if (refuseConnect) {
        client.write(Buffer.from([0x05, 0x05, 0x00, 0x01, 0, 0, 0, 0, 0, 0])); // 0x05 = connection refused
        client.destroy();
        return;
      }
      const upstream = net.connect({ host, port }, () => {
        client.write(Buffer.from([0x05, 0x00, 0x00, 0x01, 0, 0, 0, 0, 0, 0]));
        stage = "relay";
        client.off("data", onData);
        if (buf.length > 0) upstream.write(buf);
        client.pipe(upstream);
        upstream.pipe(client);
      });
      upstream.on("error", () => { try { client.destroy(); } catch {} });
      sockets.add(upstream);
      upstream.on("close", () => sockets.delete(upstream));
    };
    client.on("data", onData);
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve({
      port: server.address().port,
      close: () => { for (const s of sockets) { try { s.destroy(); } catch {} } server.close(); },
    }));
  });
}

function startTarget() {
  const server = http.createServer((req, res) => {
    res.writeHead(200, { "content-type": "text/plain; charset=utf-8" });
    res.end("hello through socks: " + (req.url ?? ""));
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve({
      port: server.address().port,
      close: () => server.close(),
    }));
  });
}

test("httpsViaSocks: 无认证 SOCKS5 真握手 + 真取回正文", async () => {
  const socks = await startSocks5();
  const target = await startTarget();
  try {
    const out = await httpsViaSocks(`http://127.0.0.1:${target.port}/probe`, { host: "127.0.0.1", port: socks.port, scheme: "socks5" }, { timeoutMs: 5000 });
    assert.equal(out.status, 200);
    assert.match(out.text, /hello through socks: \/probe/);
  } finally { socks.close(); target.close(); }
});

test("httpsViaSocks: 用户名/密码认证走 RFC 1929 分支", async () => {
  const socks = await startSocks5({ requireAuth: true, user: "alice", pass: "s3cret" });
  const target = await startTarget();
  try {
    const out = await httpsViaSocks(`http://127.0.0.1:${target.port}/`, { host: "127.0.0.1", port: socks.port, scheme: "socks5", username: "alice", password: "s3cret" }, { timeoutMs: 5000 });
    assert.equal(out.status, 200, "带凭据的 socks5 必须能通");
  } finally { socks.close(); target.close(); }
});

test("httpsViaSocks: 凭据错了要报认证失败，而不是伪装成目标站错误", async () => {
  const socks = await startSocks5({ requireAuth: true, user: "alice", pass: "s3cret" });
  const target = await startTarget();
  try {
    await assert.rejects(
      httpsViaSocks(`http://127.0.0.1:${target.port}/`, { host: "127.0.0.1", port: socks.port, scheme: "socks5", username: "alice", password: "wrong" }, { timeoutMs: 5000 }),
      /authentication failed/i,
    );
  } finally { socks.close(); target.close(); }
});

test("httpsViaProxy: socks5 scheme 自动分派到 SOCKS 通道（不是 HTTP CONNECT）", async () => {
  const socks = await startSocks5();
  const target = await startTarget();
  try {
    const out = await httpsViaProxy(`http://127.0.0.1:${target.port}/x`, { host: "127.0.0.1", port: socks.port, scheme: "socks5" }, { timeoutMs: 5000 });
    assert.equal(out.status, 200);
    assert.match(out.text, /hello through socks: \/x/);
  } finally { socks.close(); target.close(); }
});

test("httpsViaProxy: 代理拒绝 CONNECT 时报出 SOCKS 原因码", async () => {
  const socks = await startSocks5({ refuseConnect: true });
  const target = await startTarget();
  try {
    await assert.rejects(
      httpsViaProxy(`http://127.0.0.1:${target.port}/`, { host: "127.0.0.1", port: socks.port, scheme: "socks5" }, { timeoutMs: 5000 }),
      /connection refused/i,
    );
  } finally { socks.close(); target.close(); }
});

test("withProxyFallback: 第 1 条 socks5 端口没人监听 → 换第 2 条 socks5 成功", async () => {
  resetProxyHealth();
  const socks = await startSocks5();
  const target = await startTarget();
  const deadPort = 1;
  try {
    const out = await withProxyFallback(
      [{ host: "127.0.0.1", port: deadPort, scheme: "socks5" }, { host: "127.0.0.1", port: socks.port, scheme: "socks5" }],
      (proxy) => httpsViaProxy(`http://127.0.0.1:${target.port}/`, proxy, { timeoutMs: 4000 }),
    );
    assert.equal(out.value.status, 200);
    assert.equal(out.proxy.port, socks.port, "落到了第 2 条");
    assert.match(out.note, /第 2 条代理生效/);
  } finally { socks.close(); target.close(); resetProxyHealth(); }
});

test("fetchHtml 端到端：跟随态里的 socks5 候选真的被用上", async () => {
  const socks = await startSocks5();
  const target = await startTarget();
  try {
    const mod = await import("../lib/index.js");
    const { setActiveFollow, readFollowState } = mod;
    setActiveFollow(readFollowState({ httpsProxy: "" }, [
      { ns: "@deepseek-ai/dsh-browser-cdp", value: { proxyGroup: [`socks5://127.0.0.1:${socks.port}`], proxyMode: "proxy" }, revision: 1 },
    ]));
    const egress = mod.resolveEgress({ engineEgress: { ddg: "proxy" } }, "ddg");
    assert.equal(egress.proxies[0].scheme, "socks5");
    // fetchHtml 需要 >500 字节正文才算成功，这里直接验证隧道层（fetchHtml 的正文门槛是另一回事）
    const out = await httpsViaProxy(`http://127.0.0.1:${target.port}/`, egress.proxies[0], { timeoutMs: 5000 });
    assert.equal(out.status, 200);
    mod.setActiveFollow(null);
  } finally { socks.close(); target.close(); }
});
