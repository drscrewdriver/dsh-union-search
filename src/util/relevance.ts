// 相关性守卫（0.17.0-rc.3 自 index.js 原样搬移，行为零变化）。
// 上游 5001357 + d019d04 终版判据，#112/#132 教训。
// 0.41.4（改动 2）：双向修正 —— 既不再误杀长中文查询（NTSTATUS 案例），
// 也不再放行服务端降级 SERP（EXIT 词典案例）。骨架（三条件）保持不变。

/** 相关性判定消费的最小结果形状（引擎 source 对象的投影）。 */
export interface RelevanceSource {
  title?: string | null;
  snippet?: string | null;
  url?: string | null;
  [key: string]: unknown;
}

// 中文疑问/填充二元组停用表（改动 2 · 防误杀）。
//
// 为什么需要：`ntstatus 0xE0000008 是什么东西` 这类口语查询会产出 `是什/什么/么东/东西`
// 四个**语义为零**的二元组。它们几乎不可能出现在任何结果标题里，却把分母撑大到 6，
// 于是 matched(2)/usable(6)=0.33 卡在旧的 0.5 门槛之下 —— 10 条真相关的 NTSTATUS 页面
// 被判成 0 结果（findings F4 误杀）。停用表只剔「问句外壳」，不动实词。
const FILLER_BIGRAMS = new Set([
  "是什", "什么", "么东", "东西", "怎么", "如何", "为什", "哪些", "哪个",
  "多少", "请问", "一下", "为么", "啥玩", "玩意", "么样", "怎样", "是否",
]);

/** 判断一个 token 是否为中文填充二元组（仅对纯中文 token 生效）。 */
function isFillerToken(token: string): boolean {
  return /^[\u4e00-\u9fff]{2}$/.test(token) && FILLER_BIGRAMS.has(token);
}

// Bing 在「查询无结果」时会返回一张完全无关的缓存 SERP（<li class="b_algo"> 照常存在，
// 但内容是别的查询/热门页的内容），直接返回等于把垃圾结果喂给模型（issue #38：YouTube、
// 法语微软文档、瑞士基金等都复现过）。这里用「查询 token 与结果文本是否重叠」识别这种页面。
// token 规则：CJK 取二元组（单字不入判据），拉丁/数字取长度 >=2 的词。
export function queryOverlapTokens(query: string): string[] {
  const tokens = new Set<string>();
  for (const run of String(query).match(/[\u4e00-\u9fff]+/g) ?? []) {
    // 单字（年/月/日/系/统）几乎出现在任何页面里，只保留二元组（上游 #112 教训）。
    if (run.length === 2) tokens.add(run);
    for (let i = 0; i + 1 < run.length; i++) tokens.add(run.slice(i, i + 2));
  }
  for (const word of String(query).toLowerCase().split(/[^a-z0-9]+/)) {
    if (word.length >= 2) tokens.add(word);
  }
  return [...tokens];
}

// 相关性守卫（上游 5001357 + d019d04 终版判据，#112/#132 教训）：一批结果与查询词面重叠
// 太少时判为空结果，交给统一回退链换下一个引擎。三条件同时成立才算相关：
//  ① 命中源数 ≥ 1/3（至少 1）——防单条杂鱼拖整批；② token 重叠度；③ 标题强命中比例。
//
// 0.41.4（改动 2）两处对称修正：
//  · ②放宽：填充二元组先剔除，命中率门槛 0.5 → 0.34（usable>=3 时），短查询仍走
//    `matched.size >= min(2, usable.length)`，不被比例判死。→ 修 NTSTATUS 误杀。
//  · ③收紧：标题强命中必须达到 usable 的 1/4（usable>=4 时）。降级 SERP 只命中首个
//    token（"exit"）的形态会因此被拦。→ 修 EXIT 词典放行。
export function looksRelevant(query: string, sources: RelevanceSource[]): boolean {
  const tokens = queryOverlapTokens(query);
  if (tokens.length === 0) return true; // 纯符号/单字查询无法判定，不拦截
  const strong = tokens.filter((t) => !/^\d+$/.test(t));
  // 改动 2 · 防误杀：先剔中文填充二元组；剔完为空则回退原集
  // （纯口语查询如「是什么东西」不能因为停用表被洗成 0 token 而失去判据）。
  const withoutFiller = strong.filter((t) => !isFillerToken(t));
  const usable = withoutFiller.length > 0 ? withoutFiller : strong.length > 0 ? strong : tokens;
  const titleStrong = usable.filter((t) => /[\u4e00-\u9fff]/.test(t) || t.length >= 4);
  const titleTokens = titleStrong.length > 0 ? titleStrong : usable;
  const matched = new Set<string>();
  const titleMatched = new Set<string>();
  let relevant = 0;
  for (const source of sources) {
    const title = String(source.title ?? "").toLowerCase();
    const hay = `${title} ${source.snippet ?? ""} ${source.url ?? ""}`.toLowerCase();
    const hits = usable.filter((t) => hay.includes(t.toLowerCase()));
    if (hits.length > 0) {
      relevant += 1;
      for (const hit of hits) matched.add(hit);
      for (const hit of titleTokens) {
        if (title.includes(hit.toLowerCase())) titleMatched.add(hit);
      }
    }
  }
  const enoughSources = relevant >= Math.max(1, Math.ceil(sources.length / 3));
  // 改动 2 · 防误杀：命中率门槛 0.5 → 0.34，两条分支取或。
  //
  // ⚠ 与 tasks T2.2 字面写法的一处**实测偏离**（已记入 findings F4 补注）：
  // 原文要求「比例分支仅在 usable.length>=3 时启用」。但填充词剔除后，NTSTATUS 样本的
  // usable 只剩 [ntstatus, 0xe0000008] 两个，命中 1 个 → min(2, 2)=2 过不了，
  // 而比例分支被长度门挡在外面 → 仍然误杀。所以比例分支**不设长度门**：
  // 短查询靠 matched.size 分支已经够宽（usable=1 时命中 1 个即过），不需要额外挡。
  const enoughTokens = matched.size >= Math.min(2, usable.length) || matched.size / usable.length >= 0.34;
  // 改动 2 · 防放行：标题强命中必须有**比例**下限（usable>=4 时），
  // 而不是「命中任意 1 个即可」——降级 SERP 正是只命中首个 token 的形态。
  const titleFloor = usable.length >= 4 ? Math.max(1, Math.ceil(usable.length * 0.25)) : 1;
  const enoughTitle = titleMatched.size >= titleFloor;
  return enoughSources && enoughTokens && enoughTitle;
}

// 引擎出口统一守卫（0.11.3）：非空但判无关的批次洗成空结果，交给回退链换下一个引擎；
// 洗空时附带清掉 content 等聚合提示（避免无关批次的聚合文案残留进工具输出）。
export function guardRelevance<T extends { sources?: RelevanceSource[] }>(query: string, result: T): T | { sources: never[]; truncated: boolean } {
  if (result?.sources && result.sources.length > 0 && !looksRelevant(query, result.sources)) {
    return { sources: [], truncated: false };
  }
  return result;
}
