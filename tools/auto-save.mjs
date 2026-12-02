// src/client/auto-save.ts
const DEF_DEBOUNCE = 700;
const DEF_RETRIES = 2;
const DEF_BACKOFF = 800;
const DEF_MAX_BACKOFF = 8e3;
function isConflictCode(code) {
	return code === "settings-conflict" || code === "ERR_SETTINGS_CONFLICT";
}
function messageOf(error) {
	if (error === null || error === void 0) return "unknown error";
	if (typeof error === "string") return error;
	const message = error.message;
	return typeof message === "string" ? message : String(error);
}
function positive(value, fallback) {
	const n = Number(value);
	return Number.isFinite(n) && n >= 0 ? n : fallback;
}
function createAutoSave(options) {
	const ns = String(options?.ns ?? "");
	if (typeof options?.mutate !== "function") throw new TypeError("createAutoSave: mutate is required");
	const mutate = options.mutate;
	const describe = typeof options.describe === "function" ? options.describe : null;
	const debounceMs = positive(options.debounceMs, DEF_DEBOUNCE);
	const maxRetries = positive(options.maxRetries, DEF_RETRIES);
	const backoffMs = positive(options.backoffMs, DEF_BACKOFF);
	const maxBackoffMs = positive(options.maxBackoffMs, DEF_MAX_BACKOFF);
	const setTimer = typeof options.setTimer === "function" ? options.setTimer : (fn, ms) => globalThis.setTimeout(fn, ms);
	const clearTimer = typeof options.clearTimer === "function" ? options.clearTimer : (handle) => globalThis.clearTimeout(handle);
	let revision = typeof options.revision === "number" ? options.revision : null;
	let phase = "idle";
	let pending = /* @__PURE__ */ new Map();
	let timer = null;
	let inFlight = null;
	let attempt = 0;
	let conflictHits = 0;
	let disposed = false;
	function emit(extra) {
		if (typeof options.onState !== "function") return;
		const state = {
			phase,
			fields: [...pending.keys()],
			revision,
			...extra ?? {}
		};
		try {
			options.onState(state);
		} catch {}
	}
	function setPhase(next, extra) {
		phase = next;
		emit(extra);
	}
	function cancelTimer() {
		if (timer !== null) {
			clearTimer(timer);
			timer = null;
		}
	}
	function schedule(ms) {
		cancelTimer();
		timer = setTimer(() => {
			timer = null;
			flush();
		}, ms);
	}
	function restore(entries) {
		for (const [field, ops] of entries) if (!pending.has(field)) pending.set(field, ops);
	}
	async function refreshRevision() {
		if (describe === null) return null;
		try {
			const fresh = await describe();
			return typeof fresh === "number" && Number.isFinite(fresh) ? fresh : null;
		} catch {
			return null;
		}
	}
	/** 入队一个字段的 ops；同字段再次入队即覆盖（字段合并的最小单位） */
	function push(field, ops) {
		if (disposed) return;
		const key = String(field);
		const list = Array.isArray(ops) ? ops.filter((op) => op !== null && op !== void 0) : [];
		if (list.length === 0) pending.delete(key);
		else pending.set(key, list);
		if (pending.size === 0) {
			cancelTimer();
			if (phase !== "saving") setPhase("idle");
			return;
		}
		if (inFlight !== null) {
			setPhase("pending");
			return;
		}
		setPhase("pending");
		schedule(debounceMs);
	}
	async function flush() {
		if (disposed) return {
			ok: false,
			code: "disposed"
		};
		if (inFlight !== null) return inFlight;
		if (pending.size === 0) return {
			ok: true,
			code: "noop",
			revision
		};
		cancelTimer();
		const entries = [...pending.entries()];
		const fields = entries.map(([field]) => field);
		const ops = entries.flatMap(([, list]) => list);
		pending = /* @__PURE__ */ new Map();
		const job = (async () => {
			setPhase("saving", { fields });
			let result;
			try {
				const payload = {
					ns,
					ops
				};
				if (revision !== null) payload.expectedRevision = revision;
				result = await mutate(payload);
			} catch (error) {
				result = {
					ok: false,
					code: "network",
					message: messageOf(error)
				};
			}
			inFlight = null;
			if (result && result.ok) {
				const next = result.value && typeof result.value.revision === "number" ? result.value.revision : null;
				revision = next !== null ? next : revision === null ? null : revision + 1;
				attempt = 0;
				conflictHits = 0;
				try {
					options.onSaved?.({
						fields,
						revision
					});
				} catch {}
				if (pending.size > 0) {
					setPhase("pending");
					schedule(debounceMs);
				} else setPhase("saved", { fields });
				return {
					ok: true,
					revision
				};
			}
			const code = String(result && result.code || "error");
			const message = result && result.message !== void 0 ? messageOf(result.message) : void 0;
			restore(entries);
			if (isConflictCode(code) || result && result.conflict === true) {
				if (conflictHits === 0) {
					conflictHits += 1;
					const fresh = await refreshRevision();
					if (fresh !== null) revision = fresh;
					setPhase("pending", {
						fields,
						code: "settings-conflict",
						message
					});
					return flush();
				}
				pending = /* @__PURE__ */ new Map();
				setPhase("conflict", {
					fields,
					code: "settings-conflict",
					message
				});
				try {
					options.onConflict?.({
						fields,
						code: "settings-conflict",
						message,
						revision
					});
				} catch {}
				return {
					ok: false,
					code: "settings-conflict",
					message,
					conflict: true,
					revision
				};
			}
			attempt += 1;
			if (attempt <= maxRetries) {
				const retryInMs = Math.min(maxBackoffMs, backoffMs * Math.pow(2, attempt - 1));
				setPhase("pending", {
					fields,
					code,
					message,
					retryInMs
				});
				schedule(retryInMs);
				return {
					ok: false,
					code,
					message,
					retryInMs
				};
			}
			setPhase("error", {
				fields,
				code,
				message
			});
			return {
				ok: false,
				code,
				message
			};
		})();
		inFlight = job;
		return job;
	}
	return {
		push,
		flush,
		/** 手动重试（失败态 / 冲突后用户点「重试」） */
		retry() {
			attempt = 0;
			conflictHits = 0;
			return flush();
		},
		setRevision(next) {
			if (typeof next === "number" && Number.isFinite(next)) revision = next;
			else if (next === null) revision = null;
		},
		getRevision: () => revision,
		getPhase: () => phase,
		pendingFields: () => [...pending.keys()],
		pendingCount: () => pending.size,
		getState: () => ({
			phase,
			fields: [...pending.keys()],
			revision
		}),
		/** load() 后清空（远端值已经进表单，队列里的东西全部作废） */
		reset() {
			cancelTimer();
			pending = /* @__PURE__ */ new Map();
			attempt = 0;
			conflictHits = 0;
			if (!disposed) setPhase("idle");
		},
		dispose() {
			disposed = true;
			cancelTimer();
			pending = /* @__PURE__ */ new Map();
			inFlight = null;
		}
	};
}
/** 供 UI 用的四态标签键（文案在 ui.ts 的 COPY 里，键名与此一致） */
const SYNC_PHASE_KEYS = {
	idle: "syncIdle",
	pending: "syncPending",
	saving: "syncSaving",
	saved: "syncSaved",
	conflict: "syncConflict",
	error: "syncError"
};

export { SYNC_PHASE_KEYS, createAutoSave };