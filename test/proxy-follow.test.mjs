// 0.24.8（task_F.1/F.7）：代理跟随 + 协议识别 + 按序回退的离线用例。
// 全部是纯函数/假实现，不碰网络、不碰真实设置——这一层出错的代价是「用户以为配了代理，
// 实际每个请求都直连」，所以每条降级路径都要有名字。
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseProxyEndpoint,
  maskProxyUrl,
  pickProxyNamespace,
  readFollowState,
  setActiveFollow,
  getActiveFollow,
  resolveEgress,
  withProxyFallback,
  resetProxyHealth,
} from "../lib/index.js";

// ── 协议识别：sock / socks / socks5 / socks5h 都要认 ──────────────────────────
test("parseProxyEndpoint: 认得 socks 全家族与 http(s)", () => {
  const cases = [
    ["127.0.0.1:7890", "http"],
    ["http://10.0.0.2:8080", "http"],
    ["https://proxy.lan:8443", "https"],
    ["socks5://127.0.0.1:1080", "socks5"],
    ["socks://127.0.0.1:1080", "socks5"],
    ["sock://127.0.0.1:1080", "socks5"],
    ["socks5h://127.0.0.1:1080", "socks5h"],
    ["SOCKS5://Proxy.Lan:1080", "socks5"],
  ];
  for (const [raw, scheme] of cases) {
    const entry = parseProxyEndpoint(raw);
    assert.ok(entry, raw + " 应能解析");
    assert.equal(entry.scheme, scheme, raw + " 协议");
  }
});

test("parseProxyEndpoint: 凭据段解析且不丢协议", () => {
  const entry = parseProxyEndpoint("socks5://user:p%40ss@127.0.0.1:1080");
  assert.equal(entry.scheme, "socks5");
  assert.equal(entry.username, "user");
  assert.equal(entry.password, "p@ss", "URL 编码要解码");
  assert.equal(entry.host, "127.0.0.1");
  assert.equal(entry.port, 1080);
});

test("parseProxyEndpoint: 空/非法/未知协议/越界端口 → null", () => {
  for (const raw of ["", "   ", "garbage", "ftp://1.2.3.4:21", "host:99999", "host:0", "http://", "socks5://host"]) {
    assert.equal(parseProxyEndpoint(raw), null, JSON.stringify(raw) + " 应判非法");
  }
});

test("maskProxyUrl: 凭据一律遮蔽成 user:***@host:port", () => {
  assert.equal(maskProxyUrl("socks5://bob:secret@127.0.0.1:1080"), "socks5://bob:***@127.0.0.1:1080");
  assert.ok(!maskProxyUrl("socks5://bob:secret@127.0.0.1:1080").includes("secret"), "密码不得出现在回显串里");
  assert.equal(maskProxyUrl("127.0.0.1:7890"), "http://127.0.0.1:7890");
});

// ── 命名空间挑选：按字段形状，不按名字 ────────────────────────────────────────
test("pickProxyNamespace: 按 proxyGroup+proxyMode 形状命中，名字只作 tie-break", () => {
  const cdpLike = { ns: "@deepseek-ai/dsh-browser-cdp", value: { proxyGroup: ["socks5://127.0.0.1:1080"], proxyMode: "proxy" }, revision: 7 };
  const other = { ns: "some-other", value: { proxyGroup: ["1.2.3.4:80"], proxyMode: "auto" }, revision: 1 };
  const picked = pickProxyNamespace([other, cdpLike]);
  assert.equal(picked.ns, "@deepseek-ai/dsh-browser-cdp", "名字含 browser-cdp 的优先");
  assert.equal(picked.revision, 7);
});

test("pickProxyNamespace: 坏 descriptor / 缺字段一律跳过", () => {
  assert.equal(pickProxyNamespace(null), null);
  assert.equal(pickProxyNamespace([]), null);
  assert.equal(pickProxyNamespace([null, 42, { ns: "x" }, { ns: "y", value: { proxyGroup: [] } }]), null, "只有 proxyGroup 没有 proxyMode 不算");
  assert.equal(pickProxyNamespace([{ ns: "z", value: { proxyGroup: "not-array", proxyMode: "auto" } }]), null);
});

// ── 跟随状态三态 ──────────────────────────────────────────────────────────────
const cdpDescriptors = (group, mode = "proxy") => [
  { ns: "@deepseek-ai/dsh-browser-cdp", value: { proxyGroup: group, proxyMode: mode }, revision: 3 },
];

test("readFollowState: cdp 有代理 → shared，顺序逐项一致且不重排去重", () => {
  const state = readFollowState({ httpsProxy: "127.0.0.1:7890" }, cdpDescriptors(["socks5://b:1080", "http://a:8080", "socks5://b:1080"]));
  assert.equal(state.source, "shared");
  assert.deepEqual(state.proxies.map((p) => p.raw), ["socks5://b:1080", "http://a:8080", "socks5://b:1080"], "顺序即优先级，重复也不合并");
  assert.equal(state.proxyMode, "proxy");
  assert.equal(state.partner.ns, "@deepseek-ai/dsh-browser-cdp");
  assert.equal(state.note, "", "shared 态不该有降级提示");
});

test("readFollowState: cdp 缺失/空 → local，用本插件 httpsProxy 并说明原因", () => {
  const missing = readFollowState({ httpsProxy: "socks://127.0.0.1:1080" }, []);
  assert.equal(missing.source, "local");
  assert.equal(missing.proxies[0].scheme, "socks5", "本插件后备值同样认 socks");
  assert.match(missing.note, /未检测到 dsh-browser-cdp/);

  const empty = readFollowState({ httpsProxy: "127.0.0.1:7890" }, cdpDescriptors([]));
  assert.equal(empty.source, "local", "cdp 装了但列表空 → 退回后备值");
  assert.match(empty.note, /列表为空/);
  assert.equal(empty.partner.ns, "@deepseek-ai/dsh-browser-cdp", "仍要报告配对到了 cdp（面板文案要用）");
});

test("readFollowState: describe 不可用（null/undefined）不抛，落到 local", () => {
  for (const descriptors of [null, undefined, "boom"]) {
    const state = readFollowState({ httpsProxy: "127.0.0.1:7890" }, descriptors);
    assert.equal(state.source, "local");
  }
});

test("readFollowState: 两侧都空 → none 直连，且说明是哪种空", () => {
  const noCdp = readFollowState({ httpsProxy: "" }, []);
  assert.equal(noCdp.source, "none");
  assert.equal(noCdp.proxies.length, 0);
  assert.match(noCdp.note, /未检测到 dsh-browser-cdp/);

  const bothEmpty = readFollowState({ httpsProxy: "" }, cdpDescriptors([]));
  assert.equal(bothEmpty.source, "none");
  assert.match(bothEmpty.note, /直连/);
});

test("readFollowState: cdp 列表里有坏写法时跳过并给出条数", () => {
  const state = readFollowState({ httpsProxy: "" }, cdpDescriptors(["garbage", "socks5://127.0.0.1:1080"]));
  assert.equal(state.source, "shared");
  assert.equal(state.proxies.length, 1);
  assert.match(state.note, /1 条代理写法无法识别/);
});

// ── 出口解析：候选来自跟随状态，硬闸不动 ──────────────────────────────────────
test("resolveEgress: 跟随态的候选按顺序进入引擎出口", () => {
  setActiveFollow(readFollowState({ httpsProxy: "" }, cdpDescriptors(["http://a:8080", "socks5://b:1080"])));
  const egress = resolveEgress({ engineEgress: { ddg: "proxy" } }, "ddg");
  assert.deepEqual(egress.proxies.map((p) => p.host), ["a", "b"], "顺序即优先级");
  assert.equal(egress.proxies[1].scheme, "socks5", "socks 候选要带协议信息");
  setActiveFollow(null);
});

test("resolveEgress: 国内引擎永不走代理（硬闸高于跟随态）", () => {
  setActiveFollow(readFollowState({ httpsProxy: "" }, cdpDescriptors(["http://a:8080"])));
  for (const engine of ["baidu", "so360", "so360-baike"]) {
    assert.equal(resolveEgress({ engineEgress: { [engine]: "proxy" } }, engine), undefined, engine + " 必须直连");
  }
  setActiveFollow(null);
});

test("resolveEgress: 没有跟随态时退回读本插件 httpsProxy（旧口径兼容）", () => {
  setActiveFollow(null);
  const egress = resolveEgress({ httpsProxy: "socks5://127.0.0.1:1080", engineEgress: { ddg: "proxy" } }, "ddg");
  assert.equal(egress.proxy.scheme, "socks5");
});

test("getActiveFollow/setActiveFollow: 进程内状态可读可清", () => {
  setActiveFollow(null);
  assert.equal(getActiveFollow(), null);
  const state = readFollowState({ httpsProxy: "" }, cdpDescriptors(["http://a:8080"]));
  setActiveFollow(state);
  assert.equal(getActiveFollow(), state);
  setActiveFollow(null);
});

// ── 回退环 ────────────────────────────────────────────────────────────────────
test("withProxyFallback: 第 1 条连不上换第 2 条，并给出降级 note", async () => {
  resetProxyHealth();
  const tried = [];
  const out = await withProxyFallback(
    [{ host: "dead", port: 1 }, { host: "live", port: 2 }],
    async (proxy) => {
      tried.push(proxy.host);
      if (proxy.host === "dead") throw new Error("ECONNREFUSED");
      return "ok";
    },
  );
  assert.equal(out.value, "ok");
  assert.equal(out.proxy.host, "live");
  assert.deepEqual(tried, ["dead", "live"]);
  assert.match(out.note, /第 2 条代理生效/);
});

test("withProxyFallback: 第 1 条就成功时不带 note", async () => {
  resetProxyHealth();
  const out = await withProxyFallback([{ host: "live", port: 2 }], async () => "ok");
  assert.equal(out.note, undefined);
});

test("withProxyFallback: 全失败抛错并汇总每条的错误", async () => {
  resetProxyHealth();
  await assert.rejects(
    withProxyFallback([{ host: "a", port: 1 }, { host: "b", port: 2 }], async () => { throw new Error("nope"); }),
    /all proxy candidates failed[\s\S]*a:1[\s\S]*b:2/,
  );
});

test("withProxyFallback: 连续失败 3 次的条目被本轮跳过（进程内，不落盘）", async () => {
  resetProxyHealth();
  const dead = { host: "dead", port: 9 };
  const live = { host: "live", port: 9 };
  for (let i = 0; i < 3; i += 1) {
    await withProxyFallback([dead, live], async (proxy) => {
      if (proxy.host === "dead") throw new Error("down");
      return "ok";
    }).catch(() => {});
  }
  const tried = [];
  await withProxyFallback([dead, live], async (proxy) => { tried.push(proxy.host); return "ok"; });
  assert.deepEqual(tried, ["live"], "连续失败 3 次后本轮不再尝试该条");
  resetProxyHealth();
});
