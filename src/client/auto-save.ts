/**
 * 即改即存 + 乐观锁（G2 · 0.24.3）——纯逻辑，无 React / DOM 依赖。
 *
 * 为什么不直接把整张表单写一遍：设置页的旧保存是「一把梭」ops 全量覆盖，两个窗口
 * 各改一个字段时后写方会把对方的字段一起写回旧值（覆盖丢失）。这里改成**按字段**
 * 排队：每个字段只保留最后一次写入（同字段后写覆盖先写），不同字段各自独立提交，
 * 所以两窗口改不同字段互不覆盖。
 *
 * 提交带上 `expectedRevision`（describe 拿到的 revision）实现乐观锁：
 *  - 命中冲突（宿主返回 settings-conflict）→ 重新 describe 取新 revision，重试一次；
 *  - 二次冲突 → 判定为真实竞争，清空队列并回调 onConflict（UI 回滚成远端值）；
 *  - 其它失败（网络/5xx）→ 指数退避重试，超过 maxRetries 转 error，保留队列等手动重试。
 *
 * 计时器可注入（setTimer/clearTimer），单测用假计时器即可逐条验证去抖与退避。
 */

export type SyncPhase = "idle" | "pending" | "saving" | "saved" | "conflict" | "error";

export interface AutoSaveState {
  phase: SyncPhase;
  fields: string[];
  code?: string;
  message?: string;
  revision?: number | null;
  retryInMs?: number;
}

export interface MutatePayload {
  ns: string;
  ops: any[];
  expectedRevision?: number;
}

export interface AutoSaveOptions {
  ns: string;
  /** 提交入口：通常是 bridgeMutate；返回值须形如 { ok, code, message, value } */
  mutate: (payload: MutatePayload) => Promise<any>;
  /** 冲突后取新 revision（通常是 bridgeDescribe → view.revision） */
  describe?: () => Promise<number | null | undefined>;
  revision?: number | null;
  debounceMs?: number;
  /** 非冲突失败的最大自动重试次数（默认 2） */
  maxRetries?: number;
  backoffMs?: number;
  maxBackoffMs?: number;
  setTimer?: (fn: () => void, ms: number) => any;
  clearTimer?: (handle: any) => void;
  onState?: (state: AutoSaveState) => void;
  onSaved?: (info: { fields: string[]; revision: number | null }) => void;
  /** 二次冲突（真实竞争）：UI 应把值回滚成远端值 */
  onConflict?: (info: { fields: string[]; code: string; message?: string; revision: number | null }) => void;
}

export interface AutoSaveResult {
  ok: boolean;
  code?: string;
  message?: string;
  conflict?: boolean;
  revision?: number | null;
  retryInMs?: number;
}

const DEF_DEBOUNCE = 700;
const DEF_RETRIES = 2;
const DEF_BACKOFF = 800;
const DEF_MAX_BACKOFF = 8000;

function isConflictCode(code: unknown): boolean {
  return code === "settings-conflict" || code === "ERR_SETTINGS_CONFLICT";
}

function messageOf(error: unknown): string {
  if (error === null || error === undefined) return "unknown error";
  if (typeof error === "string") return error;
  const message = (error as { message?: unknown }).message;
  return typeof message === "string" ? message : String(error);
}

function positive(value: unknown, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

export function createAutoSave(options: AutoSaveOptions) {
  const ns = String(options?.ns ?? "");
  if (typeof options?.mutate !== "function") throw new TypeError("createAutoSave: mutate is required");
  const mutate = options.mutate;
  const describe = typeof options.describe === "function" ? options.describe : null;
  const debounceMs = positive(options.debounceMs, DEF_DEBOUNCE);
  const maxRetries = positive(options.maxRetries, DEF_RETRIES);
  const backoffMs = positive(options.backoffMs, DEF_BACKOFF);
  const maxBackoffMs = positive(options.maxBackoffMs, DEF_MAX_BACKOFF);
  const setTimer =
    typeof options.setTimer === "function"
      ? options.setTimer
      : (fn: () => void, ms: number) => globalThis.setTimeout(fn, ms) as any;
  const clearTimer =
    typeof options.clearTimer === "function"
      ? options.clearTimer
      : (handle: any) => globalThis.clearTimeout(handle);

  let revision: number | null = typeof options.revision === "number" ? options.revision : null;
  let phase: SyncPhase = "idle";
  let pending = new Map<string, any[]>();
  let timer: any = null;
  let inFlight: Promise<AutoSaveResult> | null = null;
  let attempt = 0;
  let conflictHits = 0;
  let disposed = false;

  function emit(extra?: Partial<AutoSaveState>) {
    if (typeof options.onState !== "function") return;
    const state: AutoSaveState = {
      phase,
      fields: [...pending.keys()],
      revision,
      ...(extra ?? {}),
    };
    try {
      options.onState(state);
    } catch {
      /* 观察者抛错不得影响提交 */
    }
  }

  function setPhase(next: SyncPhase, extra?: Partial<AutoSaveState>) {
    phase = next;
    emit(extra);
  }

  function cancelTimer() {
    if (timer !== null) {
      clearTimer(timer);
      timer = null;
    }
  }

  function schedule(ms: number) {
    cancelTimer();
    timer = setTimer(() => {
      timer = null;
      void flush();
    }, ms);
  }

  function restore(entries: Array<[string, any[]]>) {
    // 提交期间用户又改了同一字段时，以新队列为准（后写覆盖先写）
    for (const [field, ops] of entries) {
      if (!pending.has(field)) pending.set(field, ops);
    }
  }

  async function refreshRevision(): Promise<number | null> {
    if (describe === null) return null;
    try {
      const fresh = await describe();
      return typeof fresh === "number" && Number.isFinite(fresh) ? fresh : null;
    } catch {
      return null;
    }
  }

  /** 入队一个字段的 ops；同字段再次入队即覆盖（字段合并的最小单位） */
  function push(field: string, ops: any[]) {
    if (disposed) return;
    const key = String(field);
    const list = Array.isArray(ops) ? ops.filter((op) => op !== null && op !== undefined) : [];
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

  async function flush(): Promise<AutoSaveResult> {
    if (disposed) return { ok: false, code: "disposed" };
    if (inFlight !== null) return inFlight;
    if (pending.size === 0) return { ok: true, code: "noop", revision };
    cancelTimer();
    const entries = [...pending.entries()];
    const fields = entries.map(([field]) => field);
    const ops = entries.flatMap(([, list]) => list);
    pending = new Map();
    const job = (async (): Promise<AutoSaveResult> => {
      setPhase("saving", { fields });
      let result: any;
      try {
        const payload: MutatePayload = { ns, ops };
        if (revision !== null) payload.expectedRevision = revision;
        result = await mutate(payload);
      } catch (error) {
        result = { ok: false, code: "network", message: messageOf(error) };
      }
      inFlight = null;
      if (result && result.ok) {
        const next = result.value && typeof result.value.revision === "number" ? result.value.revision : null;
        revision = next !== null ? next : revision === null ? null : revision + 1;
        attempt = 0;
        conflictHits = 0;
        try {
          options.onSaved?.({ fields, revision });
        } catch {
          /* ignore */
        }
        if (pending.size > 0) {
          setPhase("pending");
          schedule(debounceMs);
        } else {
          setPhase("saved", { fields });
        }
        return { ok: true, revision };
      }
      const code = String((result && result.code) || "error");
      const message = result && result.message !== undefined ? messageOf(result.message) : undefined;
      restore(entries);
      if (isConflictCode(code) || (result && result.conflict === true)) {
        if (conflictHits === 0) {
          conflictHits += 1;
          const fresh = await refreshRevision();
          if (fresh !== null) revision = fresh;
          setPhase("pending", { fields, code: "settings-conflict", message });
          return flush();
        }
        pending = new Map();
        setPhase("conflict", { fields, code: "settings-conflict", message });
        try {
          options.onConflict?.({ fields, code: "settings-conflict", message, revision });
        } catch {
          /* ignore */
        }
        return { ok: false, code: "settings-conflict", message, conflict: true, revision };
      }
      attempt += 1;
      if (attempt <= maxRetries) {
        const retryInMs = Math.min(maxBackoffMs, backoffMs * Math.pow(2, attempt - 1));
        setPhase("pending", { fields, code, message, retryInMs });
        schedule(retryInMs);
        return { ok: false, code, message, retryInMs };
      }
      setPhase("error", { fields, code, message });
      return { ok: false, code, message };
    })();
    inFlight = job;
    return job;
  }

  return {
    push,
    flush,
    /** 手动重试（失败态 / 冲突后用户点「重试」） */
    retry(): Promise<AutoSaveResult> {
      attempt = 0;
      conflictHits = 0;
      return flush();
    },
    setRevision(next: number | null) {
      if (typeof next === "number" && Number.isFinite(next)) revision = next;
      else if (next === null) revision = null;
    },
    getRevision: () => revision,
    getPhase: () => phase,
    pendingFields: () => [...pending.keys()],
    pendingCount: () => pending.size,
    getState: (): AutoSaveState => ({ phase, fields: [...pending.keys()], revision }),
    /** load() 后清空（远端值已经进表单，队列里的东西全部作废） */
    reset() {
      cancelTimer();
      pending = new Map();
      attempt = 0;
      conflictHits = 0;
      if (!disposed) setPhase("idle");
    },
    dispose() {
      disposed = true;
      cancelTimer();
      pending = new Map();
      inFlight = null;
    },
  };
}

export type AutoSave = ReturnType<typeof createAutoSave>;

/** 供 UI 用的四态标签键（文案在 ui.ts 的 COPY 里，键名与此一致） */
export const SYNC_PHASE_KEYS: Record<SyncPhase, string> = {
  idle: "syncIdle",
  pending: "syncPending",
  saving: "syncSaving",
  saved: "syncSaved",
  conflict: "syncConflict",
  error: "syncError",
};
