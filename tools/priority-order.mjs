// src/client/priority-order.ts
/** 稳定分区：启用的在前、禁用的沉底；未知/重复 id 原样保留（本函数不做归一化）。 */
function partitionFallbackOrder(order, disabled = []) {
	const list = Array.isArray(order) ? order.filter((id) => typeof id === "string" && id) : [];
	const off = new Set((Array.isArray(disabled) ? disabled : []).filter((id) => typeof id === "string" && id));
	const active = [];
	const parked = [];
	for (const id of list) if (off.has(id)) parked.push(id);
	else active.push(id);
	return active.concat(parked);
}
/**
* 在展示顺序上换位一格：返回换位后的**完整顺序**（已分区）。
* 越界、找不到、或换位对象在另一组（启用/禁用边界）时返回原顺序——保证沉底不被破坏。
*/
function moveInPriorityOrder(order, engineId, delta, disabled = []) {
	const view = partitionFallbackOrder(order, disabled);
	const from = view.indexOf(engineId);
	const to = from + (Number.isFinite(delta) ? Math.trunc(delta) : 0);
	if (from < 0 || to < 0 || to >= view.length) return view;
	const off = new Set((Array.isArray(disabled) ? disabled : []).filter((id) => typeof id === "string" && id));
	if (off.has(view[from]) !== off.has(view[to])) return view;
	const next = view.slice();
	[next[from], next[to]] = [next[to], next[from]];
	return next;
}

export { moveInPriorityOrder, partitionFallbackOrder };