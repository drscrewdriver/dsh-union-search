// DeepSeek tools 联网引擎（rc.5 逐字搬移）
// AUTO-EXTRACT rc.5：正文自 src/index.js 逐字搬移，除加 export 外未改动。
import { uniqueSources } from "../common";

export const DEEPSEEK_TOOLS_DEFAULT_ENDPOINT = "https://api.deepseek.com/v1/tools/search";
export function resolveDeepSeekToolsEndpoint(baseUrl) {
  const raw = String(baseUrl ?? "").trim();
  if (!raw) return DEEPSEEK_TOOLS_DEFAULT_ENDPOINT;
  let u;
  try {
    u = new URL(raw);
  } catch {
    return DEEPSEEK_TOOLS_DEFAULT_ENDPOINT;
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") return DEEPSEEK_TOOLS_DEFAULT_ENDPOINT;
  const p = u.pathname.replace(/\/+$/, "");
  if (/\/tools\/search$/.test(p) || /\/v\d+\/search$/.test(p)) {
    u.pathname = p;
    u.search = "";
    u.hash = "";
    return u.toString();
  }
  u.pathname = /\/v\d+$/.test(p) ? `${p}/tools/search` : `${p}/v1/tools/search`;
  u.search = "";
  u.hash = "";
  return u.toString();
}

// 0.41.94：文本与图片搜索共用的请求层 —— 35s 超时 + 外部 signal、redirect:error、
// Bearer 鉴权、统一的 401/403 文案与带 detail 的非 2xx 包装。
async function postDeepSeekSearch(label, body, apiKey, signal, baseUrl) {
  const endpoint = resolveDeepSeekToolsEndpoint(baseUrl);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 35000);
  const onAbort = () => controller.abort();
  signal?.addEventListener("abort", onAbort);
  let response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      redirect: "error",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${apiKey}`,
        "user-agent": "deepseek-harness/union-search",
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new Error(`DeepSeek ${label} request failed (${endpoint}): ${error?.message ?? String(error)}`);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    if (response.status === 401 || response.status === 403) {
      throw new Error(`DeepSeek API key is invalid (HTTP ${response.status}) - update it in Settings > Plugins > Union Search`);
    }
    throw new Error(`DeepSeek ${label} API error (HTTP ${response.status}): ${detail.slice(0, 200)}`);
  }
  return response.json();
}

export async function searchDeepSeekTools(query, maxResults, apiKey, signal, baseUrl) {
  if (!apiKey) throw new Error("DeepSeek tools search requires DEEPSEEK_API_KEY");
  // 0.41.94：官方字段是 count（上限 20），旧的 max_results 会被静默忽略。
  const count = Math.min(Math.max(maxResults ?? 10, 1), 20);
  const body = { type: "text", query, count };
  const data = await postDeepSeekSearch("search", body, apiKey, signal, baseUrl);
  const sources: any[] = (Array.isArray(data.results) ? data.results : [])
    .filter((r) => r && r.url)
    .map((r) => {
      const snippet = r.summary ?? r.snippet; // 官方字段名两说（竞品描述 summary，实际报文见 snippet），都取不硬编码
      const out: any = {
        url: String(r.url),
        ...(r.title ? { title: String(r.title) } : {}),
        ...(snippet ? { snippet: String(snippet).slice(0, 300) } : {}),
        ...(r.date ? { publishedAt: String(r.date) } : {}),
      };
      // rerank_score（0-3）/ authority（-1-4）透传：服务端已算好，缺失时不写入该键（不造假值）
      if (typeof r.rerank_score === "number") out.score = r.rerank_score;
      if (typeof r.authority === "number") out.authority = r.authority;
      return out;
    });
  return { sources: uniqueSources(sources, count), truncated: false };
}

const DEEPSEEK_IMAGE_MAX_URL_LENGTH = 8192;
const DEEPSEEK_IMAGE_MAX_BASE64_BYTES = 32 * 1024 * 1024;

function parseDeepSeekImageRegion(region) {
  if (typeof region !== "string") throw new Error("region must be a string: xMin,yMin,xMax,yMax");
  const parts = region.split(",").map((s) => s.trim());
  if (parts.length !== 4 || parts.some((p) => p === "")) {
    throw new Error("region must be four comma-separated numbers: xMin,yMin,xMax,yMax");
  }
  const nums = parts.map(Number);
  if (nums.some((n) => !Number.isFinite(n))) {
    throw new Error("region must be four finite numbers: xMin,yMin,xMax,yMax");
  }
  const [xMin, yMin, xMax, yMax] = nums;
  if (nums.some((n) => n < 0 || n > 1)) throw new Error("region values must be within [0,1]");
  if (!(xMax > xMin) || !(yMax > yMin)) throw new Error("region requires xMax > xMin and yMax > yMin");
  return { x_min: xMin, y_min: yMin, x_max: xMax, y_max: yMax };
}

function buildDeepSeekImageBody(input, count) {
  const opts = input ?? {};
  const hasUrl = opts.imageUrl !== undefined && opts.imageUrl !== null;
  const hasBase64 = opts.imageBase64 !== undefined && opts.imageBase64 !== null;

  if (!hasUrl && !hasBase64) {
    if (opts.region !== undefined && opts.region !== null) {
      throw new Error("region is only supported for image_to_image search");
    }
    const query = typeof opts.query === "string" ? opts.query.trim() : "";
    if (!query) throw new Error("DeepSeek text_to_image search requires a non-empty query");
    return { type: "text_to_image", query, count };
  }

  if (hasUrl && hasBase64) throw new Error("Provide either imageUrl or imageBase64, not both");
  const image: any = {};
  if (hasUrl) {
    if (typeof opts.imageUrl !== "string") throw new Error("imageUrl must be a string");
    const raw = opts.imageUrl.trim();
    if (raw.length === 0) throw new Error("imageUrl must not be empty");
    if (raw.length > DEEPSEEK_IMAGE_MAX_URL_LENGTH) {
      throw new Error(`imageUrl must be at most ${DEEPSEEK_IMAGE_MAX_URL_LENGTH} characters`);
    }
    let parsed;
    try {
      parsed = new URL(raw);
    } catch {
      throw new Error("imageUrl must be a valid http(s) URL");
    }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") throw new Error("imageUrl must use http or https");
    if (!parsed.host) throw new Error("imageUrl must include a host");
    if (parsed.username || parsed.password) throw new Error("imageUrl must not contain credentials");
    image.url = raw;
  } else {
    if (typeof opts.imageBase64 !== "string") throw new Error("imageBase64 must be a string");
    const raw = opts.imageBase64.trim();
    if (raw.length === 0) throw new Error("imageBase64 must not be empty");
    if (/^data:/i.test(raw)) {
      throw new Error("imageBase64 must be raw base64 without the data: URL prefix");
    }
    if (raw.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(raw)) {
      throw new Error("imageBase64 is not valid base64");
    }
    const bytes = Buffer.from(raw, "base64");
    if (bytes.length === 0) throw new Error("imageBase64 decoded to empty data");
    if (bytes.length > DEEPSEEK_IMAGE_MAX_BASE64_BYTES) {
      throw new Error(`imageBase64 decoded size exceeds ${DEEPSEEK_IMAGE_MAX_BASE64_BYTES} bytes (32MiB)`);
    }
    image.base64 = raw;
  }
  if (opts.region !== undefined && opts.region !== null) {
    image.region = parseDeepSeekImageRegion(opts.region);
  }
  const query = typeof opts.query === "string" ? opts.query.trim() : "";
  const body: any = { type: "image_to_image", image, count };
  if (query) body.query = query;
  return body;
}

// 0.41.94：DeepSeek 官方图片搜索（text_to_image / image_to_image）。
// 显式专用、按成功请求计费 —— 校验在发请求前完成，非法输入不会产生网络调用。
export async function searchDeepSeekImage(input, apiKey, signal?, baseUrl?) {
  if (!apiKey) throw new Error("DeepSeek image search requires DEEPSEEK_API_KEY");
  const opts: any = input ?? {};
  const requested = typeof opts.maxResults === "number" && Number.isFinite(opts.maxResults) ? Math.floor(opts.maxResults) : 10;
  const count = Math.min(Math.max(requested, 1), 50);
  const body = buildDeepSeekImageBody(opts, count);
  const data = await postDeepSeekSearch("image search", body, apiKey, signal, baseUrl);
  const rows = Array.isArray(data?.results) ? data.results : [];
  const sources: any[] = rows
    .filter((r) => r && r.url)
    .map((r) => {
      const snippet = r.summary ?? r.snippet;
      const out: any = {
        url: String(r.url),
        ...(r.title ? { title: String(r.title) } : {}),
        ...(snippet ? { snippet: String(snippet).slice(0, 300) } : {}),
        ...(r.date ? { publishedAt: String(r.date) } : {}),
      };
      if (typeof r.rerank_score === "number") out.score = r.rerank_score;
      if (typeof r.authority === "number") out.authority = r.authority;
      if (r.image && typeof r.image === "object") {
        const image: any = {};
        if (r.image.url) image.url = String(r.image.url);
        if (r.image.thumbnail_url) image.thumbnailUrl = String(r.image.thumbnail_url);
        if (r.image.image_alt) image.alt = String(r.image.image_alt);
        if (r.image.originurl) image.originUrl = String(r.image.originurl);
        if (Object.keys(image).length > 0) out.image = image;
      }
      return out;
    });
  return { sources: uniqueSources(sources, count), truncated: false };
}

// 阿里云百炼 EnhancedSearch MCP (search_pro)
// key = DASHSCOPE_API_KEY
