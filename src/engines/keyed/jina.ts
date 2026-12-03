// Jina Reader Search（0.35.0）：freemium，GET s.jina.ai/?q= + Bearer，无时间参数。
import { uniqueSources, JINA_URL } from "../common";

export async function searchJina(query, maxResults, apiKey, options, signal?) {
  if (!apiKey) throw new Error("Jina requires JINA_API_KEY (get one at https://jina.ai/reader)");
  const params = new URLSearchParams({ q: query });
  const response = await fetch(JINA_URL + "?" + params, {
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
      throw new Error("Jina API key is invalid (HTTP " + response.status + ") - update it in Settings > Plugins > Union Search");
    }
    const detail = await response.text().catch(() => "");
    throw new Error("Jina API error (HTTP " + response.status + "): " + detail.slice(0, 200));
  }
  const data = await response.json();
  const rows = Array.isArray(data?.data) ? data.data : Array.isArray(data?.results) ? data.results : [];
  const sources = rows
    .filter((row) => row?.url)
    .map((row) => ({
      url: String(row.url),
      ...(row.title ? { title: String(row.title) } : {}),
      ...(row.content || row.description ? { snippet: String(row.content ?? row.description).slice(0, 500) } : {}),
    }));
  return { sources: uniqueSources(sources, maxResults ?? 10), truncated: false };
}
