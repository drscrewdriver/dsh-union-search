// Specstream（0.32.0）：付费，显式专用；GET + Bearer，无时间参数。
import { uniqueSources, SPECSTREAM_URL } from "../common";

export async function searchSpecstream(query, maxResults, apiKey, options, signal?) {
  if (!apiKey) throw new Error("Specstream requires SPECSTREAM_API_KEY (get one at https://specstream.ai)");
  const params = new URLSearchParams({
    q: query,
    num: String(Math.min(Math.max(maxResults ?? 10, 1), 20)),
  });
  const response = await fetch(SPECSTREAM_URL + "?" + params, {
    method: "GET",
    redirect: "error",
    headers: {
      authorization: "Bearer " + apiKey,
      accept: "application/json",
      "user-agent": "deepseek-harness/union-search",
    },
    signal: AbortSignal.any([...(signal !== undefined ? [signal] : []), AbortSignal.timeout(15000)]),
  });
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new Error("Specstream API key is invalid (HTTP " + response.status + ") - update it in Settings > Plugins > Union Search");
    }
    const detail = await response.text().catch(() => "");
    throw new Error("Specstream API error (HTTP " + response.status + "): " + detail.slice(0, 200));
  }
  const data = await response.json();
  const rows = Array.isArray(data?.results) ? data.results : Array.isArray(data?.data) ? data.data : [];
  const sources = rows
    .filter((row) => row && (row.url || row.link))
    .map((row) => ({
      url: String(row.url ?? row.link),
      ...(row.title ? { title: String(row.title) } : {}),
      ...(row.snippet || row.content ? { snippet: String(row.snippet ?? row.content) } : {}),
    }));
  return { sources: uniqueSources(sources, maxResults ?? 10), truncated: false };
}
