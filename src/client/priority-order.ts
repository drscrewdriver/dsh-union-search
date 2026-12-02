// 0.24.6：回退优先级列表的展示分区。
// 背景（用户现场反馈）：禁用的引擎已经不进任何链路（web_search 回退 / Auto / advanced_search /
// multi_search / 引擎测试全都被 disabledEngines 剔除），但优先级列表里仍占着前排位置——
// 第 9 行「Screenshot Base (API KEY) · 已禁用」夹在可用引擎中间，看起来像还能用。
//
// 口径：**展示层稳定分区**（启用组在前、禁用组沉底），不是「把历史顺序丢掉重排」：
//   - 分区是稳定的，同组内相对顺序完全保留（用户手调过的顺序不丢）；
//   - ↑↓ 只在本组内换位，跨组边界不动（禁用项不能被顶上启用组；启用项不会被压到禁用组）；
//   - 落盘顺序与展示顺序同源（保存时写分区后的数组），避免「看得见的位置」和「存下去的位置」
//     两套真相；某个引擎重新启用后自然回到启用组（按它存下来的相对位置）。
// 纯函数，无 React/DOM：同一份源码既被 client bundle 消费，也出 tools/priority-order.mjs 给单测。

/** 稳定分区：启用的在前、禁用的沉底；未知/重复 id 原样保留（本函数不做归一化）。 */
export function partitionFallbackOrder(order: any, disabled: any = []): string[] {
  const list = Array.isArray(order) ? order.filter((id: any) => typeof id === "string" && id) : [];
  const off = new Set((Array.isArray(disabled) ? disabled : []).filter((id: any) => typeof id === "string" && id));
  const active: string[] = [];
  const parked: string[] = [];
  for (const id of list) {
    if (off.has(id)) parked.push(id);
    else active.push(id);
  }
  return active.concat(parked);
}

/**
 * 在展示顺序上换位一格：返回换位后的**完整顺序**（已分区）。
 * 越界、找不到、或换位对象在另一组（启用/禁用边界）时返回原顺序——保证沉底不被破坏。
 */
export function moveInPriorityOrder(order: any, engineId: string, delta: number, disabled: any = []): string[] {
  const view = partitionFallbackOrder(order, disabled);
  const from = view.indexOf(engineId);
  const to = from + (Number.isFinite(delta) ? Math.trunc(delta) : 0);
  if (from < 0 || to < 0 || to >= view.length) return view;
  const off = new Set((Array.isArray(disabled) ? disabled : []).filter((id: any) => typeof id === "string" && id));
  if (off.has(view[from]) !== off.has(view[to])) return view; // 跨组边界：不动
  const next = view.slice();
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}
