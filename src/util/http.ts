// ALPN 抓取通道（0.11.5，上游 #162 / ec6c1bd 教训；0.17.0-rc.3 自 index.js 原样搬移）。
// 部分站点/中间盒会 RST 不带 ALPN 扩展的 TLS 握手，undici fetch 无法声明 ALPNProtocols，
// 只能表现为 "socket hang up"；浏览器能开这些站。
// 这里用 node:https + ALPN ["http/1.1"] 自建 fetch-like 基元：不跟重定向（advanceFetch 自带
// 逐跳 SSRF 复检环）；解压 gzip/deflate/br；字符解码复用 decodeResponseBody（GBK 老站矩阵）。

import https from "node:https";
import http from "node:http";
import tls from "node:tls";
import zlib from "node:zlib";

/** fetch-like 的最小响应面（httpsLikeFetch 产出，非完整 Response）。 */
export interface AlpnFetchResponse {
  status: number;
  ok: boolean;
  headers: { get: (k: string) => string | null };
  arrayBuffer: () => Promise<Buffer>;
  url: string;
}

export const alpnHttpsAgent = new https.Agent({ ALPNProtocols: ["http/1.1"], keepAlive: true });
const alpnHttpAgent = new http.Agent({ keepAlive: true });

export function httpsLikeFetch(
  target: string | URL,
  { headers = {}, signal, timeoutMs = 12000 }: { headers?: Record<string, string>; signal?: AbortSignal; timeoutMs?: number } = {},
): Promise<AlpnFetchResponse> {
  return new Promise((resolve, reject) => {
    const urlObj = target instanceof URL ? target : new URL(String(target));
    const transport = urlObj.protocol === "http:" ? http : https;
    const agent = urlObj.protocol === "http:" ? alpnHttpAgent : alpnHttpsAgent;
    const onAbort = () => req.destroy(new Error("aborted"));
    const req = transport.request(urlObj, {
      method: "GET",
      agent,
      headers: { "accept-encoding": "gzip, deflate, br", ...headers },
      timeout: timeoutMs,
    }, (res) => {
      const chunks: Buffer[] = [];
      res.on("data", (c) => chunks.push(c));
      res.on("end", () => {
        signal?.removeEventListener("abort", onAbort);
        let body = Buffer.concat(chunks);
        const enc = String(res.headers["content-encoding"] ?? "").toLowerCase();
        try {
          if (enc.includes("gzip")) body = zlib.gunzipSync(body);
          else if (enc.includes("br")) body = zlib.brotliDecompressSync(body);
          else if (enc.includes("deflate")) {
            try { body = zlib.inflateSync(body); } catch { body = zlib.inflateRawSync(body); }
          }
        } catch { /* 解压失败保留原字节，交给解码层兜底（与旧行为一致） */ }
        const headersMap = new Map<string, string>();
        for (const [k, v] of Object.entries(res.headers)) headersMap.set(k, Array.isArray(v) ? v.join(", ") : String(v));
        const status = res.statusCode ?? 0;
        resolve({
          status,
          ok: status >= 200 && status < 300,
          headers: { get: (k: string) => headersMap.get(String(k).toLowerCase()) ?? null },
          arrayBuffer: async () => body,
          url: (res as { responseUrl?: string }).responseUrl ?? urlObj.toString(),
        });
      });
      res.on("aborted", () => reject(new Error("socket hang up (response aborted)")));
    });
    req.setTimeout(timeoutMs, () => req.destroy(new Error(`timed out after ${timeoutMs}ms`)));
    signal?.addEventListener("abort", onAbort, { once: true });
    req.on("error", (error: Error) => {
      signal?.removeEventListener("abort", onAbort);
      reject(error);
    });
    req.end();
  });
}

// 跟随机重定向（≤5 跳，浏览器语义 GET 延续）+ 文本解码；fetchHtml / fetchVideoHtml 共用。
export async function httpsFetchText(
  url: string | URL,
  { headers = {}, signal, timeoutMs = 12000 }: { headers?: Record<string, string>; signal?: AbortSignal; timeoutMs?: number } = {},
): Promise<{ status: number; ok: boolean; text: string; finalUrl: string }> {
  let current = url instanceof URL ? url : new URL(String(url));
  let res: AlpnFetchResponse;
  for (let hops = 0; ; hops++) {
    res = await httpsLikeFetch(current, { headers, signal, timeoutMs });
    if (![301, 302, 303, 307, 308].includes(res.status)) break;
    const location = res.headers.get("location");
    if (!location) break;
    if (hops >= 5) throw new Error("too many redirects (max 5 hops)");
    current = new URL(location, current);
  }
  const text = decodeResponseBody(await res.arrayBuffer(), res.headers.get("content-type"));
  // finalUrl：跟随重定向后的落点（段 1 rc.5 国内 bot-wall 判据按跳转目标域名判，而非文案）
  return { status: res.status, ok: res.ok, text, finalUrl: current.toString() };
}

// 解压（与 httpsLikeFetch 同语义）：gzip / br / deflate（失败时回退 raw inflate）。失败留原字节交解码层。
function decompressBody(body: Buffer, enc: string): Buffer {
  try {
    if (enc.includes("gzip")) return zlib.gunzipSync(body);
    if (enc.includes("br")) return zlib.brotliDecompressSync(body);
    if (enc.includes("deflate")) {
      try { return zlib.inflateSync(body); } catch { return zlib.inflateRawSync(body); }
    }
  } catch { /* 解压失败保留原字节 */ }
  return body;
}

// 单次经 CONNECT 隧道的请求（不跟重定向）：隧道→(https 时)TLS→写请求→收体+解压。
// http 目标走裸 socket（无 TLS），https 目标走 tls.connect({ ALPN: http/1.1 })。
function proxyRequestOnce(
  urlObj: URL,
  proxy: { host: string; port: number },
  { headers = {}, signal, timeoutMs = 12000, rejectUnauthorized = true }: { headers?: Record<string, string>; signal?: AbortSignal; timeoutMs?: number; rejectUnauthorized?: boolean } = {},
): Promise<{ status: number; headers: Map<string, string>; body: Buffer }> {
  return new Promise((resolve, reject) => {
    const isHttps = urlObj.protocol === "https:";
    const port = Number(urlObj.port) || (isHttps ? 443 : 80);
    const onAbort = () => { try { connectReq.destroy(new Error("aborted")); } catch { /* noop */ } };
    signal?.addEventListener("abort", onAbort, { once: true });
    const fail = (error: unknown) => { signal?.removeEventListener("abort", onAbort); reject(error instanceof Error ? error : new Error(String(error))); };
    // 1) 向代理发 CONNECT，拿到隔离的目标 socket
    const connectReq = http.request({
      host: proxy.host, port: proxy.port, method: "CONNECT",
      path: `${urlObj.hostname}:${port}`, headers: { host: `${urlObj.hostname}:${port}` },
      agent: false, timeout: timeoutMs,
    });
    connectReq.on("error", fail);
    connectReq.on("timeout", () => connectReq.destroy(new Error(`proxy connect timed out after ${timeoutMs}ms`)));
    // 代理对 CONNECT 回非 2xx 时，Node 走 response 事件（而非 connect），需显式接住并报错。
    connectReq.on("response", (res) => { res.resume(); fail(new Error(`proxy CONNECT failed: HTTP ${res.statusCode}`)); });
    connectReq.on("connect", (res, socket) => {
      if (res.statusCode !== 200) { socket.destroy(); fail(new Error(`proxy CONNECT failed: HTTP ${res.statusCode}`)); return; }
      // 复用已建立的隧道 socket：createConnection 直接返回它（http/https 通用；http.request 不认 socket 选项）。
      const send = (sock: tls.TLSSocket) => {
        const transport = isHttps ? https : http;
        const opts: https.RequestOptions & { createConnection: () => tls.TLSSocket } = {
          method: "GET", host: urlObj.hostname, port, path: `${urlObj.pathname}${urlObj.search}`,
          agent: false, createConnection: () => sock,
          headers: { "accept-encoding": "gzip, deflate, br", ...headers }, timeout: timeoutMs,
        };
        const req = transport.request(opts, (resp) => {
          const chunks: Buffer[] = [];
          resp.on("data", (c) => chunks.push(c));
          resp.on("end", () => {
            signal?.removeEventListener("abort", onAbort);
            const headersMap = new Map<string, string>();
            for (const [k, v] of Object.entries(resp.headers)) headersMap.set(k, Array.isArray(v) ? v.join(", ") : String(v));
            const raw = Buffer.concat(chunks);
            resolve({ status: resp.statusCode ?? 0, headers: headersMap, body: decompressBody(raw, String(headersMap.get("content-encoding") ?? "").toLowerCase()) });
          });
          resp.on("aborted", () => fail(new Error("socket hang up (response aborted)")));
        });
        req.setTimeout(timeoutMs, () => req.destroy(new Error(`timed out after ${timeoutMs}ms`)));
        req.on("error", fail);
        req.end();
      };
      if (!isHttps) { send(socket as unknown as tls.TLSSocket); return; }
      // 2) https：在隧道 socket 上做 TLS，servername=目标域名（而非代理）
      const tlsSock = tls.connect({ socket, servername: urlObj.hostname, ALPNProtocols: ["http/1.1"], rejectUnauthorized }, () => send(tlsSock));
      tlsSock.on("error", fail);
    });
    connectReq.end();
  });
}

// 段 2 rc.1：经 HTTP CONNECT 代理取文本（与 httpsFetchText 同返回契约，支持 http/https 目标）。
// Node 22 下 undici fetch 不吃 HTTPS_PROXY，故自建隧道：http.request(CONNECT) → tls → https.request(socket, agent:false)。
export async function httpsViaProxy(
  url: string | URL,
  proxy: { host: string; port: number },
  { headers = {}, signal, timeoutMs = 12000, maxHops = 5, rejectUnauthorized = true }: { headers?: Record<string, string>; signal?: AbortSignal; timeoutMs?: number; maxHops?: number; rejectUnauthorized?: boolean } = {},
): Promise<{ status: number; ok: boolean; text: string; finalUrl: string }> {
  let current = url instanceof URL ? url : new URL(String(url));
  let last;
  for (let hops = 0; ; hops++) {
    last = await proxyRequestOnce(current, proxy, { headers, signal, timeoutMs, rejectUnauthorized });
    if (![301, 302, 303, 307, 308].includes(last.status)) break;
    const location = last.headers.get("location");
    if (!location) break;
    if (hops >= maxHops) throw new Error(`too many redirects (max ${maxHops} hops)`);
    current = new URL(location, current);
  }
  const text = decodeResponseBody(last.body, last.headers.get("content-type"));
  return { status: last.status, ok: last.status >= 200 && last.status < 300, text, finalUrl: current.toString() };
}

// 0.10.11 响应解码：Content-Type charset → BOM → 前 2KB <meta charset> 扫描 → utf-8 回退。
// 修 GBK/GB2312 老站乱码（response.text() 固定 UTF-8，实测 mojibake）。gb2312/gbk 映射 gb18030
// （超集，向后兼容）；TextDecoder 不认识的 label（如 small-icu 构建）catch 落回 utf-8，退化为旧行为。
export function decodeResponseBody(buffer: ArrayBufferView | ArrayBuffer, contentTypeHeader?: string | null): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer as ArrayBuffer);
  let charset = /charset\s*=\s*"?([\w-]+)/i.exec(String(contentTypeHeader ?? ""))?.[1];
  if (!charset && bytes.length >= 3) {
    if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) charset = "utf-8";
    else if (bytes[0] === 0xff && bytes[1] === 0xfe) charset = "utf-16le";
    else if (bytes[0] === 0xfe && bytes[1] === 0xff) charset = "utf-16be";
  }
  if (!charset) {
    const head = Buffer.from(bytes.buffer, bytes.byteOffset, Math.min(bytes.byteLength, 2048)).toString("latin1");
    charset = /<meta[^>]+charset\s*=\s*["']?\s*([\w-]+)/i.exec(head)?.[1];
  }
  const raw = String(charset ?? "").trim().toLowerCase();
  const label = ["gb2312", "gbk", "gb18030", "csgb2312", "gb13000"].includes(raw) ? "gb18030" : raw || "utf-8";
  try {
    return new TextDecoder(label, { fatal: false }).decode(bytes);
  } catch {
    return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
  }
}

// 浏览器升级档判据（0.13.0，导出供测试）：
// hostInAllowlist：逗号分隔后缀表；空表=全放行（总开关在调用方）；匹配 host 全名或 .后缀。
export function hostInAllowlist(hostname: string, allowCsv: string): boolean {
  const list = String(allowCsv ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  if (list.length === 0) return true;
  const h = String(hostname ?? "").toLowerCase();
  return list.some((d) => h === d || h.endsWith(`.${d}`));
}
