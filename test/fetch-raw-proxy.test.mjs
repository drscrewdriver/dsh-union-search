// 0.41.85（P0 修复）：fetchRaw 经代理时必须解包 withProxyFallback 的 { value, proxy, note } 外壳。
// 旧代码把外壳当响应直接解构 → status/ok/text 全 undefined → googlenews / naver / daum 等默认 proxy 的引擎必报 "HTTP undefined"。
// 另钉死 R8：network=global（regionEgress="proxy"）时代理全挂必须报错，绝不静默改道直连。
import { test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import net from "node:net";
import { fetchRaw, fetchRawWithRetry, resolveEgress } from "../lib/index.js";

// 本地目标 http 服务：记录命中次数，返回可辨认正文。
function startTarget() {
  const hits = { count: 0 };
  const body = "<rss><channel><title>LOCAL-TARGET-BODY</title></channel></rss>" + "x".repeat(600);
  const srv = http.createServer((req, res) => {
    hits.count += 1;
    res.writeHead(200, { "content-type": "application/rss+xml; charset=utf-8" });
    res.end(body);
  });
  return new Promise((resolve) => srv.listen(0, "127.0.0.1", () => resolve({
    port: srv.address().port,
    hits,
    close: () => { srv.closeAllConnections?.(); srv.close(); },
  })));
}

// 假代理：http 目标走转发式绝对形式 GET（与 test/proxy.test.mjs 同构）。
function startForwardProxy() {
  const proxy = http.createServer();
  const live = new Set();
  proxy.on("request", (req, res) => {
    if (!/^https?:\/\//i.test(req.url || "")) { res.writeHead(400); res.end("not absolute"); return; }
    const { host: _drop, ...restHeaders } = req.headers;
    const up = http.request(req.url, { method: req.method, headers: restHeaders }, (ur) => {
      res.writeHead(ur.statusCode || 502, ur.headers);
      ur.pipe(res);
    });
    live.add(up);
    up.on("close", () => live.delete(up));
    up.on("error", () => { res.writeHead(502); res.end("proxy upstream error"); });
    req.pipe(up);
  });
  return new Promise((resolve) => proxy.listen(0, "127.0.0.1", () => resolve({
    port: proxy.address().port,
    close: () => { for (const s of live) { try { s.destroy(); } catch { /* noop */ } } live.clear(); proxy.closeAllConnections?.(); proxy.close(); },
  })));
}

// 拿一个确定没人监听的端口（bind 后立即关闭）。
async function deadPort() {
  const srv = net.createServer();
  await new Promise((resolve) => srv.listen(0, "127.0.0.1", resolve));
  const port = srv.address().port;
  await new Promise((resolve) => srv.close(resolve));
  return port;
}

const noFollow = { proxies: [] };

test("fetchRaw：经代理成功时返回真实 status/html（解包 withProxyFallback.value，不再 HTTP undefined）", async () => {
  const target = await startTarget();
  const proxy = await startForwardProxy();
  try {
    const cfg = { httpsProxy: `127.0.0.1:${proxy.port}`, engineEgress: { googlenews: "proxy" } };
    const egress = resolveEgress(cfg, "googlenews", noFollow);
    assert.ok(egress?.proxies?.length > 0, "前提：配置解析出代理候选");
    assert.equal(egress.strict, undefined, "非 global 的默认 proxy 不带 strict");
    const url = `http://127.0.0.1:${target.port}/rss/search?q=x`;
    const res = await fetchRaw(url, undefined, undefined, egress);
    assert.equal(res.status, 200);
    assert.match(res.html, /LOCAL-TARGET-BODY/);
    assert.equal(target.hits.count, 1, "请求确实经代理到达目标");
    // 重试壳同链路：>500 字节一次成功，不因外壳字段缺失走重试后抛 HTTP undefined
    const text = await fetchRawWithRetry(url, undefined, undefined, egress);
    assert.match(text, /LOCAL-TARGET-BODY/);
  } finally {
    await proxy.close();
    await target.close();
  }
});

test("fetchRaw：非 strict 代理全挂时保留旧回落（直连救回）", async () => {
  const target = await startTarget();
  const port = await deadPort();
  try {
    const cfg = { httpsProxy: `127.0.0.1:${port}`, engineEgress: { ddg: "proxy" } };
    const egress = resolveEgress(cfg, "ddg", noFollow);
    assert.ok(egress?.proxies?.length > 0, "前提：配置解析出代理候选");
    assert.equal(egress.strict, undefined, "未显式指定地区时无 strict");
    const res = await fetchRaw(`http://127.0.0.1:${target.port}/ok`, undefined, undefined, egress);
    assert.equal(res.status, 200);
    assert.equal(target.hits.count, 1, "代理失败后直连救回");
  } finally {
    await target.close();
  }
});

test("fetchRaw：network=global（regionEgress=proxy）时代理全挂必须报错且不触达直连目标", async () => {
  const target = await startTarget();
  const port = await deadPort();
  try {
    const cfg = { httpsProxy: `127.0.0.1:${port}`, regionEgress: "proxy" };
    const egress = resolveEgress(cfg, "googlenews", noFollow);
    assert.ok(egress?.proxies?.length > 0, "前提：配置解析出代理候选");
    assert.equal(egress.strict, true, "global 强制出口 → strict");
    await assert.rejects(
      () => fetchRaw(`http://127.0.0.1:${target.port}/ok`, undefined, undefined, egress),
      /all proxy candidates failed|connection error/,
    );
    assert.equal(target.hits.count, 0, "strict 口径绝不静默改道直连");
  } finally {
    await target.close();
  }
});

test("resolveEgress：strict 只在 regionEgress=proxy 且真的走代理时出现（cn=direct 仍返回 undefined）", async () => {
  const proxyCfg = { httpsProxy: "127.0.0.1:7890" };
  assert.equal(resolveEgress({ ...proxyCfg, regionEgress: "direct" }, "googlenews", noFollow), undefined);
  const g = resolveEgress({ ...proxyCfg, regionEgress: "proxy" }, "googlenews", noFollow);
  assert.equal(g?.strict, true);
  const d = resolveEgress({ ...proxyCfg, engineEgress: { ddg: "proxy" } }, "ddg", noFollow);
  assert.equal(d?.strict, undefined);
  // 国内硬闸引擎即使 regionEgress=proxy 也不走代理、不带 strict（由咽喉的 no-proxy-path 拦截）
  assert.equal(resolveEgress({ ...proxyCfg, regionEgress: "proxy" }, "so360", noFollow), undefined);
});
