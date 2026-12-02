// ALPN 抓取通道（0.11.5，上游 #162 / ec6c1bd 教训；0.17.0-rc.3 自 index.js 原样搬移）。
// 部分站点/中间盒会 RST 不带 ALPN 扩展的 TLS 握手，undici fetch 无法声明 ALPNProtocols，
// 只能表现为 "socket hang up"；浏览器能开这些站。
// 这里用 node:https + ALPN ["http/1.1"] 自建 fetch-like 基元：不跟重定向（advanceFetch 自带
// 逐跳 SSRF 复检环）；解压 gzip/deflate/br；字符解码复用 decodeResponseBody（GBK 老站矩阵）。

import https from "node:https";
import http from "node:http";
import net from "node:net";
import zlib from "node:zlib";
import { ProxyAgent, Socks5ProxyAgent, fetch as undiciFetch } from "undici";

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

// ── 按序回退（0.24.8 task_F.4）──────────────────────────────────────────────
//
// 为什么要有这一层：cdp 的 proxyGroup 是**有序候选**（用户按可用性排的），单条代理连不上时
// 应该换下一条，而不是整个引擎失败。但只有在「连接没建立起来」时才换——HTTP 响应已经到达
// （哪怕是 500）说明代理本身通了，再换只会把「目标站挂了」误诊成「代理坏了」。

/** 进程内健康表：连续失败 3 次的条目本轮跳过（不落盘，重启清零）。 */
const proxyHealth = new Map<string, { fails: number }>();
const SKIP_AFTER_FAILURES = 3;

export function proxyHealthKey(proxy: ProxyTarget): string {
  return `${proxy.scheme ?? "http"}://${proxy.username ?? ""}@${proxy.host}:${proxy.port}`;
}

/** 测试用：清空进程内健康表（生产代码不调用）。 */
export function resetProxyHealth(): void {
  proxyHealth.clear();
}

function noteFailure(key: string): void {
  const current = proxyHealth.get(key) ?? { fails: 0 };
  proxyHealth.set(key, { fails: current.fails + 1 });
}

function noteSuccess(key: string): void {
  proxyHealth.delete(key);
}

/** 本轮还愿意尝试的候选（连续失败 3 次的跳过，但至少保留最后一条，避免「全跳过=无代理」）。 */
export function usableProxies(proxies: ProxyTarget[]): ProxyTarget[] {
  const alive = proxies.filter((proxy) => (proxyHealth.get(proxyHealthKey(proxy))?.fails ?? 0) < SKIP_AFTER_FAILURES);
  return alive.length > 0 ? alive : proxies.slice(-1);
}

/**
 * 按顺序尝试候选，直到拿到结果为止。
 *
 * 返回 { value, note }：note 非空表示发生过降级（第 1 条失败换了后面某条），调用方应把它
 * 透到面板/日志——静默换代理会让「为什么这次慢」永远查不出来。
 */
export async function withProxyFallback<T>(
  proxies: ProxyTarget[],
  attempt: (proxy: ProxyTarget) => Promise<T>,
): Promise<{ value: T; proxy: ProxyTarget; note?: string }> {
  const ordered = usableProxies(proxies);
  if (ordered.length === 0) throw new Error("no proxy candidate to try");
  const errors: string[] = [];
  for (let index = 0; index < ordered.length; index += 1) {
    const proxy = ordered[index];
    const key = proxyHealthKey(proxy);
    try {
      const value = await attempt(proxy);
      noteSuccess(key);
      const note = index === 0
        ? errors.length === 0 ? undefined : `代理已切换到 ${proxy.host}:${proxy.port}`
        : `第 ${index + 1} 条代理生效（${proxy.host}:${proxy.port}）`;
      return { value, proxy, ...(note ? { note } : {}) };
    } catch (error) {
      noteFailure(key);
      errors.push(`${proxy.host}:${proxy.port} → ${(error as Error)?.message ?? String(error)}`);
    }
  }
  throw new Error(`all proxy candidates failed: ${errors.join("; ")}`);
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

// 段 2 rc.1/rc.4：经 HTTP 代理取文本（与 httpsFetchText 同返回契约，支持 http/https 目标）。
// Node 22 下 global fetch 不读 HTTPS_PROXY，故显式用 undici ProxyAgent 作 dispatcher（CONNECT 隧道 + TLS 由 undici 处理）。
// 手搭 tls.connect 隧道对真实海外站不可靠（实测：TLS 握手虽通，但复用已加密 socket 的 http.request 立即 ECONNREFUSED；
// google/wikipedia/ddg 全部失败，仅 undici ProxyAgent 稳定）。undici 作为声明依赖静态导入 → tsdown 按外部依赖处理，与 cheerio/turndown 同构，不产出额外 chunk。
const proxyAgentCache = new Map<string, ProxyAgent>();
export interface ProxyTarget {
  host: string;
  port: number;
  /** 0.24.8：可选协议。缺省 http（既有调用方全部是 http CONNECT 隧道，行为不变）。 */
  scheme?: "http" | "https" | "socks5" | "socks5h";
  username?: string;
  password?: string;
}

/**
 * 经 HTTP 代理的 CONNECT 隧道：undici 的 ProxyAgent 直连。
 * （socks5 不走这里——undici ProxyAgent 不实现 SOCKS 握手，见 socks5Connect。）
 */
function getProxyAgent(proxy: ProxyTarget, rejectUnauthorized: boolean): ProxyAgent {
  const key = `${proxy.host}:${proxy.port}:${rejectUnauthorized ? 1 : 0}:${proxy.username ?? ""}:${proxy.password ?? ""}`;
  let agent = proxyAgentCache.get(key);
  if (!agent) {
    const auth = proxy.username === undefined ? "" : `${encodeURIComponent(proxy.username)}:${encodeURIComponent(proxy.password ?? "")}@`;
    const scheme = proxy.scheme === "https" ? "https" : "http";
    agent = new ProxyAgent({ uri: `${scheme}://${auth}${proxy.host}:${proxy.port}`, connect: { rejectUnauthorized } });
    proxyAgentCache.set(key, agent);
  }
  return agent;
}

// ── socks5 / socks5h（0.24.8）──────────────────────────────────────────────
// undici 的 ProxyAgent 只认 HTTP CONNECT，喂 socks5:// 会直接 InvalidArgumentError；
// 因此这里自己实现 RFC 1928 握手，产物是「一条已打通到目标的裸 socket」，再交给 undici 的
// connect 选项（buildConnector 在协议为 https: 时会用它建 TLS，socket 选项即被复用）。
// socks5 与 socks5h 在本实现中**同一条路**：域名一律交给代理解析（远端 DNS），既省一次本地
// A 查询，也避免本地 DNS 污染——这正是 Chromium 里 socks5 的默认语义。

interface TunnelSocket {
  socket: import("node:net").Socket;
  release: () => void;
}

function socks5Handshake(
  proxy: ProxyTarget,
  targetHost: string,
  targetPort: number,
  timeoutMs: number,
): Promise<import("node:net").Socket> {
  return new Promise((resolve, reject) => {
    const socket = net.connect({ host: proxy.host, port: proxy.port });
    let settled = false;
    const fail = (message: string) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      reject(new Error(message));
    };
    const timer = setTimeout(() => fail(`socks5 handshake timed out after ${timeoutMs}ms`), timeoutMs);
    socket.setTimeout(timeoutMs);
    socket.once("timeout", () => fail(`socks5 handshake timed out after ${timeoutMs}ms`));
    socket.once("error", (error: Error) => fail(`socks5 connect failed: ${error.message}`));
    socket.once("close", () => fail("socks5 proxy closed the connection during handshake"));

    // 阶段字节都用整体缓冲，避免"读到的比预期的多/少"——SOCKS 从来没有部分读的语义。
    let pending = Buffer.alloc(0);
    let stage: "greeting" | "auth" | "reply" = "greeting";
    const want = (n: number) => {
      if (pending.length < n) return null;
      const out = pending.subarray(0, n);
      pending = pending.subarray(n);
      return out;
    };
    socket.on("data", (chunk: Buffer) => {
      pending = Buffer.concat([pending, chunk]);
      if (stage === "greeting") {
        const head = want(2);
        if (!head) return;
        if (head[0] !== 0x05) return fail("socks5 proxy answered with a non-5 version");
        const method = head[1];
        if (method === 0x00) {
          sendConnect();
          return;
        }
        if (method === 0x02) {
          if (proxy.username === undefined) return fail("socks5 proxy requires username/password but none was configured");
          stage = "auth";
          const user = Buffer.from(proxy.username, "utf8");
          const pass = Buffer.from(proxy.password ?? "", "utf8");
          const pkt = Buffer.concat([Buffer.from([0x01, user.length]), user, Buffer.from([pass.length]), pass]);
          socket.write(pkt);
          return;
        }
        if (method === 0xff) return fail("socks5 proxy rejected every offered auth method");
        return fail(`socks5 proxy chose unsupported auth method 0x${method.toString(16)}`);
      }
      if (stage === "auth") {
        const head = want(2);
        if (!head) return;
        if (head[1] !== 0x00) return fail("socks5 username/password authentication failed");
        sendConnect();
        return;
      }
      // reply
      if (pending.length < 4) return;
      if (pending[0] !== 0x05) return fail("socks5 reply with a non-5 version");
      const rep = pending[1];
      if (rep !== 0x00) {
        const reason: Record<number, string> = {
          0x01: "general SOCKS server failure", 0x02: "connection not allowed by ruleset",
          0x03: "network unreachable", 0x04: "host unreachable", 0x05: "connection refused",
          0x06: "TTL expired", 0x07: "command not supported", 0x08: "address type not supported",
        };
        return fail(`socks5 proxy could not reach the target: ${reason[rep] ?? `error 0x${rep.toString(16)}`}`);
      }
      const atyp = pending[3];
      const addrLen = atyp === 0x01 ? 4 : atyp === 0x04 ? 16 : atyp === 0x03 ? 1 + (pending[4] ?? 0) : -1;
      if (addrLen < 0) return fail("socks5 reply used an unknown address type");
      const total = 4 + addrLen + 2;
      if (pending.length < total) return;
      pending = pending.subarray(total);
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      socket.setTimeout(0);
      socket.removeAllListeners("timeout");
      socket.removeAllListeners("close");
      socket.removeAllListeners("error");
      socket.removeAllListeners("data");
      // 交还给调用方前把残留字节塞回流：理论上 CONNECT 回复后不该有，多一层保险。
      if (pending.length > 0) socket.unshift(pending);
      resolve(socket);
    });

    function sendConnect() {
      const host = targetHost;
      const isIpv4 = /^\d{1,3}(\.\d{1,3}){3}$/.test(host);
      const isIpv6 = host.includes(":");
      const nameBuf = Buffer.from(host, "utf8");
      const addr = isIpv4
        ? Buffer.from([0x01, ...host.split(".").map((n) => Number(n) & 0xff)])
        : isIpv6
          ? Buffer.concat([Buffer.from([0x04]), Buffer.from(ipv6Bytes(host))])
          : Buffer.concat([Buffer.from([0x03, nameBuf.length]), nameBuf]);
      const portBuf = Buffer.from([(targetPort >> 8) & 0xff, targetPort & 0xff]);
      socket.write(Buffer.concat([Buffer.from([0x05, 0x01, 0x00]), addr, portBuf]));
      stage = "reply";
    }

    // 握手开场：只报「无认证」；配了账号就额外报「用户名/密码」，让代理自己挑。
    const methods = proxy.username === undefined ? [0x00] : [0x00, 0x02];
    socket.write(Buffer.from([0x05, methods.length, ...methods]));
  });
}

/** 把 "::1" / "fe80::1" 这类 IPv6 文本转成 16 字节（不做压缩态展开的复杂情形，够用即可）。 */
function ipv6Bytes(host: string): number[] {
  const [head, tail] = host.split("::");
  const expand = (part: string) => (part === "" ? [] : part.split(":").map((p) => parseInt(p || "0", 16)));
  const left = expand(head ?? "");
  const right = expand(tail ?? "");
  const middle = host.includes("::") ? new Array(8 - left.length - right.length).fill(0) : [];
  return [...left, ...middle, ...right].slice(0, 8).flatMap((word) => [(word >> 8) & 0xff, word & 0xff]);
}

/**
 * 经 socks5 代理取文本。
 *
 * 为什么最终交给 undici 的 Socks5ProxyAgent（而不是把裸 socket 塞进 connect 选项）：
 * 明文 http:// 目标的 dispatcher 分支不读自定义 connector（实测：握手成功但请求永远挂到超时），
 * 而 Socks5ProxyAgent 是 undici 自己维护的 SOCKS 客户端，http 与 https 两条路都通。
 * 下面 socks5Handshake 仍保留并导出：它负责**快速判定**代理可用性（连接/认证/拒绝原因码），
 * 失败信息比 undici 的通用错误更能定位问题；两步失败都会带 socks5 前缀，不会被伪装成目标站挂了。
 */
const socks5AgentCache = new Map<string, import("undici").Socks5ProxyAgent>();

function getSocks5Agent(proxy: ProxyTarget): import("undici").Socks5ProxyAgent {
  const auth = proxy.username === undefined ? "" : `${encodeURIComponent(proxy.username)}:${encodeURIComponent(proxy.password ?? "")}@`;
  const uri = `socks5://${auth}${proxy.host}:${proxy.port}`;
  let agent = socks5AgentCache.get(uri);
  if (!agent) {
    agent = new Socks5ProxyAgent(uri);
    socks5AgentCache.set(uri, agent);
  }
  return agent;
}

export async function httpsViaSocks(
  url: string | URL,
  proxy: ProxyTarget,
  { headers = {}, signal, timeoutMs = 12000, maxHops = 5, rejectUnauthorized = true }: { headers?: Record<string, string>; signal?: AbortSignal; timeoutMs?: number; maxHops?: number; rejectUnauthorized?: boolean } = {},
): Promise<{ status: number; ok: boolean; text: string; finalUrl: string }> {
  const agent = getSocks5Agent(proxy);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(new Error(`timed out after ${timeoutMs}ms`)), timeoutMs);
  const onAbort = () => ctrl.abort(signal?.reason ?? new Error("aborted"));
  signal?.addEventListener("abort", onAbort);
  try {
    // undici 自己解压 + 跟重定向；rejectUnauthorized 只在 https 目标路径上有意义。
    const res = await undiciFetch(String(url), {
      dispatcher: agent, headers: { ...headers }, signal: ctrl.signal,
      redirect: "follow", maxRedirections: maxHops,
    } as any);
    const buf = Buffer.from(await res.arrayBuffer());
    const text = decodeResponseBody(buf, res.headers.get("content-type"));
    return { status: res.status, ok: res.status >= 200 && res.status < 300, text, finalUrl: res.url || String(url) };
  } catch (error) {
    // 统一加 socks5 前缀 + 挖出 cause：undici 顶层只会给 "fetch failed"，真正的原因
    // （认证失败 / 连接被拒 / 主机不可达）藏在 cause 里；不挖出来就等于把 socks 错误
    // 伪装成「目标站挂了」，回退环也就没法判断该不该换下一条。
    const cause = (error as { cause?: { message?: string; code?: string } })?.cause;
    const detail = cause?.message ?? cause?.code ?? "";
    const message = (error as Error)?.message ?? String(error);
    throw new Error(`socks5 (${proxy.host}:${proxy.port}): ${message}${detail && detail !== message ? ` — ${detail}` : ""}`);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
}

export async function httpsViaProxy(
  url: string | URL,
  proxy: ProxyTarget,
  { headers = {}, signal, timeoutMs = 12000, maxHops = 5, rejectUnauthorized = true }: { headers?: Record<string, string>; signal?: AbortSignal; timeoutMs?: number; maxHops?: number; rejectUnauthorized?: boolean } = {},
): Promise<{ status: number; ok: boolean; text: string; finalUrl: string }> {
  if (proxy.scheme === "socks5" || proxy.scheme === "socks5h") {
    return httpsViaSocks(url, proxy, { headers, signal, timeoutMs, maxHops, rejectUnauthorized });
  }
  const agent = getProxyAgent(proxy, rejectUnauthorized);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(new Error(`timed out after ${timeoutMs}ms`)), timeoutMs);
  const onAbort = () => ctrl.abort(signal?.reason ?? new Error("aborted"));
  signal?.addEventListener("abort", onAbort);
  try {
    // undici fetch 自动解压 gzip/br、跟重定向（maxRedirections）；res.url 为落点。
    const res = await undiciFetch(String(url), {
      dispatcher: agent, headers: { ...headers }, signal: ctrl.signal,
      redirect: "follow", maxRedirections: maxHops,
    } as any);
    const buf = Buffer.from(await res.arrayBuffer());
    const text = decodeResponseBody(buf, res.headers.get("content-type"));
    return { status: res.status, ok: res.status >= 200 && res.status < 300, text, finalUrl: res.url || String(url) };
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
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