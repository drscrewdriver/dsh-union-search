// G3/G4（0.24.4 / 0.24.5）star 页脚的节点契约门禁。
// 背景：star 行在 0.24.0/0.24.1 的现场表现是「设置页底部没有 star 块」。G1 归因链证明
// 主因是设置桥挂掉（卡体整段不渲染），不是 star DOM 自身；所以 G3 的口径是「证据 + 回归
// 护栏」：把「桥恢复后 star 行必须长成什么样」钉成测试，再有缺失时不必重走一遍取证。
// G4 在同一份结构上补可达性（aria-label 随语 / type=button / focus-visible 外环）与窄容器截断。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { mountStarRow, starLang, STAR_FOOT_COPY, STAR_FOOT_STYLE } from "../tools/star-row.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const LANGS = ["zh", "en", "ja", "ko", "fr", "de", "it", "ru", "es", "pt"];

/** 极简 DOM 桩：只实现 star-row-copy 用到的 API（createElement/createElementNS/appendChild/
 *  replaceChild/setAttribute/addEventListener/textContent/firstChild/querySelector 空实现）。 */
function makeElement(tag) {
  const el = {
    tagName: String(tag || "").toUpperCase(),
    attributes: {},
    children: [],
    style: {},
    dataset: {},
    _text: "",
    parentNode: null,
    listeners: {},
    className: "",
    id: "",
  };
  el.setAttribute = (name, value) => { el.attributes[name] = String(value); };
  el.getAttribute = (name) => (name in el.attributes ? el.attributes[name] : null);
  el.appendChild = (child) => { child.parentNode = el; el.children.push(child); return child; };
  el.replaceChild = (fresh, old) => {
    const i = el.children.indexOf(old);
    if (i >= 0) el.children[i] = fresh;
    else el.children.push(fresh);
    fresh.parentNode = el;
    old.parentNode = null;
    return fresh;
  };
  el.addEventListener = (type, fn) => { (el.listeners[type] = el.listeners[type] || []).push(fn); };
  el.dispatch = (type) => { for (const fn of el.listeners[type] || []) fn({ type }); };
  el.querySelectorAllByClass = (name) => {
    const out = [];
    const walk = (node) => {
      if (String(node.className || "").split(/\s+/).includes(name)) out.push(node);
      for (const child of node.children || []) walk(child);
    };
    walk(el);
    return out;
  };
  el.textOf = () => el._text + el.children.map((c) => c.textOf()).join(" ");
  Object.defineProperty(el, "textContent", {
    get: () => el._text,
    set: (value) => { el._text = String(value); },
  });
  Object.defineProperty(el, "firstChild", { get: () => el.children[0] || null });
  return el;
}

function makeDoc(lang) {
  const byId = new Map();
  const doc = {
    documentElement: { lang: lang || "" },
    head: makeElement("head"),
    createElement: (tag) => makeElement(tag),
    createElementNS: (_ns, tag) => makeElement(tag),
    getElementById: (id) => byId.get(id) || null,
  };
  doc.head.appendChild = (child) => {
    child.parentNode = doc.head;
    doc.head.children.push(child);
    if (child.id) byId.set(child.id, child);
    return child;
  };
  return doc;
}

function withDom(lang, fn, storage) {
  const doc = makeDoc(lang);
  const store = storage || new Map();
  const prevDoc = globalThis.document;
  const prevStorage = globalThis.localStorage;
  globalThis.document = doc;
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, String(v)); },
    removeItem: (k) => { store.delete(k); },
  };
  try {
    return { result: fn(doc, store), doc, store };
  } finally {
    globalThis.document = prevDoc;
    globalThis.localStorage = prevStorage;
  }
}

function mount(lang, storage) {
  return withDom(lang, (doc) => {
    const host = doc.createElement("div");
    host.appendChild(mountStarRow(doc));
    return { doc, host };
  }, storage).result;
}

test("10 语键集对齐且非空（G4 · task_4.1）", () => {
  const keys = ["ask", "star", "issue", "support"];
  for (const lang of LANGS) {
    const entry = STAR_FOOT_COPY[lang];
    assert.ok(entry, "缺语言 " + lang);
    assert.deepEqual(Object.keys(entry).sort(), keys.slice().sort(), lang + " 键集不对");
    for (const key of keys) assert.ok(String(entry[key]).trim().length > 0, lang + "." + key + " 为空");
  }
  assert.notEqual(STAR_FOOT_COPY.zh.ask, STAR_FOOT_COPY.en.ask, "zh/en 文案不该相同");
  assert.equal(Object.keys(STAR_FOOT_COPY).length, LANGS.length, "语言条数漂移");
});

test("starLang 回退：前缀命中用本地语，未知语回 en（task_4.1）", () => {
  const cases = [
    ["zh-CN", "zh"], ["en-US", "en"], ["ja", "ja"], ["ko-KR", "ko"], ["fr-FR", "fr"],
    ["de", "de"], ["it-IT", "it"], ["ru-RU", "ru"], ["es-ES", "es"], ["pt-BR", "pt"],
    ["xx-YY", "en"], ["", "en"],
  ];
  for (const [tag, expected] of cases) {
    const actual = withDom(tag, () => starLang()).result;
    assert.equal(actual, expected, "lang=" + JSON.stringify(tag) + " 回退不对");
  }
});

test("挂载结构：S 档两行页脚 + 三个动作胶囊 + 样式只注入一次（G3）", () => {
  const { doc, host } = mount("zh-CN");
  const root = host.children[0];
  assert.equal(root.className, "dsh-star-foot");
  assert.equal(root.getAttribute("data-dsh-star-row"), "1", "缺稳定挂载标记（取证/重挂载守卫靠它）");
  const styles = doc.head.children.filter((el) => el.id === "dsh-star-foot-style");
  assert.equal(styles.length, 1, "样式应注入一次");
  assert.ok(styles[0].textContent.includes(".dsh-star-foot{"), "样式内容缺失");
  const btns = root.querySelectorAllByClass("dsh-star-btn");
  assert.equal(btns.length, 3, "应有 star / 我已支持 / issue 三个动作");
  const support = root.querySelectorAllByClass("dsh-star-support")[0];
  assert.equal(support.tagName, "BUTTON");
  assert.equal(support.type, "button", "按钮必须 type=button（避免变成 submit）");
  assert.match(root.textOf(), /v\d+\.\d+\.\d+/, "缺版本号");
});

test("aria-label 随语且不含 emoji（G4 · task_4.2）", () => {
  const zh = mount("zh-CN").host.children[0];
  const en = mount("en-US").host.children[0];
  const labels = (root) => root.querySelectorAllByClass("dsh-star-btn").map((el) => el.getAttribute("aria-label"));
  const zhLabels = labels(zh);
  const enLabels = labels(en);
  assert.deepEqual(zhLabels, [STAR_FOOT_COPY.zh.star, STAR_FOOT_COPY.zh.support, STAR_FOOT_COPY.zh.issue]);
  assert.deepEqual(enLabels, [STAR_FOOT_COPY.en.star, STAR_FOOT_COPY.en.support, STAR_FOOT_COPY.en.issue]);
  for (const label of zhLabels.concat(enLabels)) {
    assert.ok(label && label.trim().length > 0, "aria-label 不能为空");
    assert.equal(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u.test(label), false, "aria-label 不该带 emoji：" + label);
  }
});

test("收敛态：点「我已支持」→ 折叠且只留中性链接，写 v4 键（G3 可逆）", () => {
  const store = new Map();
  // 点击必须在 withDom 作用域内（listener 里会写 localStorage，桩一撤就变成真实隐私模式分支）
  const host = withDom("ja", (doc) => {
    const box = doc.createElement("div");
    box.appendChild(mountStarRow(doc));
    box.children[0].querySelectorAllByClass("dsh-star-support")[0].dispatch("click");
    return box;
  }, store).result;
  const next = host.children[0];
  assert.equal(next.className, "dsh-star-foot-collapsed", "点完应收敛");
  assert.equal(next.querySelectorAllByClass("dsh-star-btn").length, 1, "收敛后只留 issue 一个动作");
  assert.equal(store.get("dsh.star.union-search.v4.supported"), "1", "v4 键未写");
  assert.equal(/觉得好用|お役に立|Finding it useful/.test(next.textOf()), false, "收敛后不该再出现话术");
  // 再次挂载：已确认 → 直接收敛态
  const again = mount("ja", store).host.children[0];
  assert.equal(again.className, "dsh-star-foot-collapsed");
});

test("样式门禁：窄容器截断 + 焦点可见外环（G4 · task_4.3）", () => {
  for (const needle of ["min-width:0", "text-overflow:ellipsis", "white-space:nowrap", ".dsh-star-btn:focus-visible", "outline-offset:2px"]) {
    assert.ok(STAR_FOOT_STYLE.includes(needle), "样式缺 " + needle);
  }
});

test("接线回归锚：client bundle 含 star 结构 + 挂载守卫（G3）", () => {
  const bundle = fs.readFileSync(path.join(here, "..", "lib", "client.js"), "utf8");
  for (const anchor of [".dsh-star-foot", "dsh-star-foot-style", "data-dsh-star-row", "mountStarRow"]) {
    assert.ok(bundle.includes(anchor), "bundle 缺 " + anchor);
  }
  const ui = fs.readFileSync(path.join(here, "..", "src", "client", "ui.ts"), "utf8");
  // 0.24.5：star 行挪到卡片最底（.dshfs-body 末尾），守卫改按 body 里「有没有 star 节点」判
  assert.match(ui, /body\.querySelector\("\.dsh-star-foot, \.dsh-star-foot-collapsed, \.dsh-star-row"\)/, "挂载守卫应按 star 节点判，不按 firstChild");
  assert.match(ui, /n\.closest\("\.dshfs-body"\)/, "star 行必须挂到卡片 body 末尾（抽屉外）");
});
