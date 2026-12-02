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
* 0.24.7：把一行拖到任意位置（大段上/下移），返回**已分区的完整顺序**。
* - engineId / targetId 任一不在展示序，或拖到自己 → 返回分区后的原顺序（内容等价）；
* - 跨「启用 / 禁用」分区 → 原顺序返回（不夹边：静默夹边会被当成 bug，且会顶掉 0.24.6 的沉底不变量）；
* - before=true 落在目标行之前，false 落在之后；同组内取出再插入，任意距离。
*/
function reorderPriorityOrder(order, engineId, targetId, disabled = [], before = true) {
	const view = partitionFallbackOrder(order, disabled);
	const from = view.indexOf(engineId);
	const to = view.indexOf(targetId);
	if (from < 0 || to < 0 || engineId === targetId) return view;
	const off = new Set((Array.isArray(disabled) ? disabled : []).filter((id) => typeof id === "string" && id));
	if (off.has(engineId) !== off.has(targetId)) return view;
	const rest = view.slice();
	rest.splice(from, 1);
	let insertAt = to + (from < to ? -1 : 0) + (before ? 0 : 1);
	if (insertAt < 0) insertAt = 0;
	if (insertAt > rest.length) insertAt = rest.length;
	rest.splice(insertAt, 0, engineId);
	return rest;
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

export { moveInPriorityOrder, partitionFallbackOrder, reorderPriorityOrder };