// Degoog 自建聚合器（0.25.0）：免 key，需自建实例池。
// 仿 searxng.ts 的实例池范式：逐实例失败换下一个、实例级冷却；全部失败才抛。
// 无实例配置 = 不可用（调用方跳过，不失败、不进冷却）——见 src/index.ts 的 dispatch 前置判断。
import { uniqueSources } from "../common";

const INSTANCE_COOLDOWN_MS = 120_000;
const instanceCooldowns = new Map<string, number>();

const TIME_MAP: Record<string, string> = { day: "day", week: "week", month: "month", year: "year" };

/** 实例地址规范化：`https://host` 与 `https://host/api` 都归一到 `https://host/api/search`。 */
export function normalizeDegoogBase(raw: string): string | null {
  if (!raw || !String(raw).trim()) return null;
  let base = String(raw).trim().replace(/\s+/g, "");
  if (!/^https?:\/\//i.test(base)) base = "https://" + base;
  try {
    const url = new URL(base);
    let pathname = url.pathname.replace(/\/+$/, "");
    pathname = pathname.replace(/\/search$/i, "");
    if (pathname.replace(/\/+$/, "").endsWith("/api")) {
      pathname = pathname.replace(/\/api$/i, "") + "/api/search";
    } else {
      pathname = pathname + "/api/search";
    }
    url.pathname = pathname;
    url.search = "";
    url.hash = "";
    return url.toString().replace(/\/+$/, "");
  } catch {
    return null;
  }
}

export function resolveDegoogInstances(options): string[] {
  const list: any[] = Array.isArray(options?.degoogInstances) ? options.degoogInstances : [];
  const out: string[] = [];
  for (const raw of list) {
    const base = normalizeDegoogBase(raw);
    if (base && !out.includes(base)) out.push(base);
  }
  return out;
}

const isCooling = (base: string) => {
  const until = instanceCooldowns.get(base);
  if (until === undefined) return false;
  if (until > Date.now()) return true;
  instanceCooldowns.delete(base);
  return false;
};
const cool = (base: string) => instanceCooldowns.set(base, Date.now() + INSTANCE_COOLDOWN_MS);

export async function searchDegoog(query, maxResults, options, signal?) {
  const instances = resolveDegoogInstances(options);
  if (instances.length === 0) {
    throw new Error("Degoog: no instances configured - add a self-hosted instance in Settings > Union Search (degoogInstances)");
  }
  const errors: string[] = [];
  for (const base of instances) {
    if (isCooling(base)) {
      errors.push(base + ": cooling down after a recent failure");
      continue;
    }
    try {
      const params = new URLSearchParams({ q: query, type: "web" });
      const timeRange = options?.timeRange;
      if (timeRange && TIME_MAP[timeRange]) params.set("time_range", TIME_MAP[timeRange]);
      const response = await fetch(base + "?" + params, {
        method: "GET",
        redirect: "error",
        headers: { accept: "application/json", "user-agent": "deepseek-harness/union-search" },
        signal: AbortSignal.any([...(signal !== undefined ? [signal] : []), AbortSignal.timeout(15000)]),
      });
      if (!response.ok) {
        cool(base);
        errors.push(base + ": HTTP " + response.status);
        continue;
      }
      const data = await response.json();
      const rows = Array.isArray(data?.results) ? data.results : Array.isArray(data?.data) ? data.data : [];
      const sources = rows
        .filter((row) => row && (row.url || row.link))
        .map((row) => ({
          url: String(row.url ?? row.link),
          ...(row.title ? { title: String(row.title) } : {}),
          ...(row.content || row.snippet ? { snippet: String(row.content ?? row.snippet) } : {}),
        }));
      if (sources.length === 0) {
        errors.push(base + ": 0 results");
        continue;
      }
      return { sources: uniqueSources(sources, maxResults ?? 10), truncated: false };
    } catch (error) {
      if (signal?.aborted) throw error;
      cool(base);
      errors.push(base + ": " + (error instanceof Error ? error.message : String(error)));
    }
  }
  throw new Error("all degoog instances failed: " + errors.join(", ").slice(0, 300));
}
