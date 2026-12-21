/**
 * src/client/slot-order-panel.ts — 设置页「类型 × 地区 默认顺序」面板（0.41.85 · R8 / task_8.5）。
 *
 * 与引擎卡片的 TagFilterBar（展示筛选）刻意分开：这里改的是 `preferredSources` 运行时配置——
 * 每个 (slot, network) 格内引擎的默认尝试顺序；候选池本身仍由 ENGINE_TAGS × PREFERRED_SOURCES 决定，
 * 面板只能重排池内引擎，不能把引擎塞进别的格（跨格由 selection.ts 的纯函数再次过滤，不信任前端）。
 */

import * as react from "react";
import { SLOT_ORDER, type Slot, type NetworkTag } from "../engines/tags";
import { effectiveCellCandidates, defaultCellCandidates } from "../engines/selection";

const ZH: Record<string, string> = {
    sec_slotOrder: "类型 × 地区 默认顺序",
    slotOrderHint: "按「结果类型(slot) × 网络地区(network)」调整默认尝试顺序（高级搜索传 slot/network 时生效）。只重排该格已有候选；禁用、缺 key、浏览器门控仍会跳过对应引擎。与上方引擎卡片的标签筛选互不影响。",
    slotOrderCustom: "已自定义",
    slotOrderDefault: "默认顺序",
    slotOrderUp: "上移",
    slotOrderDown: "下移",
    slotOrderReset: "恢复默认",
    slotOrderNetCn: "国内 · cn（直连）",
    slotOrderNetGlobal: "海外 · global（代理）",
    slotOrderNone: "该格暂无可用候选（尚无已注册引擎）。",
};

const EN: Record<string, string> = {
    sec_slotOrder: "Slot × network default order",
    slotOrderHint: "Adjust the default try order for each (result slot × network region); used when advanced_search passes slot/network. Only reorders engines already in that cell's candidate pool - disabled engines, missing keys and the browser-tier gate still skip engines. Independent from the tag filter chips on the engine cards above.",
    slotOrderCustom: "customised",
    slotOrderDefault: "default order",
    slotOrderUp: "Up",
    slotOrderDown: "Down",
    slotOrderReset: "Reset",
    slotOrderNetCn: "Domestic · cn (direct)",
    slotOrderNetGlobal: "Overseas · global (proxy)",
    slotOrderNone: "No candidates registered for this cell yet.",
};

export const SLOT_ORDER_COPY = { zh: ZH, en: EN };

const BTN_STYLE = { font: "inherit", fontSize: "12px", cursor: "pointer", border: "1px solid var(--dsw-alias-border-l2, rgba(127,127,127,.35))", background: "none", color: "inherit", borderRadius: "8px", padding: "2px 8px", flex: "0 0 auto" };
const ROW_STYLE = { display: "flex", alignItems: "center", gap: "8px", padding: "4px 0", fontSize: "12px" };
const NOTE_STYLE = { fontSize: "12px", opacity: 0.72 };

export interface SlotOrderPanelProps {
    t: any;
    disabled?: boolean;
    slotLabels?: Record<string, string>;
    engineLabel: (id: string) => string;
    preferredSources: Record<string, string[]>;
    onMove: (slot: Slot, net: NetworkTag, engine: string, delta: number) => void;
    onReset: (slot: Slot, net: NetworkTag) => void;
}

/** 面板主体：每格一行（类型 × 地区），列出生效顺序与上移/下移/恢复默认。 */
export function slotOrderSectionChildren(p: SlotOrderPanelProps): any[] {
    const t = p.t ?? ZH;
    const cells: any[] = [];
    for (const slot of SLOT_ORDER) {
        for (const net of ["cn", "global"] as NetworkTag[]) {
            const key = slot + "|" + net;
            const overridden = Array.isArray(p.preferredSources?.[key]);
            const eff = effectiveCellCandidates(slot, net, p.preferredSources);
            const pool = defaultCellCandidates(slot, net);
            if (pool.length === 0 && eff.length === 0 && !overridden) continue;
            const slotName = p.slotLabels?.[slot] ?? slot;
            const netName = net === "cn" ? t.slotOrderNetCn : t.slotOrderNetGlobal;
            const rows = eff.map((id, index) => react.createElement("div", { style: ROW_STYLE, key },
                react.createElement("span", { style: { ...NOTE_STYLE, flex: "0 0 auto" } }, String(index + 1) + "."),
                react.createElement("span", { style: { flex: "1 1 auto" } }, p.engineLabel(id)),
                react.createElement("button", { type: "button", style: BTN_STYLE, disabled: p.disabled || index === 0, "aria-label": t.slotOrderUp + " " + id, onClick: () => p.onMove(slot, net, id, -1) }, "\u2191"),
                react.createElement("button", { type: "button", style: BTN_STYLE, disabled: p.disabled || index === eff.length - 1, "aria-label": t.slotOrderDown + " " + id, onClick: () => p.onMove(slot, net, id, 1) }, "\u2193")));
            cells.push(react.createElement("div", { className: "dshfs-field", key: "slot-order-" + key, "data-slot-order-cell": key },
                react.createElement("div", { className: "dshfs-label" }, slotName + " \u00b7 " + netName + (overridden ? " \u00b7 " + t.slotOrderCustom : "")),
                eff.length === 0
                    ? react.createElement("p", { className: "dshfs-hint" }, t.slotOrderNone)
                    : react.createElement("div", { "data-slot-order-list": key }, rows),
                overridden
                    ? react.createElement("button", { type: "button", style: BTN_STYLE, disabled: p.disabled, onClick: () => p.onReset(slot, net) }, t.slotOrderReset)
                    : null));
        }
    }
    return [
        react.createElement("p", { className: "dshfs-hint", key: "slot-order-hint" }, t.slotOrderHint),
        ...cells,
    ];
}
