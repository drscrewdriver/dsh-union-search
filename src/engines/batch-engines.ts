// 批量启用/禁用的纯计算（0.24.1 · host/client 同源，client 半直接 import）。
//
// 抽出来的理由：批量动作原来内联在 React setState updater 里，护栏（保留至少一个启用）
// 与「有没有发生变更」的判断混在副作用里，既难单测，也难在「算完立刻落盘」的流程里复用。
// 这里只做无副作用计算，落盘（persist）留在调用方。
//
// 语义（与 feature.2 一致，勿改）：
//   · 启用：把命中集从 disabledEngines 里移除；
//   · 禁用：把命中集里仍启用的逐个追加进 disabledEngines；但全局启用数将被清零时跳过，
//     保证任何时候至少留一个启用引擎（skipped 计数用于 UI 提示）；
//   · changed=false 表示命中集已经是目标状态（UI 显示「无变更」而不是静默落盘）。

export interface BatchToggleResult {
  nextDisabled: string[];
  skipped: number;
  changed: boolean;
}

/**
 * @param currentDisabled 当前 disabledEngines（原样，不修改）
 * @param hits 当前筛选命中的引擎 id（调用方已剔除 auto/multi）
 * @param allEngineIds 全部可选引擎 id（调用方已剔除 auto/multi），用于全局启用数护栏
 * @param wantEnabled true=批量启用，false=批量禁用
 */
export function computeBatchToggle(
  currentDisabled: string[],
  hits: string[],
  allEngineIds: string[],
  wantEnabled: boolean,
): BatchToggleResult {
  const prev = Array.isArray(currentDisabled) ? currentDisabled : [];
  const hitSet = new Set(Array.isArray(hits) ? hits : []);
  const hitList = (Array.isArray(hits) ? hits : []).filter((id) => hitSet.has(id));
  if (hitList.length === 0) return { nextDisabled: [...prev], skipped: 0, changed: false };

  if (wantEnabled) {
    const next = prev.filter((id) => !hitSet.has(id));
    return { nextDisabled: next, skipped: 0, changed: next.length !== prev.length };
  }

  // 禁用：命中集之外仍启用的引擎数 —— 它是「是否会清零」的唯一判据
  const all = Array.isArray(allEngineIds) ? allEngineIds : [];
  const enabledOutsideHits = all.filter((id) => !prev.includes(id) && !hitSet.has(id)).length;
  const next = [...prev];
  let skipped = 0;
  for (const id of hitList) {
    if (prev.includes(id)) continue; // 已禁用，不需要再动
    if (enabledOutsideHits + skipped === 0) {
      skipped += 1; // 再禁就一个不剩了：保留这个
      continue;
    }
    next.push(id);
  }
  return { nextDisabled: next, skipped, changed: next.length !== prev.length };
}
