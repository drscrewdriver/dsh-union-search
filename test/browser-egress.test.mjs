// 浏览器层出口（0.23.0 · 段 5 / egress Phase 2）回归。
//
// 为什么要单开一个文件：`httpsProxy`（Node 进程内 fetch 的 CONNECT 隧道，热生效）与
// `browserProxy`（Chrome 进程的 `--proxy-server`，冷启动生效）是**两个**代理。混用不会
// 报错，只会安静地走错出口——这类错误跑通主流程是看不出来的。
//
// 本文件覆盖三件事：
//   ① rc.1：settings schema 往返 + 「有头不是配置项」这条决策；
//   ② rc.2：resolveBrowserEgress 的优先级链（硬闸 > 显式 > 默认表 > 空代理）；
//   ③ rc.3：egress 结果真的传到了 browser-fetch 的请求体里。
import { test } from "node:test";
import assert from "node:assert/strict";
import { Config } from "../lib/index.js";

// 与 src/settings.ts 的 resolveConfig 同构：volatile 字段读出来是 {get()} 包装。
const unwrap = (v) => (v !== null && typeof v === "object" && typeof v.get === "function" ? v.get() : v);
const resolve = (raw) => Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, unwrap(v)]));

// ── rc.1 / task_2.1：settings schema ────────────────────────────────────
test("browserProxy / browserEgress：缺省值存在且为空（不改既有默认行为）", () => {
  const cfg = resolve(Config({}));
  assert.equal(cfg.browserProxy, "", "browserProxy 缺省必须是空串（= 直连）");
  assert.deepEqual(cfg.browserEgress, {}, "browserEgress 缺省必须是空表（= 全 direct）");
});

test("browserProxy / browserEgress：读→写→读 值不变（schema 往返）", () => {
  const written = {
    browserProxy: " http://127.0.0.1:7890 ",
    browserEgress: { brave_browser: "proxy", baidu_browser: "proxy" },
  };
  const first = resolve(Config(written));
  // schema 不做 trim/裁剪：规范化属于解析层（resolveBrowserEgress），配置层原样保存，
  // 否则用户改一个空格就丢信息，且「面板显示的值」与「实际存的值」会不一致。
  assert.equal(first.browserProxy, written.browserProxy);
  assert.deepEqual(first.browserEgress, written.browserEgress);

  // 再写一次不同值 → 读到的是新值（设置页 commit → Loader 重新 apply 的往返）。
  // 注意：**不能**把 resolve() 的结果直接喂回 Config()——volatile 字典返回的是冻结的
  // 活引用，schema 会尝试写回并抛 "Cannot assign to read only property"。
  // 往返必须以「面板提交的普通对象」为输入，这也正是 Loader 的实际调用方式。
  const next = {
    browserProxy: "http://127.0.0.1:7891",
    browserEgress: { ...first.browserEgress }, // 纯对象副本（活引用是冻结的）
  };
  const second = resolve(Config(next));
  assert.equal(second.browserProxy, "http://127.0.0.1:7891");
  assert.deepEqual(second.browserEgress, written.browserEgress, "只改 proxy 时出口表必须原样保留");
});

test("browserEgress：只接受字符串值的字典，非字符串值不得静默通过", () => {
  // 与 httpsProxy/engineEgress 同一档：值域是 "direct"|"proxy" 的字符串，交给解析层判。
  assert.throws(() => Config({ browserEgress: { brave_browser: 1 } }));
});

test("没有 browserHeaded 配置项 —— 有头是运行时接管，不是静态开关", () => {
  const cfg = resolve(Config({}));
  assert.equal("browserHeaded" in cfg, false, "有头只能由 escalateQuickSearchChromeToHeaded 进入");
});
