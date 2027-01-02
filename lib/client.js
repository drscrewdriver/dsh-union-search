// 宿主 boot 图条目 id = 包内 manifest name（dsh-client-modules: graphRow(packageName)），
// 浏览器侧随后还会校验自注册 id 与之逐字相等（client/system.ts: "loaded without registering"）。
// 所以这里的 id 必须等于 package.json 的 "name"，不能写 profile 键/别名——
// 0.10.15 起包名统一为裸名 dsh-union-search（scoped 时代 0.9.27~0.10.14 结束）。
window.__ModuleLoader__.load({ id: "dsh-union-search", factory: (require) => {

var module = { exports: {} }; var exports = module.exports;
// \0rolldown/runtime.js
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
	if (from && typeof from === "object" || typeof from === "function") {
		for (let key of __getOwnPropNames(from)) {
			if (!__hasOwnProp.call(to, key) && key !== except) {
				desc = __getOwnPropDesc(from, key);
				__defProp(to, key, {
					get: desc && desc.get && !desc.configurable ? desc.get : () => from[key],
					enumerable: !desc || desc.enumerable
				});
			}
		}
	}
	return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(isNodeMode || !mod || !mod.__esModule || !__hasOwnProp.call(mod, "default") ? __defProp(target, "default", {
	value: mod,
	enumerable: true
}) : target, mod));

let react_jsx_runtime = require("react/jsx-runtime");
let react = require("react");
react_jsx_runtime = __toESM(react_jsx_runtime, 1);
react = __toESM(react, 1);

// src/client/star-row-copy.ts
/**
* star-row 真源（面板 star 快车道行，v1）——纯 DOM 实现，零依赖。
*
* 副本约束：生成文件名 star-row-copy.ts，头部须保留 /** 块注释，单行 ≤140
* 字宽（sidebar-fold 仓 lint 门禁：max-line + file-header）。
*
* 契约（对齐 panel-star-row spec）：
*  - 渲染一行 <a>：GitHub 单色 SVG + `owner/name`；variant A 追加一句工程话术；
*  - 整行即链接（A/L 档），新标签页打开；不做弹窗、不做按钮交互；
*  - 文案内嵌 10 语，按 `document.documentElement.lang` 前缀自选
*    （同 sidebar-fold `pickDictionary` 口径），不依赖宿主 locale 服务，
*    避免逐仓动字典文件；
*  - 样式一次性注入 <style data-dsh-star-row>，色随 currentColor，深浅主题自适应；
*  - 副本由 _tools/star-row/sync.mjs 生成到各仓 `src/client/star-row-copy.ts`
*    （文件名含 copy，locale 守卫豁免规则命中），改副本无效，改真源后重跑 sync。
*
* 每仓生成时在文件头部烘焙 REPO_URL / STAR_NS / STAR_VARIANT 三个常量。
*/
/** 生成段：REPO_URL / STAR_NS / STAR_VARIANT 由 sync 注入。 */
const REPO_URL = "https://github.com/drscrewdriver/dsh-union-search";
const STAR_NS = "union-search";
const STAR_LANGS = [
	"zh",
	"en",
	"ja",
	"ko",
	"fr",
	"de",
	"it",
	"ru",
	"es",
	"pt"
];
/** GitHub mark（Simple Icons / octicon 轮廓，24 视口），fill 随 currentColor。 */
const GITHUB_MARK_PATH = "M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332 -5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12";
const STYLE_ID = "dsh-star-row-style";
const STYLE_CSS = [
	".dsh-star-row{display:flex;align-items:center;gap:7px;font-size:12px;",
	"line-height:1.5;color:inherit;text-decoration:none;opacity:.72;padding:3px 0;",
	"margin-top:6px;min-width:0;flex-wrap:wrap}",
	".dsh-star-row:hover{opacity:1;text-decoration:underline}",
	".dsh-star-row svg{width:14px;height:14px;flex:none;display:block}",
	".dsh-star-row .dsh-star-ask{opacity:.85;font-weight:400}"
].join("");
const STAR_FOOT_COPY = {
	zh: {
		ask: "觉得好用？",
		star: "去 GitHub 点个 Star",
		issue: "反馈建议 / 提 issue",
		support: "我已支持"
	},
	en: {
		ask: "Finding it useful?",
		star: "Star on GitHub",
		issue: "Feedback / open an issue",
		support: "Supported, thanks"
	},
	ja: {
		ask: "お役に立っていますか？",
		star: "GitHub でスター",
		issue: "ご意見・不具合報告",
		support: "サポートしました"
	},
	ko: {
		ask: "유용한가요?",
		star: "GitHub 에서 스타",
		issue: "피드백 / 이슈 열기",
		support: "지원했습니다"
	},
	fr: {
		ask: "Utile ?",
		star: "Une étoile sur GitHub",
		issue: "Retour / ouvrir un ticket",
		support: "Déjà soutenu"
	},
	de: {
		ask: "Hilfreich?",
		star: "Stern auf GitHub",
		issue: "Feedback / Issue öffnen",
		support: "Unterstützt, danke"
	},
	it: {
		ask: "Ti è utile?",
		star: "Stella su GitHub",
		issue: "Feedback / apri una issue",
		support: "Ho già supportato"
	},
	ru: {
		ask: "Полезно?",
		star: "Звезда на GitHub",
		issue: "Отзыв / открыть issue",
		support: "Уже поддержал"
	},
	es: {
		ask: "¿Te resulta útil?",
		star: "Danos una estrella",
		issue: "Sugerencias / abrir issue",
		support: "Ya lo apoyé"
	},
	pt: {
		ask: "Achou útil?",
		star: "Dê uma estrela no GitHub",
		issue: "Feedback / abrir uma issue",
		support: "Já apoiei"
	}
};
const STAR_FOOT_STYLE_ID = "dsh-star-foot-style";
/** G4：导出给 tools/star-row.mjs 单测（节点契约 / 焦点环 / 截断），不进包对外导出面。 */
const STAR_FOOT_STYLE = [
	".dsh-star-foot{display:flex;flex-direction:column;align-items:flex-start;gap:6px;",
	"font-size:12px;line-height:1.6;color:inherit;opacity:.85;margin-top:10px}",
	".dsh-star-foot:hover{opacity:1}",
	".dsh-star-foot-line{display:flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0}",
	".dsh-star-foot .dsh-star-ver{opacity:.6;font-variant-numeric:tabular-nums}",
	".dsh-star-foot .dsh-star-dot{opacity:.4}",
	".dsh-star-foot .dsh-star-ask{opacity:.8;font-weight:400}",
	".dsh-star-btn{display:inline-flex;align-items:center;gap:4px;flex:none;appearance:none;",
	"font:inherit;font-size:11px;line-height:1.5;padding:2px 10px;border-radius:999px;",
	"border:1px solid currentColor;background:transparent;color:inherit;cursor:pointer;",
	"text-decoration:none;opacity:.75;max-width:100%;overflow:hidden;",
	"text-overflow:ellipsis;white-space:nowrap}",
	".dsh-star-btn:hover{opacity:1;text-decoration:none}",
	".dsh-star-btn:focus-visible{outline:2px solid currentColor;outline-offset:2px;opacity:1}",
	".dsh-star-foot-collapsed a:focus-visible{outline:2px solid currentColor;outline-offset:2px;border-radius:4px}",
	".dsh-star-foot-collapsed{display:flex;align-items:center;gap:8px;flex-wrap:wrap;",
	"font-size:12px;line-height:1.6;color:inherit;opacity:.72;margin-top:10px}",
	".dsh-star-foot-collapsed .dsh-star-row{display:inline-flex;align-items:center;gap:7px;",
	"color:inherit;text-decoration:none}",
	".dsh-star-foot-collapsed a{color:inherit;text-decoration:none}"
].join("");
/** 宿主语言标签归一：取 `documentElement.lang` 的前缀，命中 STAR_LANGS 即用。 */
function starLang() {
	const low = (typeof document !== "undefined" && document.documentElement.lang || "").toLowerCase();
	for (const cand of STAR_LANGS) if (low.startsWith(cand)) return cand;
	return "en";
}
/** v4 确认键：只有按「我已支持」才写（v3 的 `v3.supported` 已作废，加载即清）。 */
const STAR_SUPPORT_KEY = "dsh.star." + STAR_NS + ".v4.supported";
/** 三个作废旧键：读到即清、不迁值。 */
const STAR_SUPPORTED_KEY_V3 = "dsh.star." + STAR_NS + ".v3.supported";
const STAR_DISMISS_KEY_V2 = "dsh.star." + STAR_NS + ".v2.dismissed";
const STAR_DISMISS_KEY_V1 = "dsh.star." + STAR_NS + ".dismissed";
/** 是否已确认支持过。隐私模式读失败按未确认处理（只影响本次会话）。 */
function starSupported() {
	try {
		return localStorage.getItem(STAR_SUPPORT_KEY) === "1";
	} catch {
		return false;
	}
}
/** 加载即清三个旧键（v3.supported + v2 误点自动收敛的脏数据），不迁值。 */
function cleanLegacyStarKeys() {
	try {
		if (localStorage.getItem(STAR_SUPPORTED_KEY_V3) !== null) localStorage.removeItem(STAR_SUPPORTED_KEY_V3);
		if (localStorage.getItem(STAR_DISMISS_KEY_V2) !== null) localStorage.removeItem(STAR_DISMISS_KEY_V2);
		if (localStorage.getItem(STAR_DISMISS_KEY_V1) !== null) localStorage.removeItem(STAR_DISMISS_KEY_V1);
	} catch {}
}
/** 记住「我已支持」。隐私模式写失败不报错：本次收敛、刷新复活。 */
function starSupport() {
	try {
		localStorage.setItem(STAR_SUPPORT_KEY, "1");
	} catch {}
}
/** 一次性注入页脚样式。 */
function injectFootStyle(d) {
	if (d.getElementById(STAR_FOOT_STYLE_ID)) return;
	const style = d.createElement("style");
	style.id = STAR_FOOT_STYLE_ID;
	style.textContent = STAR_FOOT_STYLE;
	d.head.appendChild(style);
}
/** 页脚里的一段：可点即 <a>，纯文字即 <span>。 */
function footItem(d, tag, text, href) {
	const el = d.createElement(tag);
	el.className = "dsh-star-ask";
	if (tag === "a" && href) {
		const a = el;
		a.href = href;
		a.target = "_blank";
		a.rel = "noopener noreferrer";
	}
	el.textContent = text;
	return el;
}
/** 描边胶囊动作：链接与按钮共用一套外观（issue 也不再是裸链接）。 */
function footBtn(d, tag, text, href, ariaLabel) {
	const el = d.createElement(tag);
	el.className = "dsh-star-btn";
	if (ariaLabel) el.setAttribute("aria-label", ariaLabel);
	if (tag === "a" && href) {
		const a = el;
		a.href = href;
		a.target = "_blank";
		a.rel = "noopener noreferrer";
	}
	if (tag === "button") el.type = "button";
	el.textContent = text;
	return el;
}
/** 分隔点。 */
function footDot(d) {
	const dot = d.createElement("span");
	dot.className = "dsh-star-dot";
	dot.textContent = "·";
	return dot;
}
/** 收敛态：仓库地址（中性链接）+ 独立 💬 issue；星号话术与按钮都不再出现。 */
function collapsedFoot(neutral, d, issuesUrl) {
	const box = d.createElement("div");
	box.className = "dsh-star-foot-collapsed";
	neutral.className = "dsh-star-row";
	box.appendChild(neutral);
	const collapsedCopy = STAR_FOOT_COPY[starLang()] ?? STAR_FOOT_COPY.en;
	box.appendChild(footBtn(d, "a", "💬 " + collapsedCopy.issue, issuesUrl, collapsedCopy.issue));
	return box;
}
/**
* S 档：两行页脚；非 S 档返回 null（走裸链接原路径）。
* 已确认支持 → 收敛态；⭐ / 💬 仅跳转不收敛；只有「我已支持」按钮写 v4 新键并收敛。
*/
function extendedStarRow(neutral, d) {
	cleanLegacyStarKeys();
	const copy = STAR_FOOT_COPY[starLang()] ?? STAR_FOOT_COPY.en;
	const issuesUrl = REPO_URL.replace(/\/+$/, "") + "/issues/new";
	if (starSupported()) return collapsedFoot(neutral, d, issuesUrl);
	injectFootStyle(d);
	const row = d.createElement("div");
	row.className = "dsh-star-foot";
	row.setAttribute("data-dsh-star-row", "1");
	const line1 = d.createElement("div");
	line1.className = "dsh-star-foot-line";
	const ver = d.createElement("span");
	ver.className = "dsh-star-ver";
	ver.textContent = "v0.41.96-rc.1";
	line1.appendChild(ver);
	line1.appendChild(footDot(d));
	line1.appendChild(footItem(d, "span", copy.ask));
	line1.appendChild(footBtn(d, "a", "⭐ " + copy.star, REPO_URL, copy.star));
	line1.appendChild(footDot(d));
	const support = d.createElement("button");
	support.type = "button";
	support.className = "dsh-star-btn dsh-star-support";
	support.textContent = copy.support;
	support.setAttribute("aria-label", copy.support);
	support.addEventListener("click", function() {
		starSupport();
		if (row.parentNode) row.parentNode.replaceChild(collapsedFoot(neutral, d, issuesUrl), row);
	});
	line1.appendChild(support);
	const line2 = d.createElement("div");
	line2.className = "dsh-star-foot-line";
	line2.appendChild(footBtn(d, "a", "💬 " + copy.issue, issuesUrl, copy.issue));
	row.appendChild(line1);
	row.appendChild(line2);
	return row;
}
/** 在目标文档上建出快车道行（一次性注入样式）。纯 DOM，React 仓经 ref 回调挂载。 */
function mountStarRow(doc) {
	const d = doc ?? document;
	if (!d.getElementById(STYLE_ID)) {
		const tag = d.createElement("style");
		tag.id = STYLE_ID;
		tag.textContent = STYLE_CSS;
		d.head.appendChild(tag);
	}
	const match = REPO_URL.match(/github\.com\/([^/]+\/[^/#?]+)/);
	const repo = match ? match[1] : "drscrewdriver";
	const a = d.createElement("a");
	a.className = "dsh-star-row";
	a.href = REPO_URL;
	a.target = "_blank";
	a.rel = "noreferrer";
	a.dataset.starNs = STAR_NS;
	const svg = d.createElementNS("http://www.w3.org/2000/svg", "svg");
	svg.setAttribute("viewBox", "0 0 24 24");
	svg.setAttribute("aria-hidden", "true");
	const path = d.createElementNS("http://www.w3.org/2000/svg", "path");
	path.setAttribute("fill", "currentColor");
	path.setAttribute("d", GITHUB_MARK_PATH);
	svg.appendChild(path);
	a.appendChild(svg);
	const label = d.createElement("span");
	label.textContent = repo;
	a.appendChild(label);
	const row = extendedStarRow(a, d);
	if (row) return row;
	return a;
}

// src/egress-tiers.ts
/**
* src/egress-tiers.ts — 出口分层里**与运行时无关**的纯逻辑（0.39.0-rc.5 / Phase H）。
*
* 为什么单独一个模块：这段逻辑要同时被宿主侧（诊断/单测）和 client 面板（警告渲染）用，
* 但它不能住在 `engines/common.ts`（那里拖着 node 侧依赖，client 半是独立 web bundle），
* 也不该只住在面板里（面板产物是单文件 ModuleLoader，测试拿不到它的导出）。
* 放在这里两端都能 import，且**只有纯函数、没有 IO**。
*
* 本模块不含任何引擎清单的真相：清单由调用方传入（host 传 NEVER_PROXY_BROWSER_ENGINES，
* client 传面板自带的 EGRESS_BROWSER_HARD_GATE）——两份清单本来就是靠
* `test/proxy-panel-audit.test.mjs` 对拍钉死的，这里不再复制第三份。
*/
/**
* 「硬闸引擎被显式标成 proxy」的冲突检查（Phase H / task_H.3）。
*
* 为什么需要它：硬闸引擎在面板上是不给控件的（只写「硬闸」两个字），但配置可能来自
* 手改文件、旧版继承、或另一个工具的写入。那时面板显示「直连」、实际也是直连，
* 看上去一切正常——只有这条警告能把「你配了，但它永远不会生效」说出来。
*
* 判据（严格）：**存在生效中的代理候选** 且 该硬闸引擎在 `browserEgress` 里显式写成 proxy。
* 两个条件缺一不报：
*   · 没有候选时写了 proxy 也不影响任何请求（出口本来就没出口）；
*   · 没写 proxy 时当然没有冲突。宁可漏报噪音，也不要在每次打开面板时都弹一句废话。
*
* @param input.candidates  生效中的代理候选（字符串或带 raw 的对象；空串视为无）
* @param input.browserEgress 用户显式的出口表（键/值都按 trim+小写归一化）
* @param input.mustDirect  硬闸名单，缺省空数组（调用方必须显式给，避免默认值漂移）
* @returns 冲突引擎 id 列表（保持 mustDirect 的顺序）；空数组 = 无冲突
*/
function egressConflictWarnings(input) {
	const table = input.browserEgress && typeof input.browserEgress === "object" ? input.browserEgress : {};
	const mustDirect = Array.isArray(input.mustDirect) ? input.mustDirect : [];
	if (!(Array.isArray(input.candidates) ? input.candidates : []).some((entry) => {
		return (typeof entry === "string" ? entry : String(entry?.raw ?? entry?.display ?? "")).trim() !== "";
	})) return [];
	const out = [];
	for (const id of mustDirect) {
		const wanted = String(id ?? "").trim().toLowerCase();
		if (wanted === "") continue;
		for (const key of Object.keys(table)) {
			if (key.trim().toLowerCase() !== wanted) continue;
			if (String(table[key] ?? "").trim().toLowerCase() === "proxy") out.push(id);
			break;
		}
	}
	return out;
}

// src/client/proxy-panel.ts
/**
* src/client/proxy-panel.ts — 「代理与浏览器」面板的文案（zh/en 双份）与渲染。
*
* 为什么单独一个模块：ui.ts 是 2800 行的单卡文件，代理区块要分五个 rc 长出
* （i18n → 区块 → 实例池 → 硬闸 → 探测），塞进同一个 switch 式大对象里
* 只会让每次 diff 都落在同一片区域。这里自成一个面，ui.ts 只挂一个 <Section>。
*
* 两份文案的 key 集合必须**逐字一致**——`test/proxy-panel-audit.test.mjs` 用源码
* 比对守着这条（client bundle 是单文件产物，测试拿不到 I18N 的运行时导出；
* 源码即真相，产物是派生物）。
*/
/** 中文文案。 */
const ZH$1 = {
	sec_proxy: "代理与浏览器",
	proxyIntroHint: "两层出口是分开的：**HTTP 层**给本进程内的 fetch（改完立即生效）；**浏览器层**给 Chrome 进程的 --proxy-server（只在浏览器**冷启动**时生效）。合并成一格会让「改了为什么没生效」变成常客。",
	proxyHttpLabel: "HTTP 层代理（fetch 出口，热生效）",
	proxyHttpHint: "支持 http:// https:// socks:// socks5://（socks 即 socks5，域名由代理解析）；可带 user:pass@。留空 = 直连。只对下表里标「代理」的引擎生效。",
	followTitle: "代理跟随（只读）",
	followShared: "已跟随 dsh-browser-cdp",
	followLocal: "未跟随到 dsh-browser-cdp，暂用本插件的后备代理",
	followNone: "两侧都未配代理，直连",
	followActive: "当前生效：第 1 条",
	followCount: "条候选（顺序即优先级）",
	followAuthNote: "带凭据的 socks5 只在本插件 HTTP 层有效；浏览器档会给剥离凭据的 host:port。",
	followRefresh: "重新读取",
	followReadOnly: "这里的列表是只读的；改代理请到 dsh-browser-cdp 面板。",
	followLegacyActive: "cdp 未读到代理，当前使用下方后备值",
	followLegacyIdle: "已由 dsh-browser-cdp 接管，后备值暂不生效（仍可编辑，读不到 cdp 时自动启用）",
	followEmpty: "还没有读到跟随状态",
	windowModeTitle: "本引擎窗口形态",
	windowAuto: "auto（无头起步，撞墙才弹窗）",
	windowHeadless: "headless（钉死无头，撞墙直接报错）",
	windowHeaded: "headed（一上来就有头）",
	windowModeHint: "空 = 按档位默认（外网档有头、国内档 auto）。Google 建议 headless：能跑就不弹窗。",
	windowModeGoogleHint: "Google 的 reCAPTCHA 常需人眼过一次：撞墙时把这里改成 headed，在浏览器窗口里完成验证后重试。",
	proxyHttpPh: "例如 127.0.0.1:30987",
	proxyBrowserLabel: "浏览器层代理（--proxy-server，冷启动生效）",
	proxyBrowserHint: "host:port 或 http://host:port；留空 = 直连。**不支持带账号密码**（会明文进进程命令行，含 @ 的值会被拒绝并回落到直连）。改完要等该槽的浏览器重启才生效。",
	proxyBrowserPh: "例如 127.0.0.1:30987",
	tableHttpTitle: "HTTP 层出口表",
	tableHttpHint: "只列出需要你决定的引擎：缺省表里走代理的、以及被硬闸锁死的。其余引擎缺省直连，此处不重复列。",
	tableBrowserTitle: "浏览器层出口表",
	tableBrowserHint: "浏览器档引擎按表决定出口，出口相同的引擎复用同一个 Chrome 实例（槽）。外网档恒为有头——无头下它们只回超时/挑战，人看不到窗口就过不去。",
	colEngine: "引擎",
	colEgress: "出口",
	colTier: "窗口",
	egressDirect: "直连",
	egressProxy: "代理",
	tierHeaded: "有头",
	tierHeadless: "无头",
	hardGate: "已硬闸直连",
	hardGateHint: "国内引擎被硬闸锁死直连（走代理实测会 ECONNRESET），即使写 proxy 也不生效，所以这里不给你点。",
	probeTitle: "探测代理出口",
	probeHint: "同时从直连和代理各打一组可达性探针，看代理是否真的能出去。",
	probeBtn: "探测",
	probeBusy: "探测中…",
	probeNotRun: "还没探测过。",
	probeStateBoth: "直连与代理都通",
	probeStateDirectOnly: "只有直连通（代理没出去）",
	probeStateProxyOnly: "只有代理通（直连被墙）",
	probeStateNone: "两边都不通",
	probeNoProxyHint: "当前没配 HTTP 层代理，所以只测了直连。",
	probeError: "探测失败",
	probeDirectList: "直连可达",
	probeProxyList: "代理可达",
	poolTitle: "浏览器实例池",
	poolHint: "按槽常驻：出口相同的引擎共用一个 Chrome。这里的行只在槽真的起过之后才出现。",
	poolRefresh: "刷新",
	poolRefreshing: "刷新中…",
	poolEmpty: "还没有槽在跑（发起一次浏览器档搜索后就会出现）。",
	poolUnavailable: "拿不到实例池：dsh-browser-cdp 未安装或版本低于 1.20.0。",
	poolColKey: "槽",
	poolColPid: "PID",
	poolColPort: "端口",
	poolColProxy: "代理",
	poolColState: "状态",
	poolStateHeaded: "有头",
	poolStateHeadless: "无头",
	poolStateStopped: "未运行",
	poolStatePending: "启动中",
	poolOpenWindow: "打开浏览器窗口",
	poolOpenBusy: "正在升级为有头…",
	poolOpenDone: "已升级为有头（同一个 profile）",
	poolOpenFailed: "升级失败",
	poolNoProxy: "（直连）",
	egressConflictWarn: "配置矛盾：以下引擎被硬闸锁死直连，写成代理也不会生效："
};
/** 英文文案。 */
const EN$1 = {
	sec_proxy: "Proxy & browser",
	proxyIntroHint: "Two egress layers, deliberately separate: the **HTTP layer** feeds this process's fetch (hot, applies immediately); the **browser layer** becomes the Chrome process's --proxy-server (only applies on a **cold start** of that browser). Merging them into one field is how \"I changed it, why did nothing happen?\" becomes routine.",
	proxyHttpLabel: "HTTP-layer proxy (fetch egress, hot)",
	proxyHttpHint: "Accepts http:// https:// socks:// socks5:// (socks = socks5, DNS resolved by the proxy); user:pass@ allowed. Empty = direct. Only engines marked \"proxy\" in the table below are affected.",
	followTitle: "Proxy follow (read-only)",
	followShared: "Following dsh-browser-cdp",
	followLocal: "dsh-browser-cdp not followed — using this plugin's fallback proxy",
	followNone: "Neither side has a proxy — direct",
	followActive: "In effect: candidate 1",
	followCount: "candidates (order = priority)",
	followAuthNote: "Authenticated socks5 works in this plugin's HTTP layer only; the browser tier gets host:port with credentials stripped.",
	followRefresh: "Re-read",
	followReadOnly: "This list is read-only; change proxies in the dsh-browser-cdp panel.",
	followLegacyActive: "No proxy read from cdp — the fallback below is in use",
	followLegacyIdle: "Owned by dsh-browser-cdp; the fallback is inactive (still editable, used automatically when cdp has none)",
	followEmpty: "Follow state not read yet",
	windowModeTitle: "Window mode for this engine",
	windowAuto: "auto (headless first, pops a window only when blocked)",
	windowHeadless: "headless (never pops a window; reports the wall as an error)",
	windowHeaded: "headed (visible window from the start)",
	windowModeHint: "Empty = tier default (offshore headed, domestic auto). Google is happiest headless.",
	windowModeGoogleHint: "Google's reCAPTCHA often needs one human pass: switch to headed when blocked, solve it, then retry.",
	proxyHttpPh: "e.g. 127.0.0.1:30987",
	proxyBrowserLabel: "Browser-layer proxy (--proxy-server, cold start)",
	proxyBrowserHint: "host:port or http://host:port; empty = direct. **Credentials are not supported** (they would land in the process command line in clear text; values containing @ are rejected and fall back to direct). Takes effect after that slot's browser restarts.",
	proxyBrowserPh: "e.g. 127.0.0.1:30987",
	tableHttpTitle: "HTTP-layer egress",
	tableHttpHint: "Only the engines you can actually decide about are listed: those defaulting to proxy, plus the hard-gated ones. Every other engine defaults to direct and is not repeated here.",
	tableBrowserTitle: "Browser-layer egress",
	tableBrowserHint: "Browser-tier engines take their egress from this table; engines sharing an egress share one Chrome instance (slot). Offshore engines are always headed — headless they only return timeouts/challenges, and nobody can clear a captcha in a window they cannot see.",
	colEngine: "Engine",
	colEgress: "Egress",
	colTier: "Window",
	egressDirect: "direct",
	egressProxy: "proxy",
	tierHeaded: "headed",
	tierHeadless: "headless",
	hardGate: "hard-wired direct",
	hardGateHint: "Domestic engines are hard-wired to direct (proxying them measurably gives ECONNRESET); writing \"proxy\" has no effect, so there is nothing to click here.",
	probeTitle: "Probe proxy egress",
	probeHint: "Hits one set of reachability endpoints over direct and over the proxy, to show whether the proxy actually gets out.",
	probeBtn: "Probe",
	probeBusy: "Probing…",
	probeNotRun: "Not probed yet.",
	probeStateBoth: "Both direct and proxy work",
	probeStateDirectOnly: "Only direct works (the proxy does not get out)",
	probeStateProxyOnly: "Only the proxy works (direct is blocked)",
	probeStateNone: "Neither works",
	probeNoProxyHint: "No HTTP-layer proxy configured, so only direct was probed.",
	probeError: "Probe failed",
	probeDirectList: "Reachable direct",
	probeProxyList: "Reachable via proxy",
	poolTitle: "Browser instance pool",
	poolHint: "Slots are long-lived: engines sharing an egress share one Chrome. Rows appear only after a slot has actually started.",
	poolRefresh: "Refresh",
	poolRefreshing: "Refreshing…",
	poolEmpty: "No slot is running yet (start a browser-tier search and rows appear).",
	poolUnavailable: "Pool unavailable: dsh-browser-cdp is not installed or is older than 1.20.0.",
	poolColKey: "Slot",
	poolColPid: "PID",
	poolColPort: "Port",
	poolColProxy: "Proxy",
	poolColState: "State",
	poolStateHeaded: "headed",
	poolStateHeadless: "headless",
	poolStateStopped: "stopped",
	poolStatePending: "starting",
	poolOpenWindow: "Open browser window",
	poolOpenBusy: "Escalating to headed…",
	poolOpenDone: "Escalated to headed (same profile)",
	poolOpenFailed: "Escalation failed",
	poolNoProxy: "(direct)",
	egressConflictWarn: "Config conflict: these engines are hard-gated to direct, so marking them proxy has no effect:"
};
/** 面板文案入口：`ui.ts` 启动时 `Object.assign` 进 I18N.zh / I18N.en。 */
const PROXY_COPY = {
	zh: ZH$1,
	en: EN$1
};
/** HTTP 层硬闸：国内引擎被锁死直连（与 `NEVER_PROXY_ENGINES` 一致）。 */
const EGRESS_HTTP_HARD_GATE = [
	"baidu",
	"so360",
	"so360-baike",
	"so360-image",
	"so360-news",
	"yuanbao",
	"wechat",
	"toutiao",
	"csdn",
	"so_51cto"
];
/** HTTP 层缺省走代理的引擎（与 `DEFAULT_EGRESS` 的 proxy 项一致）。 */
const EGRESS_HTTP_DEFAULT_PROXY = [
	"ddg",
	"ddg-lite",
	"yahoo",
	"yahoojp",
	"daum",
	"seznam",
	"naver",
	"googlenews",
	"wikipedia"
];
/** 浏览器层硬闸（与 `NEVER_PROXY_BROWSER_ENGINES` 一致）。 */
const EGRESS_BROWSER_HARD_GATE = [
	"baidu_browser",
	"so360_browser",
	"sogou_browser",
	"bing_browser",
	"baidu_news_browser",
	"baidu_baike_browser",
	"baidu_image_browser",
	"baidu_video_browser",
	"sogou_news_browser",
	"so360_video_browser"
];
/** 浏览器层缺省走代理的引擎（与 `DEFAULT_BROWSER_EGRESS` 的 proxy 项一致）；它们同时是外网档 = 恒有头。 */
const EGRESS_BROWSER_DEFAULT_PROXY = [
	"brave_browser",
	"ecosia_browser",
	"mojeek_browser",
	"yandex_browser",
	"google_browser",
	"google_hk_browser",
	"google_video_browser",
	"google_shorts_browser",
	"google_image_browser",
	"google_news_browser"
];
const h = react.createElement;
const ROW_STYLE$1 = {
	display: "flex",
	alignItems: "center",
	justifyContent: "space-between",
	gap: "10px",
	padding: "5px 0",
	borderBottom: "1px solid var(--dsw-alias-border-l3, rgba(127,127,127,.18))"
};
const NAME_STYLE = {
	fontSize: "13px",
	minWidth: 0,
	overflow: "hidden",
	textOverflow: "ellipsis",
	whiteSpace: "nowrap"
};
const NOTE_STYLE$1 = {
	fontSize: "11px",
	color: "var(--dsw-alias-label-tertiary, rgba(127,127,127,.8))",
	flex: "0 0 auto"
};
function textInput(props) {
	return h("input", {
		type: "text",
		value: props.value,
		placeholder: props.placeholder,
		disabled: props.disabled,
		spellCheck: false,
		style: {
			width: "100%",
			boxSizing: "border-box"
		},
		onChange: (e) => props.onChange(e.target.value)
	});
}
function egressSelect(props) {
	return h("select", {
		className: "dshfs-select",
		value: props.value,
		disabled: props.disabled,
		style: { maxWidth: "120px" },
		onChange: (e) => props.onChange(e.target.value)
	}, h("option", {
		value: "direct",
		key: "direct"
	}, props.t.egressDirect), h("option", {
		value: "proxy",
		key: "proxy"
	}, props.t.egressProxy));
}
/** 一行：引擎名 +（可选）窗口档位注 + 出口选择。硬闸行不给点，只说明为什么。 */
function egressRow(props) {
	const tailNodes = props.hardGate ? h("span", {
		style: NOTE_STYLE$1,
		key: "gate"
	}, props.t.hardGate) : h("span", {
		style: {
			display: "flex",
			alignItems: "center",
			gap: "8px"
		},
		key: "ctl"
	}, props.note ? h("span", {
		style: NOTE_STYLE$1,
		key: "note"
	}, props.note) : null, egressSelect({
		t: props.t,
		value: props.value,
		disabled: props.disabled,
		onChange: props.onChange
	}));
	return h("div", {
		style: ROW_STYLE$1,
		key: props.key ?? props.name
	}, h("span", { style: NAME_STYLE }, props.name), tailNodes);
}
function tableBlock(props) {
	return h("div", { className: "dshfs-field" }, h("div", { className: "dshfs-label" }, props.title), h("div", { style: {
		display: "flex",
		flexDirection: "column"
	} }, props.rows), props.gateHint ? h("p", { className: "dshfs-hint" }, props.gateHint) : null, h("p", { className: "dshfs-hint" }, props.hint));
}
function effectiveMode(explicit, id, defaultProxy) {
	const raw = explicit && typeof explicit === "object" ? explicit[id] : void 0;
	return (raw === void 0 ? defaultProxy.includes(id) ? "proxy" : "direct" : String(raw).trim().toLowerCase()) === "proxy" ? "proxy" : "direct";
}
const BTN_STYLE$1 = {
	font: "inherit",
	fontSize: "12px",
	cursor: "pointer",
	border: "1px solid var(--dsw-alias-border-l2, rgba(127,127,127,.35))",
	background: "none",
	color: "inherit",
	borderRadius: "8px",
	padding: "2px 8px",
	flex: "0 0 auto"
};
/** 状态文案：`headless` 是权威（有头/无头），`state` 兜底（旧宿主/未起）。 */
function slotStateText(t, slot) {
	if (slot.headless === false) return t.poolStateHeaded;
	if (slot.headless === true) return t.poolStateHeadless;
	if (slot.state === "stopped") return t.poolStateStopped;
	return t.poolStatePending;
}
const PROBE_STATE_KEY = {
	both: "probeStateBoth",
	"direct-only": "probeStateDirectOnly",
	"proxy-only": "probeStateProxyOnly",
	none: "probeStateNone"
};
/**
* 探测区块（rc.15 / task_5.4）。
*
* 四态是本计划里唯一一条「配置对不对」的可验证回路：`both` 说明代理能用、
* `direct-only` 说明代理根本没出去（最常见：代理进程没起/端口写错）、
* `proxy-only` 是正常墙内形态、`none` 说明两边都不通（先查网络）。
* 探测本身失败要单独说（probeError），不能混进「两边都不通」。
*/
function probeBlock(p) {
	const t = p.t;
	const probe = p.probe;
	const stateKey = probe && probe.verdict && typeof probe.verdict.state === "string" ? PROBE_STATE_KEY[probe.verdict.state] : void 0;
	let line;
	if (!probe) line = t.probeNotRun;
	else if (probe.error) line = t.probeError + "：" + probe.error;
	else line = stateKey ? t[stateKey] : t.probeNotRun;
	const direct = probe && probe.verdict && Array.isArray(probe.verdict.direct) ? probe.verdict.direct : [];
	const viaProxy = probe && probe.verdict && Array.isArray(probe.verdict.proxy) ? probe.verdict.proxy : [];
	return h("div", {
		className: "dshfs-field",
		key: "probe"
	}, h("div", { style: {
		display: "flex",
		alignItems: "center",
		justifyContent: "space-between",
		gap: "10px"
	} }, h("div", { className: "dshfs-label" }, t.probeTitle), h("button", {
		type: "button",
		style: BTN_STYLE$1,
		disabled: p.probeBusy === true,
		onClick: () => p.onProbe?.()
	}, p.probeBusy === true ? t.probeBusy : t.probeBtn)), h("p", { className: "dshfs-hint" }, line), probe && probe.proxyConfigured === false ? h("p", { className: "dshfs-hint" }, t.probeNoProxyHint) : null, direct.length > 0 ? h("p", { className: "dshfs-hint" }, t.probeDirectList + "：" + direct.join(", ")) : null, viaProxy.length > 0 ? h("p", { className: "dshfs-hint" }, t.probeProxyList + "：" + viaProxy.join(", ")) : null, h("p", { className: "dshfs-hint" }, t.probeHint));
}
/**
* 代理跟随区块（0.24.8 · task_F.2 的展示面）。
*
* 三态必须逐项写明**为什么**：shared（跟着 cdp）/ local（cdp 读不到，用后备值）/ none（直连）。
* 只显示一个「当前代理」会让「我明明在 cdp 配了代理，search 却没走」永远查不出来。
*/
function followBlock(p) {
	const t = p.t;
	const follow = p.follow;
	const source = follow && typeof follow.source === "string" ? follow.source : "";
	const stateLine = !follow ? t.followEmpty : source === "shared" ? t.followShared + (follow.proxies.length > 0 ? " · " + follow.proxies.length + " " + t.followCount : "") : source === "local" ? t.followLocal : t.followNone;
	const rows = follow && Array.isArray(follow.proxies) ? follow.proxies.map((entry) => h("div", {
		style: ROW_STYLE$1,
		key: "follow-" + entry.index
	}, h("span", { style: {
		...NAME_STYLE,
		flex: "0 0 auto"
	} }, String(entry.index + 1) + "."), h("span", { style: NOTE_STYLE$1 }, entry.scheme), h("span", { style: {
		...NOTE_STYLE$1,
		flex: "1 1 auto"
	} }, entry.display), entry.hasAuth ? h("span", { style: NOTE_STYLE$1 }, "auth") : null, entry.index === 0 ? h("span", { style: NOTE_STYLE$1 }, t.followActive) : null)) : [];
	return h("div", {
		className: "dshfs-field",
		key: "follow"
	}, h("div", { style: {
		display: "flex",
		alignItems: "center",
		justifyContent: "space-between",
		gap: "10px"
	} }, h("div", { className: "dshfs-label" }, t.followTitle), h("button", {
		type: "button",
		style: BTN_STYLE$1,
		onClick: () => p.onFollowRefresh?.()
	}, t.followRefresh)), h("p", { className: "dshfs-hint" }, stateLine), follow && Array.isArray(follow.proxies) && follow.proxies.length > 0 ? h("div", { key: "list" }, rows) : null, follow && follow.note ? h("p", {
		className: "dshfs-hint",
		key: "note"
	}, follow.note) : null, h("p", { className: "dshfs-hint" }, t.followReadOnly), h("p", { className: "dshfs-hint" }, t.followAuthNote));
}
/** 抗风控硬闸与用户配置的冲突提示（无冲突时不渲染，不占屏）。 */
function conflictBlock(p, t) {
	const ids = egressConflictWarnings({
		candidates: p.follow && Array.isArray(p.follow.proxies) ? p.follow.proxies.map((entry) => entry.display) : [],
		browserEgress: p.browserEgress,
		mustDirect: EGRESS_BROWSER_HARD_GATE
	});
	if (ids.length === 0) return null;
	return h("p", {
		className: "dshfs-hint",
		key: "egress-conflict",
		style: { color: "var(--dsw-alias-state-warn-primary, #b45309)" }
	}, t.egressConflictWarn + " " + ids.join(", "));
}
const WINDOW_MODES = [
	{
		value: "",
		key: "windowAuto"
	},
	{
		value: "headless",
		key: "windowHeadless"
	},
	{
		value: "headed",
		key: "windowHeaded"
	}
];
/**
* 按引擎的窗口形态（0.24.11 / task_C.5）。
*
* 为什么给整行下拉而不是开关：三态里 `auto` 与 `headless` 的区别正是「撞墙能不能弹窗」，
* 布尔表达不出来（0.24.9 之前正是这个坑）。空值 = 跟随档位默认，避免把默认值写死进配置。
*/
function windowModeBlock(p) {
	const t = p.t;
	if (p.onChangeBrowserWindowMode === void 0) return null;
	const table = p.browserWindowMode ?? {};
	const rows = EGRESS_BROWSER_DEFAULT_PROXY.map((id) => {
		const current = String(table[id] ?? "").trim().toLowerCase();
		const value = current === "headless" || current === "headed" ? current : "";
		return h("div", {
			style: ROW_STYLE$1,
			key: "win-" + id
		}, h("span", { style: {
			...NAME_STYLE,
			flex: "1 1 auto"
		} }, p.engineLabel(id)), h("select", {
			style: {
				font: "inherit",
				fontSize: "12px"
			},
			value,
			onChange: (event) => p.onChangeBrowserWindowMode?.(id, String(event?.target?.value ?? ""))
		}, WINDOW_MODES.map((option) => h("option", {
			value: option.value,
			key: option.key
		}, t[option.key]))));
	});
	return h("div", {
		className: "dshfs-field",
		key: "window-mode"
	}, h("div", { className: "dshfs-label" }, t.windowModeTitle), h("p", { className: "dshfs-hint" }, t.windowModeHint), h("p", { className: "dshfs-hint" }, t.windowModeGoogleHint), h("div", null, rows));
}
function poolBlock(p) {
	const t = p.t;
	const pool = p.pool;
	const rows = [];
	if (pool && pool.available !== false) for (const slot of pool.slots ?? []) {
		const headed = slot.headless === false;
		rows.push(h("div", {
			style: ROW_STYLE$1,
			key: "slot-" + slot.key
		}, h("span", { style: {
			...NAME_STYLE,
			flex: "1 1 auto"
		} }, slot.key), h("span", { style: NOTE_STYLE$1 }, "pid " + (slot.pid ?? "-") + " · :" + (slot.port ?? "-") + " · " + (slot.proxy ? slot.proxy : t.poolNoProxy)), h("span", { style: NOTE_STYLE$1 }, slotStateText(t, slot)), headed || p.onPoolHeaded === void 0 ? null : h("button", {
			type: "button",
			style: BTN_STYLE$1,
			disabled: p.poolBusySlot === slot.key,
			onClick: () => p.onPoolHeaded?.(slot.key),
			key: "btn"
		}, p.poolBusySlot === slot.key ? t.poolOpenBusy : t.poolOpenWindow)));
	}
	const body = pool === null || pool === void 0 ? h("p", { className: "dshfs-hint" }, t.poolRefreshing) : pool.available === false ? h("p", { className: "dshfs-hint" }, t.poolUnavailable + (pool.reason ? " — " + pool.reason : "")) : rows.length === 0 ? h("p", { className: "dshfs-hint" }, t.poolEmpty) : h("div", { style: {
		display: "flex",
		flexDirection: "column"
	} }, rows);
	return h("div", {
		className: "dshfs-field",
		key: "pool"
	}, h("div", { style: {
		display: "flex",
		alignItems: "center",
		justifyContent: "space-between",
		gap: "10px"
	} }, h("div", { className: "dshfs-label" }, t.poolTitle), h("button", {
		type: "button",
		style: BTN_STYLE$1,
		onClick: () => p.onPoolRefresh?.()
	}, t.poolRefresh)), body, p.poolMessage ? h("p", { className: "dshfs-hint" }, p.poolMessage) : null, h("p", { className: "dshfs-hint" }, t.poolHint));
}
/**
* 「代理与浏览器」区块的 children。
*
* 两层出口**永远分两块展示**：HTTP 层热生效、浏览器层冷启动生效。合并成一个输入框
* 是本计划从头到尾在防的那个错——用户改完浏览器层代理，下一次搜索却还是老出口，
* 因为 `--proxy-server` 是进程级参数，只在该槽冷启动时读一次。
*/
function proxySectionChildren(p) {
	const t = p.t;
	const disabled = p.ready !== true || p.saving === true;
	const httpRows = EGRESS_HTTP_DEFAULT_PROXY.map((id) => egressRow({
		key: "http-" + id,
		t,
		name: p.engineLabel(id),
		value: effectiveMode(p.engineEgress, id, EGRESS_HTTP_DEFAULT_PROXY),
		hardGate: false,
		disabled,
		onChange: (mode) => p.onChangeEngineEgress(id, mode)
	}));
	const httpGateRows = EGRESS_HTTP_HARD_GATE.map((id) => egressRow({
		key: "gate-http-" + id,
		t,
		name: p.engineLabel(id),
		value: "direct",
		hardGate: true,
		disabled,
		onChange: () => void 0
	}));
	const browserGateRows = EGRESS_BROWSER_HARD_GATE.map((id) => egressRow({
		key: "gate-browser-" + id,
		t,
		name: p.engineLabel(id),
		value: "direct",
		hardGate: true,
		disabled,
		onChange: () => void 0
	}));
	const browserRows = EGRESS_BROWSER_DEFAULT_PROXY.map((id) => egressRow({
		key: "browser-" + id,
		t,
		name: p.engineLabel(id),
		value: effectiveMode(p.browserEgress, id, EGRESS_BROWSER_DEFAULT_PROXY),
		note: t.tierHeaded,
		hardGate: false,
		disabled,
		onChange: (mode) => p.onChangeBrowserEgress(id, mode)
	}));
	return [
		h("p", {
			className: "dshfs-hint",
			key: "intro"
		}, t.proxyIntroHint),
		followBlock(p),
		conflictBlock(p, t),
		h("div", {
			className: "dshfs-field",
			key: "http-input"
		}, h("div", { className: "dshfs-label" }, p.follow && p.follow.source === "local" ? t.proxyHttpLabel + " · " + t.followLegacyActive : t.proxyHttpLabel), textInput({
			value: p.httpsProxy,
			placeholder: t.proxyHttpPh,
			disabled,
			onChange: p.onChangeHttpsProxy
		}), h("p", { className: "dshfs-hint" }, t.proxyHttpHint), p.follow && p.follow.source === "shared" ? h("p", {
			className: "dshfs-hint",
			key: "legacy-idle"
		}, t.followLegacyIdle) : null),
		h("div", {
			className: "dshfs-field",
			key: "browser-input"
		}, h("div", { className: "dshfs-label" }, t.proxyBrowserLabel), textInput({
			value: p.browserProxy,
			placeholder: t.proxyBrowserPh,
			disabled,
			onChange: p.onChangeBrowserProxy
		}), h("p", { className: "dshfs-hint" }, t.proxyBrowserHint)),
		probeBlock(p),
		tableBlock({
			title: t.tableHttpTitle,
			hint: t.tableHttpHint,
			gateHint: t.hardGateHint,
			rows: [...httpGateRows, ...httpRows]
		}),
		tableBlock({
			title: t.tableBrowserTitle,
			hint: t.tableBrowserHint,
			gateHint: t.hardGateHint,
			rows: [...browserGateRows, ...browserRows]
		}),
		windowModeBlock(p),
		poolBlock(p)
	];
}

// src/engines/tags.ts
/** slot 闭集顺序（设置页 chip 顺序）；轴顺序 browser,billing,network,captcha,slot。 */
const SLOT_ORDER = [
	"web",
	"news",
	"baike",
	"wiki",
	"image",
	"video",
	"shorts",
	"dev"
];
/** 5 条轴，顺序即设置页筛选条 UI 顺序（spec §1；slot 在 0.40.0 追加，排最后保持既有 4 轴顺序不漂）。 */
const TAG_AXES = [
	{
		id: "browser",
		values: ["browser-free", "no-browser"]
	},
	{
		id: "billing",
		values: [
			"free",
			"freemium",
			"paid"
		]
	},
	{
		id: "network",
		values: ["cn", "global"]
	},
	{
		id: "captcha",
		values: [
			"none",
			"low",
			"mid",
			"high"
		]
	},
	{
		id: "slot",
		values: SLOT_ORDER
	}
];
/** slot 的缺省值：矩阵里没写 slot 的引擎按 web 算（向量见 tagCounts/filterEnginesByTags）。 */
const SLOT_DEFAULT = "web";
/** 取某条轴上的有效值；slot 走缺省 web，其余轴缺失返回 undefined（交给筛选判否）。 */
function axisTagValue(tags, axis) {
	if (!tags) return void 0;
	if (axis === "slot") return tags.slot ?? "web";
	return tags[axis];
}
const ENGINE_TAGS = {
	ddg: {
		browser: "no-browser",
		billing: "free",
		network: "global",
		captcha: "mid",
		evidence: "HTML/Lite 端点偶发 anomaly 挑战（历史实测限流）"
	},
	"ddg-lite": {
		browser: "no-browser",
		billing: "free",
		network: "global",
		captcha: "mid",
		evidence: "同 ddg，Lite 端点挑战频率略低"
	},
	bing: {
		browser: "no-browser",
		billing: "free",
		network: "cn",
		captcha: "low",
		evidence: "国内直连可用；engineEgress 默认表按 cn"
	},
	searxng: {
		browser: "no-browser",
		billing: "free",
		network: "global",
		captcha: "low",
		evidence: "公网实例池部分实例有人机探测"
	},
	anysearch: {
		browser: "no-browser",
		billing: "free",
		network: "global",
		captcha: "none",
		evidence: "匿名公共额度，无验证"
	},
	exa: {
		browser: "no-browser",
		billing: "freemium",
		network: "global",
		captcha: "none",
		evidence: "MCP 匿名免费，key 约 $10/月额度"
	},
	tavily: {
		browser: "no-browser",
		billing: "freemium",
		network: "global",
		captcha: "none",
		evidence: "keyless 匿名 + 约 1k credits/月"
	},
	keenable: {
		browser: "no-browser",
		billing: "freemium",
		network: "global",
		captcha: "none",
		evidence: "公开 MCP 匿名，key 提额度"
	},
	firecrawl: {
		browser: "no-browser",
		billing: "freemium",
		network: "global",
		captcha: "none",
		evidence: "官方免 key 约 1000/月"
	},
	parallel: {
		browser: "no-browser",
		billing: "freemium",
		network: "global",
		captcha: "none",
		evidence: "官方 MCP 匿名额度"
	},
	perplexity: {
		browser: "no-browser",
		billing: "paid",
		network: "global",
		captcha: "none",
		evidence: "PERPLEXITY_API_KEY 必需，按 token 计费"
	},
	serpbase: {
		browser: "no-browser",
		billing: "freemium",
		network: "global",
		captcha: "none",
		evidence: "注册送 100 次"
	},
	serply: {
		browser: "no-browser",
		billing: "freemium",
		network: "global",
		captcha: "none",
		evidence: "新账户 30 天内 2500 次"
	},
	"deepseek-tools": {
		browser: "no-browser",
		billing: "paid",
		network: "cn",
		captcha: "none",
		evidence: "DEEPSEEK_API_KEY 按次计费"
	},
	"deepseek-image": {
		browser: "no-browser",
		billing: "paid",
		network: "cn",
		captcha: "none",
		slot: "image",
		evidence: "DEEPSEEK_API_KEY；DeepSeek Search API text_to_image/image_to_image，按成功请求计费"
	},
	"deepseek-official": {
		browser: "no-browser",
		billing: "paid",
		network: "cn",
		captcha: "none",
		evidence: "DEEPSEEK_API_KEY 按次计费"
	},
	you: {
		browser: "no-browser",
		billing: "freemium",
		network: "global",
		captcha: "none",
		evidence: "注册送额度"
	},
	baidu: {
		browser: "no-browser",
		billing: "freemium",
		network: "cn",
		captcha: "high",
		evidence: "千帆每日赠 50 次；控制台登录带高风险验证"
	},
	kimi: {
		browser: "no-browser",
		billing: "paid",
		network: "cn",
		captcha: "none",
		evidence: "MOONSHOT_API_KEY ~¥0.01/次"
	},
	aliyun: {
		browser: "no-browser",
		billing: "freemium",
		network: "cn",
		captcha: "none",
		evidence: "新用户 200 次免费包"
	},
	doubao: {
		browser: "no-browser",
		billing: "freemium",
		network: "cn",
		captcha: "none",
		evidence: "每月 500 次免费"
	},
	zhihu_global: {
		browser: "no-browser",
		billing: "paid",
		network: "cn",
		captcha: "none",
		evidence: "ZHIHU_API_KEY 按量"
	},
	zhihu_site: {
		browser: "no-browser",
		billing: "paid",
		network: "cn",
		captcha: "none",
		evidence: "ZHIHU_API_KEY 按量"
	},
	zhipu: {
		browser: "no-browser",
		billing: "paid",
		network: "cn",
		captcha: "none",
		evidence: "ZHIPU_API_KEY search_pro ~¥0.03/次"
	},
	bocha: {
		browser: "no-browser",
		billing: "freemium",
		network: "cn",
		captcha: "none",
		evidence: "注册送额度，约 ¥0.036/次"
	},
	metaso: {
		browser: "no-browser",
		billing: "freemium",
		network: "cn",
		captcha: "none",
		evidence: "注册送 5000 点"
	},
	openai: {
		browser: "no-browser",
		billing: "paid",
		network: "global",
		captcha: "none",
		evidence: "内置 web_search 按次计费"
	},
	gemini: {
		browser: "no-browser",
		billing: "paid",
		network: "global",
		captcha: "none",
		evidence: "Search grounding 按次计费"
	},
	claude: {
		browser: "no-browser",
		billing: "paid",
		network: "global",
		captcha: "none",
		evidence: "服务端 web_search 按次计费"
	},
	grok: {
		browser: "no-browser",
		billing: "paid",
		network: "global",
		captcha: "none",
		evidence: "XAI_API_KEY token+工具计费"
	},
	so360: {
		browser: "no-browser",
		billing: "free",
		network: "cn",
		captcha: "none",
		evidence: "免 key HTTP 直连实测 10/10"
	},
	"so360-baike": {
		browser: "no-browser",
		billing: "free",
		network: "cn",
		captcha: "none",
		slot: "baike",
		evidence: "baike.so.com/doc 直链免 key"
	},
	"so360-image": {
		browser: "no-browser",
		billing: "free",
		network: "cn",
		captcha: "none",
		slot: "image",
		evidence: "image.so.com JSON 通道免 key"
	},
	"so360-news": {
		browser: "no-browser",
		billing: "free",
		network: "cn",
		captcha: "low",
		slot: "news",
		evidence: "news.so.com 免 key，偶发反爬"
	},
	baidu_browser: {
		browser: "browser-free",
		billing: "free",
		network: "cn",
		captcha: "low",
		evidence: "0.22.0-rc.2 真机 10/11；cookie 复用"
	},
	so360_browser: {
		browser: "browser-free",
		billing: "free",
		network: "cn",
		captcha: "mid",
		evidence: "0.22.0-rc.2 冗余通道，仅显式点名"
	},
	sogou_browser: {
		browser: "browser-free",
		billing: "free",
		network: "cn",
		captcha: "high",
		evidence: "0.22.0-rc.2 真机 4/4 图片点选验证码，人工过一次 cookie 复用 2-3 次"
	},
	yandex_browser: {
		browser: "browser-free",
		billing: "free",
		network: "global",
		captcha: "high",
		evidence: "0.23.0-rc.5 有头+代理 200/10 真链；无头必撞 SmartCaptcha"
	},
	mojeek_browser: {
		browser: "browser-free",
		billing: "free",
		network: "global",
		captcha: "high",
		evidence: "0.23.0-rc.8 真机 10/10（人工过一次验证码）"
	},
	ecosia_browser: {
		browser: "browser-free",
		billing: "free",
		network: "global",
		captcha: "high",
		evidence: "0.23.0-rc.9 真机 10/10（人工过一次验证码）"
	},
	brave_browser: {
		browser: "browser-free",
		billing: "free",
		network: "global",
		captcha: "mid",
		evidence: "0.23.0-rc.11 主结果为 /go/v1 跟踪壳，仅 cluster 卡带真 href"
	},
	google_browser: {
		browser: "browser-free",
		billing: "free",
		network: "global",
		captcha: "high",
		evidence: "0.24.10 udm=14 Web 档；无头命中 reCAPTCHA 明确报 bot-wall，显式点名才跑"
	},
	google_hk_browser: {
		browser: "browser-free",
		billing: "free",
		network: "global",
		captcha: "high",
		evidence: "2026-12-04 有头实测 20 rows；HK 域显式落点，与 google_browser 的区别是「明确要 HK 结果」而非被重定向"
	},
	bing_browser: {
		browser: "browser-free",
		billing: "free",
		network: "cn",
		captcha: "low",
		evidence: "0.41.4 真机 10/10 行（h2/h2 a/.b_caption p 各 10/10）；接续档，仅 bing 降级时插入一次"
	},
	baidu_news_browser: {
		browser: "browser-free",
		billing: "free",
		network: "cn",
		captcha: "low",
		slot: "news",
		evidence: "2026-12-21 真机 10 卡（.result-op.c-container×9 + .result.old-pmd×1），标题 h3，href 直链，无滑块"
	},
	baidu_baike_browser: {
		browser: "browser-free",
		billing: "free",
		network: "cn",
		captcha: "low",
		slot: "baike",
		evidence: "2026-12-21 真机 10 卡（.search-list-item.J-search-list-item），标题 a.result-title，摘要 .result-content，item 直链"
	},
	baidu_image_browser: {
		browser: "browser-free",
		billing: "free",
		network: "cn",
		captcha: "low",
		slot: "image",
		evidence: "2026-12-21 真机 30 cell / 20 张带 alt 图；url=detail href 的 fromurl（源页）→ objurl 兜底"
	},
	baidu_video_browser: {
		browser: "browser-free",
		billing: "free",
		network: "cn",
		captcha: "low",
		slot: "video",
		evidence: "2026-12-21 真机 10 卡（div.video_list.video_short），标题 .video-title；href 是 baidu.com/link 壳 → resolveLinks 解析"
	},
	sogou_news_browser: {
		browser: "browser-free",
		billing: "free",
		network: "cn",
		captcha: "high",
		slot: "news",
		evidence: "2026-12-21 真机 ego-lite 9 张新闻卡（li.result-card-wrap，.news-title）；新 Chrome profile 仍会 302 /captcha → 需人工过验证"
	},
	so360_video_browser: {
		browser: "browser-free",
		billing: "free",
		network: "cn",
		captcha: "none",
		slot: "video",
		evidence: "2026-12-21 真机 tv.360kan.com/s?q= 20 张 a.v-item 视频卡（.v-item__title/.v-item__extra），来源+日期+时长"
	},
	google_video_browser: {
		browser: "browser-free",
		billing: "free",
		network: "global",
		captcha: "high",
		slot: "video",
		evidence: "2026-12-21 二轮 ego 代理出口实测 udm=vids：h3 ×10，卡片 div.PmEWq.wHYlTd 带 data-curl/data-surl/data-pubr（真链如 youtube.com/watch?v=…）；需外部代理出口，否则 /sorry"
	},
	google_shorts_browser: {
		browser: "browser-free",
		billing: "free",
		network: "global",
		captcha: "high",
		slot: "shorts",
		evidence: "2026-12-21 二轮 ego 代理出口实测 udm=39：9 张 Shorts 卡 div.WVV5ke[data-curl][data-surl][data-vid]（无 h3），真链 youtube.com/shorts/<vid>；三十轮 headless Edge 经本地代理真机落盘 8 卡（vertical-google-shorts-live.html）验证行抽取；需外部代理出口，否则 /sorry"
	},
	google_image_browser: {
		browser: "browser-free",
		billing: "free",
		network: "global",
		captcha: "high",
		slot: "image",
		evidence: "2026-12-21 真机落盘 udm=2（headless Edge 经代理 30987，2.0 MB）：100 张 div.vEWxFf，data-lpage 100/100 为绝对源页 URL（0 个 google 域），img.HsbbGb[alt] 100/100 非空；a[href] 是 /goto 壳不取；需外部代理出口，否则 /sorry"
	},
	google_news_browser: {
		browser: "browser-free",
		billing: "free",
		network: "global",
		captcha: "high",
		slot: "news",
		evidence: "2026-12-21 真机落盘 tbm=nws（headless Edge 经代理 30987，424,156 字节）：10 张 div[data-news-cluster-id][data-news-doc-id] 卡 + a.aJWbwf href=/goto?url=…&gsessionid=… 壳；同出口 curl 实测 302 → 发布方真链（resolveLinks 逐条跟随）；需代理出口"
	},
	degoog: {
		browser: "no-browser",
		billing: "free",
		network: "global",
		captcha: "none",
		evidence: "0.25.0：自建实例池（需自己部署）；实例级冷却，无实例=不可用"
	},
	brave_api: {
		browser: "no-browser",
		billing: "freemium",
		network: "global",
		captcha: "none",
		evidence: "0.26.0：官方 API $5/1000 次；与 brave_browser 同名不同 id（避开 egress 拒发表）"
	},
	serper: {
		browser: "no-browser",
		billing: "freemium",
		network: "global",
		captcha: "none",
		evidence: "0.27.0：注册送额度；鉴权头 X-API-KEY（非 Bearer），tbs 时间桶"
	},
	outcrawl: {
		browser: "no-browser",
		billing: "paid",
		network: "global",
		captcha: "none",
		evidence: "0.28.0：按量付费，POST + Bearer，无时间参数"
	},
	google: {
		browser: "no-browser",
		billing: "freemium",
		network: "global",
		captcha: "none",
		evidence: "0.29.0：CSE v1，$5/1000 次且 100 次/日免费；key+cx 双凭据必备"
	},
	yandex_api: {
		browser: "no-browser",
		billing: "paid",
		network: "global",
		captcha: "none",
		evidence: "0.30.0：云 API 按量；Authorization: Api-Key + folderId，显式专用"
	},
	yuanbao: {
		browser: "no-browser",
		billing: "paid",
		network: "cn",
		captcha: "none",
		evidence: "0.31.0：腾讯 WSA 按量；显式专用 + 直连硬闸"
	},
	specstream: {
		browser: "no-browser",
		billing: "paid",
		network: "global",
		captcha: "none",
		evidence: "0.32.0：按量付费，GET + Bearer，无时间参数，显式专用"
	},
	tapline: {
		browser: "no-browser",
		billing: "paid",
		network: "global",
		captcha: "none",
		evidence: "0.33.0：Brave 结果代理，x-api-key，freshness 与 date_from 不混用"
	},
	tinyfish: {
		browser: "no-browser",
		billing: "paid",
		network: "global",
		captcha: "none",
		evidence: "0.34.0：按量付费；X-API-Key + after_date"
	},
	jina: {
		browser: "no-browser",
		billing: "freemium",
		network: "global",
		captcha: "none",
		evidence: "0.35.0：Reader 搜索，免费额度按 token 计；Bearer，无时间参数"
	},
	wechat: {
		browser: "no-browser",
		billing: "free",
		network: "cn",
		captcha: "high",
		evidence: "0.36.0：搜狗微信 SERP 免 key；/link 签名链单次有效，偶发验证码，默认关"
	},
	toutiao: {
		browser: "no-browser",
		billing: "free",
		network: "cn",
		captcha: "mid",
		evidence: "0.37.0：头条搜索免 key；JSON island 正反序双扫，默认关"
	},
	agy: {
		browser: "no-browser",
		billing: "free",
		network: "global",
		captcha: "none",
		evidence: "0.38.0：本地 CLI 免 key；commandOnPath 门控，无 CLI 跳过"
	},
	yahoo: {
		browser: "no-browser",
		billing: "free",
		network: "global",
		captcha: "low",
		evidence: "0.40.0：外源移植；本机直连 000 未验证，r.search.yahoo.com /RU= 跳转壳需解；外网档"
	},
	yahoojp: {
		browser: "no-browser",
		billing: "free",
		network: "global",
		captcha: "low",
		evidence: "0.40.0：外源移植；本机直连 000 未验证；div.sw-Card.Algo，时间档 vd=d|w|m1|y"
	},
	seznam: {
		browser: "no-browser",
		billing: "free",
		network: "global",
		captcha: "none",
		evidence: "0.40.0：本机实测 200/165KB，ftxt-organic 8 条；结果在 script#renderer-state-data 的 JSON 里"
	},
	naver: {
		browser: "no-browser",
		billing: "free",
		network: "global",
		captcha: "low",
		evidence: "0.40.0：本机实测 200/1.1MB，fds-web-doc-root 14 条；正文含 h-captcha 须走 fetchRaw"
	},
	daum: {
		browser: "no-browser",
		billing: "free",
		network: "global",
		captcha: "low",
		evidence: "0.40.0：外源移植；本机直连 000 未验证；c-card/c-doc-web 立方卡 + 经典列表兜底"
	},
	bilibili: {
		browser: "no-browser",
		billing: "free",
		network: "cn",
		captcha: "none",
		slot: "video",
		evidence: "0.40.0：本机实测 code=0，video 组 20 条；免 cookie（合成 buvid3 非必需），mp4 直链"
	},
	googlenews: {
		browser: "no-browser",
		billing: "free",
		network: "global",
		captcha: "none",
		slot: "news",
		evidence: "0.40.0：外源移植；本机 news.google.com 000 未验证；RSS 2.0，时间档走 q 的 when:"
	},
	mwmbl: {
		browser: "no-browser",
		billing: "free",
		network: "global",
		captcha: "none",
		evidence: "0.40.0：本机实测 200，JSON 数组；开源小网站索引，对端 pool_role=reserve，rps 1.0"
	},
	"sogou-video": {
		browser: "no-browser",
		billing: "free",
		network: "cn",
		captcha: "high",
		slot: "video",
		evidence: "0.40.0：2026-12-03 本机探针 v.sogou.com/v 直连 20/20 卡，/vc/np 小写 base32 解出真链（bilibili 等）；偶发反爬需 cookie 复用"
	},
	wikipedia: {
		browser: "no-browser",
		billing: "free",
		network: "global",
		captcha: "none",
		slot: "wiki",
		evidence: "0.40.0 E1：同代理下 zh|en.wikipedia API 200（需自定义 UA，无 UA 429）；list=search + utf8=1，复用 platform.ts"
	},
	stackoverflow: {
		browser: "no-browser",
		billing: "free",
		network: "global",
		captcha: "none",
		slot: "dev",
		evidence: "0.40.0 E1：api.stackexchange.com/2.3/search/advanced 直连 200/22KB，配额在 body(quota_remaining)；与 platform_search 同 URL 去重"
	},
	csdn: {
		browser: "no-browser",
		billing: "free",
		network: "cn",
		captcha: "none",
		slot: "dev",
		evidence: "0.40.0 E1：so.csdn.net/api/v3/search JSON 直连 200（顺序 30/30）；页面 HTML 是 SPA 壳不可抽；并发 ≤2，502/444 归 transient"
	},
	so_51cto: {
		browser: "no-browser",
		billing: "free",
		network: "cn",
		captcha: "high",
		slot: "dev",
		evidence: "0.40.0 E3 blocked：so.51cto.com `_0x` 混淆 + `EO_Bot_Ssid` 反爬壳，仅登记不发请求（spec §6：无 E1 禁写选择器）"
	}
};
/** 取标签；未知 id 返回全 no-browser/unknown 安全壳（不抛，UI 侧直接画）。 */
function tagsForEngine(id) {
	return ENGINE_TAGS[id] || {
		browser: "no-browser",
		billing: "free",
		network: "global",
		captcha: "none",
		evidence: "unknown engine id"
	};
}
/** 跨轴 AND、轴内 OR（spec R4）；filter 空/缺 = 不筛选原样返回。 */
function filterEnginesByTags(list, filter) {
	if (!filter) return [...list];
	const axes = Object.keys(filter).filter((axis) => Array.isArray(filter[axis]) && filter[axis].length > 0);
	if (!axes.length) return [...list];
	return list.filter((item) => {
		const tags = ENGINE_TAGS[item.id];
		if (!tags) return false;
		return axes.every((axis) => {
			const values = filter[axis];
			const value = axisTagValue(tags, axis);
			return value !== void 0 && values.includes(value);
		});
	});
}
/** 按轴统计各标签值数量（筛选条 chip 计数用）。 */
function tagCounts(list) {
	const out = {};
	for (const axis of TAG_AXES) {
		out[axis.id] = {};
		for (const value of axis.values) out[axis.id][value] = 0;
	}
	for (const item of list || []) {
		const tags = ENGINE_TAGS[item.id];
		if (!tags) continue;
		for (const axis of TAG_AXES) {
			const value = axisTagValue(tags, axis.id);
			if (value !== void 0 && value in out[axis.id]) out[axis.id][value] += 1;
		}
	}
	return out;
}

// src/engines/failure-classes.ts
const FAILURE_CLASS_META = [
	{
		id: "quota",
		labelKey: "classQuota"
	},
	{
		id: "auth",
		labelKey: "classAuth"
	},
	{
		id: "bot-wall",
		labelKey: "classBotWall"
	},
	{
		id: "low-relevance",
		labelKey: "classLowRelevance"
	},
	{
		id: "transient",
		labelKey: "classTransient"
	},
	{
		id: "invalid-response",
		labelKey: "classInvalidResponse"
	},
	{
		id: "unknown",
		labelKey: "classUnknown"
	}
];
const FAILURE_CLASSES = FAILURE_CLASS_META.map((cls) => cls.id);
const DEFAULT_FALLBACK_ON = [...FAILURE_CLASSES];
const FALLBACK_ON_VERSION = 2;
const normalizeFallbackOn = (value) => {
	if (!Array.isArray(value)) return [...DEFAULT_FALLBACK_ON];
	return [...new Set(value.filter((id) => typeof id === "string" && FAILURE_CLASSES.includes(id)))];
};
const migrateFallbackOn = (value, version) => {
	if (!Array.isArray(value)) return [...DEFAULT_FALLBACK_ON];
	const normalized = normalizeFallbackOn(value);
	if ((typeof version === "number" && Number.isFinite(version) ? version : 1) < 2) return normalizeFallbackOn([...normalized, "low-relevance"]);
	return normalized;
};

// src/engines/route.ts
const BROWSER_TIER_ENGINES = [
	"baidu_browser",
	"so360_browser",
	"sogou_browser",
	"yandex_browser",
	"mojeek_browser",
	"ecosia_browser",
	"brave_browser",
	"google_browser",
	"google_hk_browser",
	"bing_browser",
	"baidu_news_browser",
	"baidu_baike_browser",
	"baidu_image_browser",
	"baidu_video_browser",
	"sogou_news_browser",
	"so360_video_browser",
	"google_video_browser",
	"google_shorts_browser",
	"google_image_browser",
	"google_news_browser"
];
const ALL_ENGINES = [
	"ddg",
	"ddg-lite",
	"bing",
	"searxng",
	"anysearch",
	"exa",
	"tavily",
	"keenable",
	"firecrawl",
	"parallel",
	"perplexity",
	"serpbase",
	"serply",
	"deepseek-tools",
	"deepseek-image",
	"deepseek-official",
	"you",
	"baidu",
	"kimi",
	"aliyun",
	"doubao",
	"zhihu_global",
	"zhihu_site",
	"zhipu",
	"bocha",
	"metaso",
	"openai",
	"gemini",
	"claude",
	"grok",
	"so360",
	"so360-baike",
	"so360-image",
	"so360-news",
	...BROWSER_TIER_ENGINES,
	"degoog",
	"brave_api",
	"serper",
	"outcrawl",
	"google",
	"yandex_api",
	"yuanbao",
	"specstream",
	"tapline",
	"tinyfish",
	"jina",
	"wechat",
	"toutiao",
	"agy",
	"yahoo",
	"yahoojp",
	"seznam",
	"naver",
	"daum",
	"bilibili",
	"googlenews",
	"mwmbl",
	"sogou-video",
	"wikipedia",
	"stackoverflow",
	"csdn",
	"so_51cto"
];
const EXPLICIT_ONLY_ENGINES = [
	"openai",
	"gemini",
	"claude",
	"grok",
	"so360_browser",
	"sogou_browser",
	"yandex_browser",
	"mojeek_browser",
	"ecosia_browser",
	"brave_browser",
	"google_browser",
	"google_hk_browser",
	"yandex_api",
	"yuanbao",
	"specstream",
	"tapline",
	"agy",
	"wechat",
	"toutiao",
	"yahoo",
	"yahoojp",
	"seznam",
	"naver",
	"daum",
	"googlenews",
	"sogou-video",
	"wikipedia",
	"stackoverflow",
	"csdn",
	"so_51cto",
	"baidu_news_browser",
	"baidu_baike_browser",
	"baidu_image_browser",
	"baidu_video_browser",
	"sogou_news_browser",
	"so360_video_browser",
	"google_video_browser",
	"google_shorts_browser",
	"google_image_browser",
	"google_news_browser",
	"deepseek-image"
];
const CONTINUATION_ONLY_ENGINES = ["bing_browser"];

// src/engines/selection.ts
function seedToSource(seed) {
	const tags = ENGINE_TAGS[seed.engine];
	return {
		engine: seed.engine,
		evidence: seed.evidence,
		hitRate: seed.hitRate ?? "unmeasured",
		captchaRisk: tags?.captcha ?? "high",
		latencyMs: seed.latencyMs ?? null
	};
}
const PREFERRED_SEEDS = {
	web: {
		cn: [
			{
				engine: "bing",
				evidence: "ENGINE_TAGS bing：国内直连可用；fallback 默认链成员（R8 实测排序 bing 居首）"
			},
			{
				engine: "baidu_browser",
				evidence: "0.22.0-rc.2 真机 10/11；cookie 复用；国内 web 浏览器档（R8 排序 baidu_browser/so360）"
			},
			{
				engine: "so360",
				evidence: "ENGINE_TAGS so360：免 key HTTP 直连实测 10/10"
			}
		],
		global: [
			{
				engine: "exa",
				evidence: "R8 初版排序首位；API 源结果多为直达内容页（spec R9 现象）"
			},
			{
				engine: "tavily",
				evidence: "R8 初版排序第二；API 源"
			},
			{
				engine: "searxng",
				evidence: "R8 初版排序第三；公网实例池"
			},
			{
				engine: "ddg",
				evidence: "R8 初版排序第四；HTML 端点偶发 anomaly 挑战"
			}
		]
	},
	news: {
		cn: [
			{
				engine: "so360-news",
				evidence: "HTTP JSON 直连免 key（so360-news）；news.so.com 偶发反爬（ENGINE_TAGS captcha low）"
			},
			{
				engine: "sogou_news_browser",
				evidence: "2026-12-21 ego-lite 9 卡（zixun 入口 .news-title）；新 profile 302 /captcha → 风险高需人工"
			},
			{
				engine: "baidu_news_browser",
				evidence: "2026-12-21 真机 live 10 行 4062ms，无滑块（findings 2026-12-21 REPORT）",
				latencyMs: 4062
			}
		],
		global: [{
			engine: "googlenews",
			evidence: "RSS 2.0 外源移植；2026-12-21 经代理 200/100 条且 extractGoogleNews 可解；同日修复 fetchRaw 未解包 withProxyFallback.value 的 P0（测试 test/fetch-raw-proxy.test.mjs：经代理返回真实 status/html），经代理路径可用"
		}, {
			engine: "google_news_browser",
			evidence: "2026-12-21 真机落盘 tbm=nws（headless Edge 经代理 30987，424,156 字节）：10 张卡 div[data-news-cluster-id][data-news-doc-id] + a.aJWbwf，/goto?url=…&gsessionid=… 壳由 resolveLinks 逐条跟随（同出口 curl 实测 302 → 发布方真链），默认展开 5 条；需代理出口",
			latencyMs: null
		}]
	},
	baike: { cn: [{
		engine: "so360-baike",
		evidence: "baike.so.com/doc 直链免 key（ENGINE_TAGS so360-baike）"
	}, {
		engine: "baidu_baike_browser",
		evidence: "2026-12-21 真机 live 10 行 4120ms，词条直达（findings 2026-12-21 REPORT）",
		latencyMs: 4120
	}] },
	wiki: { global: [{
		engine: "wikipedia",
		evidence: "同代理下 zh|en API 200（需自定义 UA）；list=search，按查询语种选 zh/en；network=global"
	}] },
	image: {
		cn: [{
			engine: "so360-image",
			evidence: "image.so.com JSON 通道免 key；2026-12-21 改 sn=0&rn=N 后真机 10 行 ≈550ms（task_7.2）",
			latencyMs: 550
		}, {
			engine: "baidu_image_browser",
			evidence: "2026-12-21 真机 live 10 行 3078ms；30 cell / 20 张带 alt，真链取 detail href 的 objurl（G2）",
			latencyMs: 3078
		}],
		global: [{
			engine: "google_image_browser",
			evidence: "2026-12-21 真机落盘 udm=2（headless Edge 经代理 30987）：100 张 div.vEWxFf[data-lpage] 即源页 URL（0 google 域），img.HsbbGb[alt] 即标题；需代理出口",
			latencyMs: null
		}]
	},
	video: {
		global: [{
			engine: "google_video_browser",
			evidence: "2026-12-21 二轮 ego 代理出口实测 udm=vids：h3 ×10，卡片 data-curl/data-surl 即真链（YouTube 等）；HTTP 档 google video 未接入",
			latencyMs: null
		}],
		cn: [
			{
				engine: "sogou-video",
				evidence: "HTTP 直连 /vc/np 小写 base32 解真链 20/20；2026-12-21 取向重写后真机 10 行（task_7.3）；偶发反爬 captcha high"
			},
			{
				engine: "bilibili",
				evidence: "本机实测 code=0，video 组 20 条，mp4 直链（ENGINE_TAGS bilibili）"
			},
			{
				engine: "so360_video_browser",
				evidence: "2026-12-21 真机 tv.360kan.com 20 张真视频卡；live 10 行 ok（task_0.13/G7）"
			},
			{
				engine: "baidu_video_browser",
				evidence: "2026-12-21 真机 live 10 行 9909ms；href 是 baidu.com/link 壳，由 resolveLinks 逐条换真链（task_4.7）",
				latencyMs: 9909
			}
		]
	},
	shorts: { global: [{
		engine: "google_shorts_browser",
		evidence: "2026-12-21 二轮 ego 代理出口实测 udm=39：9 张 Shorts 卡（div.WVV5ke[data-curl][data-surl][data-vid]），真链 youtube.com/shorts/<vid>；HTTP 档 google shorts 未接入",
		latencyMs: null
	}] },
	dev: {}
};
/** 有序首选源表（slot → network → 有序条目）。每个条目带证据/命中率/验证码风险/时延。 */
const PREFERRED_SOURCES = Object.fromEntries(SLOT_ORDER.map((slot) => [slot, Object.fromEntries(Object.entries(PREFERRED_SEEDS[slot] ?? {}).map(([net, seeds]) => [net, seeds.map(seedToSource)]))]));
/** 按 ENGINE_TAGS 的 slot×network 解析候选（纯函数；不读配置、不发请求）。 */
/** 0.41.85（R8 / task_8.5）：某 (slot, network) 格的**默认候选池**（有序）：PREFERRED_SOURCES 列出的引擎在前，其余标签命中且非 EXPLICIT_ONLY / CONTINUATION_ONLY 的按 ALL_ENGINES 追加。设置页覆盖只能在这个池内重排。 */
function defaultCellCandidates(slot, net) {
	const ordered = (PREFERRED_SOURCES[slot]?.[net] ?? []).map((e) => e.engine).filter((id) => ALL_ENGINES.includes(id));
	const listed = new Set(ordered);
	for (const id of ALL_ENGINES) {
		if (listed.has(id)) continue;
		const tags = ENGINE_TAGS[id];
		if (!tags) continue;
		if ((tags.slot ?? "web") !== slot || tags.network !== net) continue;
		if (EXPLICIT_ONLY_ENGINES.includes(id) || CONTINUATION_ONLY_ENGINES.includes(id)) continue;
		ordered.push(id);
		listed.add(id);
	}
	return ordered;
}
/** 生效顺序：覆盖表里该格的条目先按用户顺序（只收默认池内、已注册、且标签属于本格的引擎）；池内其余引擎按默认顺序补齐。池外的引擎/未知 id 一律忽略——覆盖只能重排，不能把引擎塞进不属于它的格。 */
function effectiveCellCandidates(slot, net, overrides) {
	const pool = defaultCellCandidates(slot, net);
	if (pool.length === 0) return pool;
	const wanted = overrides && typeof overrides === "object" ? overrides[`${slot}|${net}`] : void 0;
	if (!Array.isArray(wanted) || wanted.length === 0) return pool;
	const allowed = new Set(pool);
	const out = [];
	for (const item of wanted) if (typeof item === "string" && allowed.has(item) && !out.includes(item)) out.push(item);
	if (out.length === 0) return pool;
	for (const id of pool) if (!out.includes(id)) out.push(id);
	return out;
}
/** 0.41.85（task_8.5）：把某格的引擎在生效顺序里上移/下移 delta 位（仅相邻交换，越界不动），返回新的覆盖表副本。新顺序若与默认池一致 → 删除该格覆盖（配置保持最小、空表即默认）。不改入参。 */
function moveCellEngine(overrides, slot, net, engine, delta) {
	const next = { ...overrides && typeof overrides === "object" ? overrides : {} };
	const key = `${slot}|${net}`;
	const eff = effectiveCellCandidates(slot, net, next);
	const from = eff.indexOf(engine);
	const to = from + (Number.isFinite(delta) ? Math.trunc(delta) : 0);
	if (from < 0 || to < 0 || to >= eff.length || to === from) return next;
	const moved = eff.slice();
	moved[from] = eff[to];
	moved[to] = engine;
	if (moved.join("\0") === defaultCellCandidates(slot, net).join("\0")) delete next[key];
	else next[key] = moved;
	return next;
}
/** 0.41.85（task_8.5）：把某格恢复为默认顺序（删除该格覆盖）。返回新副本，不改入参。 */
function resetCellOrder(overrides, slot, net) {
	const next = { ...overrides && typeof overrides === "object" ? overrides : {} };
	delete next[`${slot}|${net}`];
	return next;
}

// src/client/slot-order-panel.ts
/**
* src/client/slot-order-panel.ts — 设置页「类型 × 地区 默认顺序」面板（0.41.85 · R8 / task_8.5）。
*
* 与引擎卡片的 TagFilterBar（展示筛选）刻意分开：这里改的是 `preferredSources` 运行时配置——
* 每个 (slot, network) 格内引擎的默认尝试顺序；候选池本身仍由 ENGINE_TAGS × PREFERRED_SOURCES 决定，
* 面板只能重排池内引擎，不能把引擎塞进别的格（跨格由 selection.ts 的纯函数再次过滤，不信任前端）。
*/
const ZH = {
	sec_slotOrder: "类型 × 地区 默认顺序",
	slotOrderHint: "按「结果类型(slot) × 网络地区(network)」调整默认尝试顺序（高级搜索传 slot/network 时生效）。只重排该格已有候选；禁用、缺 key、浏览器门控仍会跳过对应引擎。与上方引擎卡片的标签筛选互不影响。",
	slotOrderCustom: "已自定义",
	slotOrderDefault: "默认顺序",
	slotOrderUp: "上移",
	slotOrderDown: "下移",
	slotOrderReset: "恢复默认",
	slotOrderNetCn: "国内 · cn（直连）",
	slotOrderNetGlobal: "海外 · global（代理）",
	slotOrderNone: "该格暂无可用候选（尚无已注册引擎）。"
};
const EN = {
	sec_slotOrder: "Slot × network default order",
	slotOrderHint: "Adjust the default try order for each (result slot × network region); used when advanced_search passes slot/network. Only reorders engines already in that cell's candidate pool - disabled engines, missing keys and the browser-tier gate still skip engines. Independent from the tag filter chips on the engine cards above.",
	slotOrderCustom: "customised",
	slotOrderDefault: "default order",
	slotOrderUp: "Up",
	slotOrderDown: "Down",
	slotOrderReset: "Reset",
	slotOrderNetCn: "Domestic · cn (direct)",
	slotOrderNetGlobal: "Overseas · global (proxy)",
	slotOrderNone: "No candidates registered for this cell yet."
};
const SLOT_ORDER_COPY = {
	zh: ZH,
	en: EN
};
const BTN_STYLE = {
	font: "inherit",
	fontSize: "12px",
	cursor: "pointer",
	border: "1px solid var(--dsw-alias-border-l2, rgba(127,127,127,.35))",
	background: "none",
	color: "inherit",
	borderRadius: "8px",
	padding: "2px 8px",
	flex: "0 0 auto"
};
const ROW_STYLE = {
	display: "flex",
	alignItems: "center",
	gap: "8px",
	padding: "4px 0",
	fontSize: "12px"
};
const NOTE_STYLE = {
	fontSize: "12px",
	opacity: .72
};
/** 面板主体：每格一行（类型 × 地区），列出生效顺序与上移/下移/恢复默认。 */
function slotOrderSectionChildren(p) {
	const t = p.t ?? ZH;
	const cells = [];
	for (const slot of SLOT_ORDER) for (const net of ["cn", "global"]) {
		const key = slot + "|" + net;
		const overridden = Array.isArray(p.preferredSources?.[key]);
		const eff = effectiveCellCandidates(slot, net, p.preferredSources);
		if (defaultCellCandidates(slot, net).length === 0 && eff.length === 0 && !overridden) continue;
		const slotName = p.slotLabels?.[slot] ?? slot;
		const netName = net === "cn" ? t.slotOrderNetCn : t.slotOrderNetGlobal;
		const rows = eff.map((id, index) => react.createElement("div", {
			style: ROW_STYLE,
			key
		}, react.createElement("span", { style: {
			...NOTE_STYLE,
			flex: "0 0 auto"
		} }, String(index + 1) + "."), react.createElement("span", { style: { flex: "1 1 auto" } }, p.engineLabel(id)), react.createElement("button", {
			type: "button",
			style: BTN_STYLE,
			disabled: p.disabled || index === 0,
			"aria-label": t.slotOrderUp + " " + id,
			onClick: () => p.onMove(slot, net, id, -1)
		}, "↑"), react.createElement("button", {
			type: "button",
			style: BTN_STYLE,
			disabled: p.disabled || index === eff.length - 1,
			"aria-label": t.slotOrderDown + " " + id,
			onClick: () => p.onMove(slot, net, id, 1)
		}, "↓")));
		cells.push(react.createElement("div", {
			className: "dshfs-field",
			key: "slot-order-" + key,
			"data-slot-order-cell": key
		}, react.createElement("div", { className: "dshfs-label" }, slotName + " · " + netName + (overridden ? " · " + t.slotOrderCustom : "")), eff.length === 0 ? react.createElement("p", { className: "dshfs-hint" }, t.slotOrderNone) : react.createElement("div", { "data-slot-order-list": key }, rows), overridden ? react.createElement("button", {
			type: "button",
			style: BTN_STYLE,
			disabled: p.disabled,
			onClick: () => p.onReset(slot, net)
		}, t.slotOrderReset) : null));
	}
	return [react.createElement("p", {
		className: "dshfs-hint",
		key: "slot-order-hint"
	}, t.slotOrderHint), ...cells];
}

// src/engines/batch-engines.ts
/**
* @param currentDisabled 当前 disabledEngines（原样，不修改）
* @param hits 当前筛选命中的引擎 id（调用方已剔除 auto/multi）
* @param allEngineIds 全部可选引擎 id（调用方已剔除 auto/multi），用于全局启用数护栏
* @param wantEnabled true=批量启用，false=批量禁用
*/
function computeBatchToggle(currentDisabled, hits, allEngineIds, wantEnabled) {
	const prev = Array.isArray(currentDisabled) ? currentDisabled : [];
	const hitSet = new Set(Array.isArray(hits) ? hits : []);
	const hitList = (Array.isArray(hits) ? hits : []).filter((id) => hitSet.has(id));
	if (hitList.length === 0) return {
		nextDisabled: [...prev],
		skipped: 0,
		changed: false
	};
	if (wantEnabled) {
		const next = prev.filter((id) => !hitSet.has(id));
		return {
			nextDisabled: next,
			skipped: 0,
			changed: next.length !== prev.length
		};
	}
	const enabledOutsideHits = (Array.isArray(allEngineIds) ? allEngineIds : []).filter((id) => !prev.includes(id) && !hitSet.has(id)).length;
	const next = [...prev];
	let skipped = 0;
	for (const id of hitList) {
		if (prev.includes(id)) continue;
		if (enabledOutsideHits + skipped === 0) {
			skipped += 1;
			continue;
		}
		next.push(id);
	}
	return {
		nextDisabled: next,
		skipped,
		changed: next.length !== prev.length
	};
}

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

// src/client/ui.ts
const BRIDGE_PREFIX = "/api/dsh-union-search-settings";
const NS = "web-search-free";
const PRIORITY_DROP_BLOCKED = { blocked: true };
const I18N = {
	zh: {
		description: "Union Search —— 免 API key 免费引擎（Bing / DuckDuckGo / AnySearch / SearXNG / Exa / Tavily / Keenable / Firecrawl / Parallel）+ 多种专业付费搜索 API（Perplexity / DeepSeek 官方 / Kimi / 智谱 / 博查 / 秘塔 / 豆包 / You.com / OpenAI / Gemini / Claude / Grok 等）",
		unsaved: "未保存",
		syncIdle: "已同步",
		syncPending: "待同步",
		syncSaving: "同步中…",
		syncSaved: "已同步",
		syncConflict: "冲突已刷新",
		syncError: "同步失败",
		syncRetry: "重试",
		allSync: "全部同步",
		syncHint: "改动即保存：按字段提交（带 revision 乐观锁），别处改了同一字段会自动刷新",
		searchEngine: "搜索引擎",
		visit: "访问官网 →",
		getKey: "获取 API Key →",
		engineHint: "Multi Search 会并发搜索路由/优先级前 3 个已启用引擎并合并去重；Auto 根据查询语言及时间过滤自动优选单个引擎。Bing 是稳定的免费引擎。API KEY 引擎需在下方填写凭据。",
		apiKeys: "API 密钥（可选）",
		anysearchPh: (c) => c ? "AnySearch API 密钥（已配置）" : "AnySearch API 密钥（可选，不填免费匿名，填了提额）",
		exaPh: (c) => c ? "Exa API 密钥（已配置）" : "Exa API 密钥（可选，不填也可免费使用）",
		tavilyPh: (c) => c ? "Tavily API 密钥（已配置）" : "Tavily API 密钥（可选，不填也可免费使用）",
		keenablePh: (c) => c ? "Keenable API 密钥（已配置）" : "Keenable API 密钥（可选，不填也可免费使用）",
		firecrawlPh: (c) => c ? "Firecrawl API 密钥（已配置）" : "Firecrawl API 密钥（可选，不填也可免费使用）",
		parallelPh: (c) => c ? "Parallel API 密钥（已配置）" : "Parallel API 密钥（可选，不填走 MCP 免 key）",
		perplexityPh: (c) => c ? "Perplexity API 密钥（已配置）" : "Perplexity API 密钥（pplx-...）",
		deepseekPh: (c) => c ? "DeepSeek API 密钥（已配置）" : "DeepSeek API 密钥（sk-...）",
		serpbasePh: (c) => c ? "SerpBase API 密钥（已配置）" : "SerpBase API 密钥（serpbase.dev 获取）",
		serplyPh: (c) => c ? "Serply API 密钥（已配置）" : "Serply API 密钥（serply.io 获取）",
		youcomPh: (c) => c ? "You.com API 密钥（已配置）" : "You.com API 密钥（you.com/platform/api-keys 获取）",
		baiduPh: (c) => c ? "Baidu API 密钥（已配置）" : "百度千帆 API 密钥（BAIDU_API_KEY）",
		kimiPh: (c) => c ? "Kimi API 密钥（已配置）" : "Kimi API 密钥（MOONSHOT_API_KEY）",
		aliyunPh: (c) => c ? "Aliyun API 密钥（已配置）" : "阿里云 DashScope 密钥（DASHSCOPE_API_KEY）",
		doubaoPh: (c) => c ? "豆包搜索密钥（已配置）" : "豆包搜索 / 火山联网搜索密钥（DOUBAO_SEARCH_API_KEY，每月 500 次免费）",
		openaiPh: (c) => c ? "OpenAI 密钥（已配置）" : "OpenAI 密钥（OPENAI_API_KEY，按次计费，仅显式选用）",
		geminiPh: (c) => c ? "Gemini 密钥（已配置）" : "Gemini 密钥（GEMINI_API_KEY / GOOGLE_API_KEY，按次计费，仅显式选用）",
		claudePh: (c) => c ? "Claude 密钥（已配置）" : "Anthropic 密钥（ANTHROPIC_API_KEY，按次计费，仅显式选用）",
		zhihuPh: (c) => c ? "知乎密钥（已配置）" : "知乎开放平台密钥（ZHIHU_API_KEY）",
		zhipuPh: (c) => c ? "智谱密钥（已配置）" : "智谱平台密钥（ZHIPU_API_KEY，search_pro 约 0.03 元/次）",
		bochaPh: (c) => c ? "博查密钥（已配置）" : "博查 API 密钥（BOCHA_API_KEY，约 0.036 元/次，注册送额度）",
		metasoPh: (c) => c ? "秘塔密钥（已配置）" : "秘塔 API 密钥（METASO_API_KEY，mk- 开头，约 0.03 元/query，送 5000 点）",
		grokPh: (c) => c ? "xAI 密钥（已配置）" : "xAI 密钥（XAI_API_KEY，按次计费，仅显式选用；X/Twitter 搜索）",
		keysHint: "密钥读取优先级：.credentials.yaml 凭据中心 > 这里 > 环境变量。推荐把 key 写进凭据中心（与官方 LLM 一致，一处管理）。",
		keyStorage: "Key 存储位置",
		keyStorageCred: "凭据中心（推荐）",
		keyStorageSettings: "设置页（兼容）",
		keyStorageCredHint: (c) => `保存后写入 ~/.dsh/.credentials.yaml（最高优先级）。当前已配置：${[
			"anysearch",
			"exa",
			"tavily",
			"keenable",
			"firecrawl",
			"parallel",
			"perplexity",
			"serpbase",
			"serply",
			"deepseek",
			"youcom",
			"baidu",
			"kimi",
			"aliyun",
			"doubao",
			"openai",
			"gemini",
			"claude",
			"zhihu",
			"zhipu",
			"bocha",
			"metaso",
			"grok"
		].filter((k) => c[k]).map((k) => k.toUpperCase()).join(", ") || "无"}`,
		keyStorageSettingsHint: "保存后写入当前 profile 的插件条目 config（cordis.patch.yml，优先级低于凭据中心）。",
		engineEnable: "全局启用的搜索引擎",
		engineEnableHint: "取消勾选后，该引擎会从普通 web_search 回退链、Auto 智能路由、advanced_search、multi_search 和引擎测试中全局排除。至少保留一个引擎。",
		fallbackPriority: "全局回退优先级",
		fallbackPriorityHint: "从上到下为回退顺序。首选引擎仍先尝试；Auto 保留语言/时间路由，但自定义后同一分组内及后续回退按此顺序。未启用的引擎会自动沉底到末尾，重新启用后回到启用组。",
		fallbackPriorityReset: "恢复默认顺序",
		fallbackOnLabel: "回退触发条件（fallbackOn）",
		fallbackOnHint: "勾选哪些失败类别允许触发回退到下一个引擎。全部勾选＝保持现状（搜索永不直接失败）；取消某类＝遇到该类失败就停下并把该引擎的错误报出，不再换引擎。缺 key、被禁用、不支持时间过滤不算失败，始终会换引擎。",
		classQuota: "额度/预算耗尽 (quota)",
		classAuth: "鉴权失败 (auth)",
		classBotWall: "反爬拦截 (bot-wall)",
		classLowRelevance: "低相关降级 (low-relevance)",
		classTransient: "超时/网络/限流 (transient)",
		classInvalidResponse: "解析失败/0 结果 (invalid-response)",
		classUnknown: "其他未知 (unknown)",
		priorityDisabled: "已禁用",
		priorityDragHint: "拖动任意一行可调整顺序（聚焦某行后 Alt+↑/↓ 亦可）",
		priorityDragBlocked: "不能跨「启用 / 禁用」拖动：未启用的引擎固定沉底",
		platformSearch: "平台搜索（platform_search 工具）",
		platformHint: "为 agent 的 platform_search 工具启用平台。禁用的平台会被跳过。",
		cacheTtl: "结果缓存时长（分钟）",
		cacheTtlHint: "0 关闭缓存，最长 5 分钟。缩短可加快时效，延长可防限流、省额度。",
		blockSystemSearch: "屏蔽系统自带搜索",
		blockSystemSearchHint: "开启后强制接管 web_search，并把出厂的 deepseek-official 引擎从所有引擎链（首选/回退/Auto/multi/引擎测试）中剔除；保存即生效，无需重启。",
		fetchTakeover: "接管 web_fetch（fetch provider）",
		fetchTakeoverHint: "开启后本插件注册并钉选宿主 web_fetch 的 fetch provider（union-search）：抓取走本插件通道（ALPN 直连 + 宿主同款 Markdown 优化器，正文在插件侧完成转换，不受宿主截断影响）。关闭后自动回落免费 http 档；你显式指定的第三方 fetch provider 不会被覆盖。需宿主 ≥0.2.1-rc.2（旧宿主无此缝）。",
		browserFetchTier: "浏览器升级档（需 dsh-browser-cdp ≥1.15.0）",
		browserFetchTierHint: "⚠️ 以你的登录身份访问网页：仅在 web_fetch 命中登录墙/反爬/JS 空壳页时，改借已登录浏览器重抓（携带 cookie）。默认关；只在确实需要读取登录后内容时开启，建议配合域名白名单使用。结果会标注「经用户浏览器抓取」。",
		browserFetchAllowHosts: "升级档域名白名单",
		browserFetchAllowHostsHint: "逗号分隔域名后缀（含子域），如 linkedin.com,weibo.com；空 = 不限制（仍受上方总开关控制）。建议只钉登录墙域名，避免任意 URL 都被带 cookie 访问。",
		deepseekToolsBaseUrl: "DeepSeek Tools 端点（可选）",
		deepseekToolsBaseUrlHint: "默认直连官方 https://api.deepseek.com/v1/tools/search；自建网关可填 base（自动补 /v1/tools/search）或完整端点 URL（走 /v1/search 的网关填完整 URL）；留空 = 官方默认，保存即热生效。",
		autoRestoreOnDispose: "停用插件时自动回收接管钉选",
		autoRestoreOnDisposeHint: "开启后：停用本插件时自动清除写进 web 条目的 searchProvider/fetchProvider 钉选，启动时还会自检上次未清干净的遗留（只删本插件写过的值，外部第三方 provider 永不误删）。关闭后退回纯手动：跑 node bin/restore.js --apply。注意：卸载场景任何取值都无法自动回收（插件代码已不存在），必须手跑 restore.js。",
		takeoverOk: "接管状态：正常（未钉选 / 本插件在用 / 宿主出厂）",
		takeoverDangling: "接管状态：发现悬空残留（本插件旧钉选或无主 id）——日志里有修复命令",
		takeoverForeign: "接管状态：外部 provider 占用（非本插件写入，不会动它）",
		takeoverPinnedBy: "当前钉选",
		sec_engines: "引擎与回退链",
		sec_behavior: "搜索行为",
		sec_keys: "API Key",
		sec_platform: "平台搜索",
		sec_fetch: "网页抓取",
		sec_block: "屏蔽系统自带搜索",
		sec_update: "版本与更新",
		advanceFetchEnabled: "advance_fetch 工具",
		advanceFetchEnabledHint: "【实验性 · 免费】零 key、零按次计费（区别于按次计费的付费搜索 API）。整页 GitHub-Flavored Markdown（宿主同款转换配置）+ CSS selector/fields 定向结构化抽取。关闭后调用被拒绝（热生效），系统提示词也不再宣传该工具。",
		advanceFetchAllowPrivate: "允许 advance_fetch 访问内网",
		advanceFetchAllowPrivateHint: "SSRF 防护地址门：默认拒绝回环/私有/链路本地/云元数据地址；开启后放行（用于自建的局域网设备，如本地 SearXNG/Dashboard 页面）。协议门（仅 http/https）与重定向限次不受影响。",
		bridgeRestrictLoopback: "设置桥只接受本机回环请求",
		bridgeRestrictLoopbackHint: "默认关闭：设置桥的准入交给宿主自身的登录鉴权（浏览器登录态 cookie），因此反向代理部署下设置页照常可用。开启后额外要求请求来自字面回环地址（127.0.0.1 / localhost / [::1]），反代部署将不再可用。注意：宿主没有鉴权能力的旧版本上本开关无效——那里始终强制回环，不可关闭。",
		advanceFetchUserAgent: "advance_fetch 自定义 UA",
		advanceFetchUserAgentHint: "抓取请求使用的 User-Agent，空 = 内置默认。用于目标站按 UA 拦截的场景。",
		advanceFetchReferer: "advance_fetch 自定义 Referer",
		advanceFetchRefererHint: "随抓取请求发送的 Referer，空 = 不发送。可用于防盗链图床/接口解锁。",
		advanceFetchCookieMap: "advance_fetch 按域 Cookie",
		advanceFetchCookieMapHint: "逐行一条：`域名 cookie串`（# 开头为注释行），如 weibo.com SUB=xxx; SUBP=yyy。仅在抓取目标匹配该域（含子域）时附带，重定向换域不外流；cookie 失效后回此更新。凭据只存设置页，勿在对话中粘贴。",
		searxngLanguageLabel: "SearXNG 返回语言",
		searxngLanguageAuto: "自动（按 query 检测）",
		searxngLanguageHint: "默认自动：假名→ja、谚文→ko、西里尔→ru、汉字→zh-CN，判不出则用设置页语言兜底；选具体值＝锁定档，不再随 query 变化。",
		unavailable: "设置不可用 —— union-search 桥接未暴露。",
		saveFailed: "保存失败",
		saveFailedDetail: (d) => `保存失败：${d}`,
		testing: "测试中…",
		testEngine: "测试引擎",
		useBing: "恢复 Bing 默认",
		discard: "撤销",
		saving: "保存中…",
		save: "保存",
		testOk: (r) => `✓ ${r.count} 条结果（引擎: ${r.engine}）${r.content ? ` — ${r.content}` : ""}${r.sample ? ` · 例如 "${r.sample.slice(0, 40)}"` : ""}`,
		testFail: (e) => `✗ ${e}`,
		toggleLang: "EN",
		checkUpdate: "检查更新",
		checkingUpdate: "检查中…",
		updateAvailable: (c, l) => `发现新版本 v${l}（当前 v${c}）`,
		updateLatest: (c) => `已是最新版本 v${c}`,
		updateCheckFailed: "检查更新失败（无法访问 npm registry）",
		updateView: "查看 →",
		hasUpdate: "有更新",
		upgrade: "升级",
		upgrading: "升级中…",
		upgradeLinkMode: "（本地开发模式，升级请用 git pull）",
		upgradeDone: (l) => `升级到 v${l} 完成，重启 dsh 后生效`,
		upgradeFailed: (m) => `升级失败：${m}`,
		safeSearchLabel: "安全搜索过滤 (adlt)",
		safeSearchOff: "关闭 —— 引擎默认（不加参数）",
		safeSearchModerate: "中等 —— Bing 默认",
		safeSearchStrict: "严格",
		safeSearchHint: "作用于 Bing（adlt）、DuckDuckGo HTML / Lite（adlt 等级）。如遇引擎自带过滤可在此调整。",
		bingMarketLabel: "Bing 市场（本地化结果）",
		bingMarketHint: "Bing 的 mkt + Accept-Language 跟随此设置。例如 ru-RU 会让西里尔查询返回俄语结果。",
		marketZhCN: "zh-CN —— 中国大陆（默认）",
		marketZhTW: "zh-TW —— 台湾",
		marketEnUS: "en-US —— 美国",
		marketEnGB: "en-GB —— 英国",
		marketRuRU: "ru-RU —— 俄罗斯",
		marketJaJP: "ja-JP —— 日本",
		marketDeDE: "de-DE —— 德国",
		marketFrFR: "fr-FR —— 法国",
		marketEsES: "es-ES —— 西班牙",
		marketKoKR: "ko-KR —— 韩国",
		searxngInstancesLabel: "SearXNG 实例",
		searxngModePublic: "公网池（内置免费实例）",
		searxngModeLocal: "本地 Docker 节点",
		searxngModeCustom: "自定义实例列表",
		searxngModeHint: "公网池=内置实例顺序故障转移（部分地区可能全部超时）；本地 Docker=最快最稳，推荐自建；自定义列表=自己维护实例集，≥2 个端点时自动双发请求、等两份都返回后综合（双命中的条目优先）。",
		searxngLocalUrlPh: "http://localhost:8080",
		searxngCustomPh: "一行一个实例地址，例如：\nhttp://localhost:8080\nhttps://searx.be",
		searxngLocalHint: "本地起实例：docker run -d --name searxng -p 8080:8080 searxng/searxng；并在 settings.yml 的 search.formats 中加入 json，否则 JSON API 返回 403。",
		searxngProbe: "探测实例",
		searxngProbing: "探测中…",
		searxngProbeFailEmpty: "探测失败：没有可用的实例地址",
		searxngUsePrimary: "设为首选",
		searxngUsePrimaryKeptMode: "端点已设为首选；当前引擎是 auto/multi 或付费引擎，未自动切换——如需强制走该端点，请手动把搜索引擎改为 SearXNG",
		searxngCustomEmptyWarn: "自定义列表为空：当前模式下 SearXNG 不会回落公网池，搜索将直接失败——请填写端点或切换回公网池模式",
		testAllEngines: "测试全部引擎",
		testingAll: "全部测试中…",
		disableSuggestHint: "本次测试失败的引擎（勾选后点「应用禁用」；CAPTCHA/限流属暂时性故障可跳过，稍后可在上方引擎勾选区恢复）",
		applyDisable: "应用禁用",
		filterTitle: "标签筛选",
		filterClear: "清空",
		filterAll: "未筛选（显示全部）",
		filterHidden: (n) => "隐藏 " + n + " 个未命中",
		filterEmpty: "没有引擎命中当前筛选，点「清空」恢复",
		batchEnable: "启用筛选结果",
		batchDisable: "禁用筛选结果",
		batchHint: "批量操作只作用于当前筛选命中的引擎，且保留至少一个启用",
		batchSkipped: (n) => n > 0 ? "已跳过 " + n + " 个：唯一启用项不得禁用" : "",
		batchNoop: "筛选结果已全部是目标状态，无变更",
		batchSaved: "已保存",
		batchSaveFailed: "批量写入失败，可点「保存」重试",
		tagAxisTitle: {
			browser: "浏览器",
			billing: "计费",
			network: "网络",
			captcha: "验证强度",
			slot: "结果槽"
		},
		tagValue: {
			tag_browser_browser_free: "浏览器档",
			tag_browser_no_browser: "免浏览器",
			tag_billing_free: "免费",
			tag_billing_freemium: "送额度",
			tag_billing_paid: "付费",
			tag_network_cn: "国内",
			tag_network_global: "外网",
			tag_captcha_none: "无验证",
			tag_captcha_low: "低",
			tag_captcha_mid: "中",
			tag_captcha_high: "高验证",
			tag_slot_web: "网页",
			tag_slot_news: "新闻",
			tag_slot_baike: "百科",
			tag_slot_wiki: "维基",
			tag_slot_image: "图片",
			tag_slot_video: "视频",
			tag_slot_shorts: "短视频",
			tag_slot_dev: "程序员"
		},
		badgeBrowserFree: "browser-free：借 dsh-browser-cdp 已登录浏览器访问 SERP",
		badgePaid: "按量付费引擎",
		badgeCaptchaHigh: "⚠ 机器人验证强，需人工过一次",
		browserTierLabel: "浏览器档总开关（browser-free）",
		browserTierDesc: "使用 browser-free 引擎必须先装 dsh-browser-cdp 并处于启用态；开关关闭时整族浏览器档不进任何引擎链",
		depReady: "就绪",
		depInstalledDisabled: "已安装但被禁用",
		depInstalledNotLoaded: "已安装但未加载",
		depNotInstalled: "未安装",
		depUnknown: "探测失败",
		depActionReady: "浏览器档可用；若刚启用插件但这里未就绪，重启宿主后重试",
		depActionInstalledDisabled: "去「插件」页启用 dsh-browser-cdp，然后重启宿主",
		depActionInstalledNotLoaded: "本次宿主未加载该插件（启动失败或挂载晚）——重启宿主；仍不行则到设置页点「重新检测」",
		depActionNotInstalled: "在 profile 目录执行 pnpm add dsh-browser-cdp@latest 并重启宿主（需 ≥1.15.0）",
		depRecheck: "重新检测",
		depLockedHint: "依赖未就绪，开关已锁定；恢复后需手动重新打开（不会自动复活）",
		depEvidence: (source, at, fired) => "判定来源 " + source + " · 落盘 " + at + (fired ? "" : " · inject 未触发"),
		depGridLockedRow: "浏览器档已门控关闭：装好/启用 dsh-browser-cdp 后手动打开总开关"
	},
	en: {
		description: "Union Search — free keyless engines (Bing / DuckDuckGo / AnySearch / SearXNG / Exa / Tavily / Keenable / Firecrawl / Parallel) plus many professional paid search APIs (Perplexity / DeepSeek official / Kimi / Zhipu / Bocha / Metaso / Doubao / You.com / OpenAI / Gemini / Claude / Grok)",
		unsaved: "unsaved",
		syncIdle: "Synced",
		syncPending: "Pending",
		syncSaving: "Syncing…",
		syncSaved: "Synced",
		syncConflict: "Conflict · refreshed",
		syncError: "Sync failed",
		syncRetry: "Retry",
		allSync: "Sync all",
		syncHint: "Saves as you type: per-field commits with an expectedRevision lock; a field edited elsewhere refreshes automatically",
		searchEngine: "Search engine",
		visit: "Visit website →",
		getKey: "Get API Key →",
		engineHint: "Multi Search queries the top 3 enabled routed/prioritized engines concurrently and merges/deduplicates results. Auto smartly routes a single engine by query language and time filter. API KEY engines need credentials below.",
		apiKeys: "API keys (optional)",
		anysearchPh: (c) => c ? "AnySearch API key (configured)" : "AnySearch API key (optional, free anonymous without; key raises quota)",
		exaPh: (c) => c ? "Exa API key (configured)" : "Exa API key (optional, free without)",
		tavilyPh: (c) => c ? "Tavily API key (configured)" : "Tavily API key (optional, free without)",
		keenablePh: (c) => c ? "Keenable API key (configured)" : "Keenable API key (optional, free without)",
		firecrawlPh: (c) => c ? "Firecrawl API key (configured)" : "Firecrawl API key (optional, free without)",
		parallelPh: (c) => c ? "Parallel API key (configured)" : "Parallel API key (optional, free without)",
		perplexityPh: (c) => c ? "Perplexity API key (configured)" : "Perplexity API key (pplx-...)",
		deepseekPh: (c) => c ? "DeepSeek API key (configured)" : "DeepSeek API key (sk-...)",
		serpbasePh: (c) => c ? "SerpBase API key (configured)" : "SerpBase API key (from serpbase.dev)",
		serplyPh: (c) => c ? "Serply API key (configured)" : "Serply API key (from serply.io)",
		youcomPh: (c) => c ? "You.com API key (configured)" : "You.com API key (from you.com/platform/api-keys)",
		baiduPh: (c) => c ? "Baidu API key (configured)" : "Baidu Qianfan API key (BAIDU_API_KEY)",
		kimiPh: (c) => c ? "Kimi API key (configured)" : "Kimi API key (MOONSHOT_API_KEY)",
		aliyunPh: (c) => c ? "Aliyun API key (configured)" : "Aliyun DashScope API key (DASHSCOPE_API_KEY)",
		doubaoPh: (c) => c ? "Doubao search key (configured)" : "Doubao / Volcano Web Search key (DOUBAO_SEARCH_API_KEY, 500 free/month)",
		openaiPh: (c) => c ? "OpenAI key (configured)" : "OpenAI key (OPENAI_API_KEY, billed per search, explicit use only)",
		geminiPh: (c) => c ? "Gemini key (configured)" : "Gemini key (GEMINI_API_KEY / GOOGLE_API_KEY, billed per search, explicit use only)",
		claudePh: (c) => c ? "Claude key (configured)" : "Anthropic key (ANTHROPIC_API_KEY, billed per search, explicit use only)",
		zhihuPh: (c) => c ? "Zhihu key (configured)" : "Zhihu open-platform key (ZHIHU_API_KEY)",
		zhipuPh: (c) => c ? "Zhipu key (configured)" : "Zhipu platform key (ZHIPU_API_KEY, search_pro ~¥0.03/search)",
		bochaPh: (c) => c ? "Bocha key (configured)" : "Bocha API key (BOCHA_API_KEY, ~¥0.036/search, signup quota)",
		metasoPh: (c) => c ? "Metaso key (configured)" : "Metaso API key (METASO_API_KEY, mk-..., ~¥0.03/query, 5,000 free)",
		grokPh: (c) => c ? "xAI key (configured)" : "xAI key (XAI_API_KEY, billed per call, explicit use only; X/Twitter search)",
		keysHint: "Key resolution: .credentials.yaml credential center > here > environment variables. Recommended: store keys in the credential center (same as official LLM providers, one place for all).",
		keyStorage: "Key storage",
		keyStorageCred: "Credential center (recommended)",
		keyStorageSettings: "Settings page (legacy)",
		keyStorageCredHint: (c) => `Saved to ~/.dsh/.credentials.yaml (highest priority). Currently configured: ${[
			"anysearch",
			"exa",
			"tavily",
			"keenable",
			"firecrawl",
			"parallel",
			"perplexity",
			"serpbase",
			"serply",
			"deepseek",
			"youcom",
			"baidu",
			"kimi",
			"aliyun",
			"doubao",
			"openai",
			"gemini",
			"claude",
			"zhihu",
			"zhipu",
			"bocha",
			"metaso",
			"grok"
		].filter((k) => c[k]).map((k) => k.toUpperCase()).join(", ") || "none"}`,
		keyStorageSettingsHint: "Saved to the active profile plugin entry config (cordis.patch.yml; lower priority than the credential center).",
		engineEnable: "Globally enabled search engines",
		engineEnableHint: "Unchecked engines are excluded globally from web_search fallback, Auto routing, advanced_search, multi_search, and engine tests. At least one engine must remain enabled.",
		fallbackPriority: "Global fallback priority",
		fallbackPriorityHint: "Top to bottom is the fallback order. The preferred engine is still tried first. Auto keeps language/time routing, while customized priority orders engines within a route group and the remaining fallback chain. Disabled engines sink to the bottom automatically and rejoin the active group when re-enabled.",
		fallbackPriorityReset: "Reset default order",
		fallbackOnLabel: "Fallback triggers (fallbackOn)",
		fallbackOnHint: "Choose which failure classes may trigger a fallback to the next engine. All checked = current behaviour (search never fails outright); unchecking one means such a failure stops the search and surfaces that engine's error instead of trying another engine. Missing keys, disabled engines and unsupported time filters are not failures and always advance.",
		classQuota: "Quota/budget exhausted (quota)",
		classAuth: "Auth failure (auth)",
		classBotWall: "Anti-bot block (bot-wall)",
		classLowRelevance: "Low-relevance / degraded SERP (low-relevance)",
		classTransient: "Timeout/network/rate limit (transient)",
		classInvalidResponse: "Parse failure / 0 results (invalid-response)",
		classUnknown: "Other unknown (unknown)",
		priorityDisabled: "disabled",
		priorityDragHint: "Drag any row to reorder (or focus a row and press Alt+↑/↓)",
		priorityDragBlocked: "Cannot drag across the enabled / disabled boundary: disabled engines stay at the bottom",
		platformSearch: "Platform search (platform_search tool)",
		platformHint: "Enable platforms for the agent's platform_search tool. Disabled platforms are skipped.",
		cacheTtl: "Result cache TTL (minutes)",
		cacheTtlHint: "0 disables caching, max 5 minutes. Lower = fresher results, higher = less rate-limiting / fewer credits used.",
		blockSystemSearch: "Block built-in system search",
		blockSystemSearchHint: "When on, web_search is force-taken-over by this plugin and the shipped deepseek-official engine is excluded from every engine chain (preferred / fallback / auto / multi / engine tests). Takes effect on save; no restart needed.",
		fetchTakeover: "Take over web_fetch (fetch provider)",
		fetchTakeoverHint: "When on, this plugin registers and pins the host's web_fetch fetch provider (union-search): retrieval runs through this plugin's stack (ALPN direct fetch + host-twin Markdown optimizer, conversion finishes plugin-side so host output caps cannot mangle it). Turning it off falls back to the free http provider; a third-party fetch provider you picked explicitly is never overridden. Requires host >= 0.2.1-rc.2 (older hosts have no fetch seam).",
		browserFetchTier: "Browser upgrade tier (needs dsh-browser-cdp >= 1.15.0)",
		browserFetchTierHint: "⚠️ Visits pages AS YOU (session cookies). When a web_fetch hits a login wall / anti-bot page / JS shell, the page is re-fetched through the logged-in agent browser instead. Off by default; enable only when you truly need post-login content, ideally with the host allowlist below. Upgraded results are labelled “fetched via user browser”.",
		browserFetchAllowHosts: "Browser-tier host allowlist",
		browserFetchAllowHostsHint: "Comma-separated domain suffixes (subdomains included), e.g. linkedin.com,weibo.com; empty = unrestricted (still gated by the master switch above). Recommended: pin only the login-walled domains so arbitrary URLs never get fetched with your cookies.",
		deepseekToolsBaseUrl: "DeepSeek Tools endpoint (optional)",
		deepseekToolsBaseUrlHint: "Defaults to the official https://api.deepseek.com/v1/tools/search; a custom gateway accepts either a base URL (…/v1/tools/search is appended) or the full endpoint URL (fill the full URL for gateways serving /v1/search); empty = official default, takes effect on save.",
		autoRestoreOnDispose: "Auto-reclaim takeover pins on plugin disable",
		autoRestoreOnDisposeHint: "When on, disabling this plugin un-pins the searchProvider/fetchProvider it wrote into the web entry, and a startup self-check repairs leftovers from unclean exits (only values this plugin wrote are touched — third-party providers are never removed). When off, clean up manually: node bin/restore.js --apply. Note: uninstall is never covered automatically by either setting (plugin code no longer exists) — restore.js must be run by hand.",
		takeoverOk: "Takeover state: OK (unpinned / owned by this plugin / shipped default)",
		takeoverDangling: "Takeover state: dangling pin detected (legacy value from this plugin or an unregistered id) — repair command in the logs",
		takeoverForeign: "Takeover state: held by an external provider (not written by this plugin, left untouched)",
		takeoverPinnedBy: "Current pins",
		sec_engines: "Engines & fallback chain",
		sec_behavior: "Search behaviour",
		sec_keys: "API keys",
		sec_platform: "Platform search",
		sec_fetch: "Web fetching",
		sec_block: "Block built-in search",
		sec_update: "Version & updates",
		advanceFetchEnabled: "advance_fetch tool",
		advanceFetchEnabledHint: "[Experimental · free] No API key and no per-request billing (unlike the metered paid search APIs). Whole-page GitHub-Flavored Markdown (host-twin conversion profile) + CSS selector/fields structured extraction. When off, calls are rejected (hot) and the system prompt stops advertising the tool.",
		advanceFetchAllowPrivate: "Allow advance_fetch to reach private networks",
		advanceFetchAllowPrivateHint: "SSRF address gate: by default loopback/private/link-local/metadata targets are refused; enable to allow them (self-hosted LAN devices such as a local SearXNG or dashboard). The protocol gate (http/https only) and the redirect cap are unaffected.",
		bridgeRestrictLoopback: "Restrict the settings bridge to loopback requests",
		bridgeRestrictLoopbackHint: "Off by default: the settings bridge delegates admission to the host's own login authentication (browser session cookie), so the settings page keeps working behind a reverse proxy. When on, requests must additionally come from a literal loopback address (127.0.0.1 / localhost / [::1]) and reverse-proxy deployments stop working. Note: on hosts without a request-admission capability this switch has no effect — loopback is forced there and cannot be turned off.",
		advanceFetchUserAgent: "advance_fetch custom User-Agent",
		advanceFetchUserAgentHint: "User-Agent sent with advance_fetch requests; empty = built-in default. Use when a target site blocks by UA.",
		advanceFetchReferer: "advance_fetch custom Referer",
		advanceFetchRefererHint: "Referer sent with advance_fetch requests; empty = not sent. Can unlock hotlink-protected image hosts/APIs.",
		advanceFetchCookieMap: "advance_fetch per-domain cookies",
		advanceFetchCookieMapHint: "One entry per line: `domain cookie-string` (# lines are comments), e.g. weibo.com SUB=xxx; SUBP=yyy. Attached only when the fetch target matches the domain (subdomains included); never forwarded across a cross-domain redirect. Update here when cookies expire. Credentials belong in settings - never paste cookies into chat.",
		searxngLanguageLabel: "SearXNG response language",
		searxngLanguageAuto: "auto (detect from query)",
		searxngLanguageHint: "Default auto: kana→ja, hangul→ko, cyrillic→ru, CJK→zh-CN, falling back to the settings language; picking a value locks the tier regardless of the query.",
		unavailable: "Settings unavailable — the union-search bridge is not exposed.",
		saveFailed: "save failed",
		saveFailedDetail: (d) => `save failed: ${d}`,
		testing: "Testing…",
		testEngine: "Test engine",
		useBing: "Use Bing default",
		discard: "Discard",
		saving: "Saving…",
		save: "Save",
		testOk: (r) => `✓ ${r.count} results (engine: ${r.engine})${r.content ? ` — ${r.content}` : ""}${r.sample ? ` · e.g. "${r.sample.slice(0, 40)}"` : ""}`,
		testFail: (e) => `✗ ${e}`,
		toggleLang: "中文",
		checkUpdate: "Check update",
		checkingUpdate: "Checking…",
		updateAvailable: (c, l) => `New version v${l} available (current v${c})`,
		updateLatest: (c) => `You're on the latest version v${c}`,
		updateCheckFailed: "Update check failed (cannot reach npm registry)",
		updateView: "View →",
		hasUpdate: "Update available",
		upgrade: "Upgrade",
		upgrading: "Upgrading…",
		upgradeLinkMode: "(local dev install - use git pull to update)",
		upgradeDone: (l) => `Upgraded to v${l} - restart dsh to apply`,
		upgradeFailed: (m) => `Upgrade failed: ${m}`,
		safeSearchLabel: "Safe search filter (adlt)",
		safeSearchOff: "Off - engine default (no filtering)",
		safeSearchModerate: "Moderate - Bing default",
		safeSearchStrict: "Strict",
		safeSearchHint: "Applies to bing (adlt), ddg, ddg-lite (adlt degree). If you see the engine's own filtering, adjust here.",
		bingMarketLabel: "Bing market (localized results)",
		bingMarketHint: "Bing's mkt + Accept-Language follow this. e.g. ru-RU returns Russian results for Cyrillic queries.",
		marketZhCN: "zh-CN - China (default)",
		marketZhTW: "zh-TW - Taiwan",
		marketEnUS: "en-US - United States",
		marketEnGB: "en-GB - United Kingdom",
		marketRuRU: "ru-RU - Russia",
		marketJaJP: "ja-JP - Japan",
		marketDeDE: "de-DE - Germany",
		marketFrFR: "fr-FR - France",
		marketEsES: "es-ES - Spain",
		marketKoKR: "ko-KR - Korea",
		searxngInstancesLabel: "SearXNG instances",
		searxngModePublic: "Public pool (built-in free instances)",
		searxngModeLocal: "Local Docker node",
		searxngModeCustom: "Custom instance list",
		searxngModeHint: "Public pool = built-in instances with sequential failover (may all time out in some regions); Local Docker = fastest and most reliable, recommended; Custom list = your own instances — with 2+ endpoints the first two are queried concurrently and merged once both return (cross-hit items ranked first).",
		searxngLocalUrlPh: "http://localhost:8080",
		searxngCustomPh: "One instance URL per line, e.g.:\nhttp://localhost:8080\nhttps://searx.be",
		searxngLocalHint: "Start a local instance: docker run -d --name searxng -p 8080:8080 searxng/searxng; then add json to search.formats in settings.yml, otherwise the JSON API returns 403.",
		searxngProbe: "Probe instances",
		searxngProbing: "Probing…",
		searxngProbeFailEmpty: "Probe failed: no valid instance URLs",
		searxngUsePrimary: "Use as primary",
		searxngUsePrimaryKeptMode: "Endpoint set as primary; current engine is auto/multi or a paid engine, so it was NOT switched automatically — switch the engine to SearXNG manually to force this endpoint",
		searxngCustomEmptyWarn: "Custom list is empty: in this mode SearXNG will NOT fall back to the public pool and searches will fail outright — add endpoints or switch back to the public pool",
		testAllEngines: "Test all engines",
		testingAll: "Testing all…",
		disableSuggestHint: "Engines that failed this test (tick then click Apply to disable; transient CAPTCHA/rate-limit failures can be skipped, restore anytime in the engine checkboxes above)",
		applyDisable: "Apply disable",
		filterTitle: "Filter by tags",
		filterClear: "Clear",
		filterAll: "No filter (showing all)",
		filterHidden: (n) => n + " not matching hidden",
		filterEmpty: "No engines match the current filter — hit Clear to restore",
		batchEnable: "Enable matched",
		batchDisable: "Disable matched",
		batchHint: "Batch actions only touch engines hit by the current filter, and always keep at least one enabled",
		batchSkipped: (n) => n > 0 ? "Skipped " + n + ": the last enabled engine cannot be batch-disabled" : "",
		batchNoop: "Matched engines are already in the target state, nothing changed",
		batchSaved: "Saved",
		batchSaveFailed: "Batch write failed - use Save to retry",
		tagAxisTitle: {
			browser: "Browser",
			billing: "Billing",
			network: "Network",
			captcha: "Bot check",
			slot: "Result slot"
		},
		tagValue: {
			tag_browser_browser_free: "browser tier",
			tag_browser_no_browser: "no browser",
			tag_billing_free: "free",
			tag_billing_freemium: "freemium",
			tag_billing_paid: "paid",
			tag_network_cn: "CN",
			tag_network_global: "global",
			tag_captcha_none: "none",
			tag_captcha_low: "low",
			tag_captcha_mid: "mid",
			tag_captcha_high: "high",
			tag_slot_web: "web",
			tag_slot_news: "news",
			tag_slot_baike: "baike",
			tag_slot_wiki: "wiki",
			tag_slot_image: "image",
			tag_slot_video: "video",
			tag_slot_shorts: "shorts",
			tag_slot_dev: "dev"
		},
		badgeBrowserFree: "browser-free: visits the SERP through your logged-in dsh-browser-cdp browser",
		badgePaid: "pay-per-use engine",
		badgeCaptchaHigh: "⚠ strong bot protection - solve one CAPTCHA manually first",
		browserTierLabel: "Browser tier master switch (browser-free)",
		browserTierDesc: "browser-free engines require dsh-browser-cdp installed and enabled; when off the whole tier leaves every engine chain",
		depReady: "Ready",
		depInstalledDisabled: "Installed but disabled",
		depInstalledNotLoaded: "Installed but not loaded",
		depNotInstalled: "Not installed",
		depUnknown: "Probe failed",
		depActionReady: "Browser tier available; if you just enabled the plugin, restart the host and recheck",
		depActionInstalledDisabled: "Enable dsh-browser-cdp on the Plugins page, then restart the host",
		depActionInstalledNotLoaded: "The host did not load the plugin this session (startup failure or late mount) - restart the host; if it persists hit Recheck here",
		depActionNotInstalled: "Run pnpm add dsh-browser-cdp@latest in the profile directory and restart the host (>=1.15.0 required)",
		depRecheck: "Recheck",
		depLockedHint: "Dependency not ready - the switch is locked; after restoring it you must turn it back on manually (no auto-revive)",
		depEvidence: (source, at, fired) => "verdict from " + source + " · report " + at + (fired ? "" : " · inject never fired"),
		depGridLockedRow: "Browser tier is gated off: install/enable dsh-browser-cdp, then turn the master switch back on"
	}
};
Object.assign(I18N.zh, PROXY_COPY.zh);
Object.assign(I18N.en, PROXY_COPY.en);
Object.assign(I18N.zh, SLOT_ORDER_COPY.zh);
Object.assign(I18N.en, SLOT_ORDER_COPY.en);
const tt = (lang) => I18N[lang === "en" ? "en" : "zh"];
const ENGINES = [
	{
		id: "auto",
		label: "Auto · 智能路由",
		badge: "AUTO",
		link: null
	},
	{
		id: "multi",
		label: "Multi Search · 多引擎",
		badge: "MULTI",
		link: null
	},
	{
		id: "ddg",
		label: "DuckDuckGo · HTML",
		badge: "FREE",
		link: "https://duckduckgo.com"
	},
	{
		id: "ddg-lite",
		label: "DuckDuckGo · Lite",
		badge: "FREE",
		link: "https://duckduckgo.com"
	},
	{
		id: "bing",
		label: "Bing",
		badge: "FREE",
		link: "https://www.bing.com"
	},
	{
		id: "anysearch",
		label: "AnySearch · AI",
		badge: "FREE",
		link: "https://anysearch.com",
		price: "免key·匿名",
		noteZh: "免费可用：是（匿名公共额度）；无 key：匿名免费（有限流）；配 key：提升额度；价格：免费",
		noteEn: "Free: yes (anonymous); no-key: free anonymous (rate-limited); with-key: higher quota; price: free"
	},
	{
		id: "searxng",
		label: "SearXNG · 元搜索",
		badge: "FREE",
		link: "https://github.com/searxng/searxng",
		price: "免费",
		noteZh: "免费可用：是；无 key：公网实例池免费；配 key：不需要（可自建实例）；价格：免费",
		noteEn: "Free: yes; no-key: public instance pool; with-key: N/A (self-host optional); price: free"
	},
	{
		id: "so360",
		label: "360 搜索 · 网页",
		badge: "FREE",
		link: "https://www.so.com",
		price: "免费",
		noteZh: "免费可用：是；无需 key；国内直连稳定（实测 10/10）；落地 URL 取 data-mdurl；价格：免费",
		noteEn: "Free: yes; no key; stable direct connect in CN; resolves real URLs via data-mdurl; price: free"
	},
	{
		id: "so360-baike",
		label: "360 搜索 · 百科",
		badge: "FREE",
		link: "https://baike.so.com",
		price: "免费",
		noteZh: "免费可用：是；无需 key；baike.so.com/doc 直链；价格：免费",
		noteEn: "Free: yes; no key; direct baike.so.com/doc links; price: free"
	},
	{
		id: "so360-image",
		label: "360 搜索 · 图片",
		badge: "FREE",
		link: "https://image.so.com",
		price: "免费",
		noteZh: "免费可用：是；无需 key；走 image.so.com JSON 通道；价格：免费",
		noteEn: "Free: yes; no key; image.so.com JSON channel; price: free"
	},
	{
		id: "so360-news",
		label: "360 搜索 · 新闻",
		badge: "FREE",
		link: "https://news.so.com",
		price: "免费",
		noteZh: "免费可用：是；无需 key；news.so.com 实时新闻，直链源站；不进 auto 头（需显式点名）；价格：免费",
		noteEn: "Free: yes; no key; news.so.com real-time, links to source sites; not in auto head (explicit only); price: free"
	},
	{
		id: "baidu_browser",
		label: "百度 · 浏览器档",
		badge: "FREE",
		link: "https://www.baidu.com",
		price: "免费",
		noteZh: "免费可用：是；无需 key；**百度唯一免 key 通路**（官方 baidu 引擎必须有 BAIDU_API_KEY）；借已登录浏览器访问 SERP，落地 URL 取容器 [mu]（真机 10/11 覆盖，零跳转壳）；需装 dsh-browser-cdp ≥1.15.0；进默认回退链；价格：免费",
		noteEn: "Free: yes; no key; the ONLY keyless Baidu path (the official baidu engine needs BAIDU_API_KEY); visits the SERP in your logged-in browser and reads container [mu] (real-machine 10/11, zero redirect shells); needs dsh-browser-cdp >=1.15.0; in the default fallback chain; price: free"
	},
	{
		id: "bing_browser",
		label: "Bing · 浏览器档（接续）",
		badge: "FREE",
		link: "https://cn.bing.com",
		price: "免费",
		noteZh: "免费可用：是；无需 key；**接续档**——只在 bing 的 HTTP 路径返回降级结果（10 条无关页，如搜 exit 却给词典页）时自动接上，用带 JS+cookie 的浏览器重取同一查询；不进 auto 链、不进默认回退链（不会无预期开窗）；真机取证 10/10 行、h2/h2 a/.b_caption p 各 10/10；需装 dsh-browser-cdp；价格：免费",
		noteEn: "Free: yes; no key; a CONTINUATION tier - it only kicks in automatically when the plain-HTTP bing path returns a degraded SERP (10 unrelated rows, e.g. an exit-code query yielding dictionary pages), re-running the same query in the JS+cookie browser; it is NOT in the auto chain or the default fallback chain (so it never opens a window unprompted); real-machine capture: 10/10 rows, h2/h2 a/.b_caption p each 10/10; needs dsh-browser-cdp; price: free"
	},
	{
		id: "so360_browser",
		label: "360 搜索 · 浏览器档",
		badge: "FREE",
		link: "https://www.so.com",
		price: "免费",
		noteZh: "免费可用：是；无需 key；360 HTTP 直连已稳定免 key，本项属冗余通道——**仅显式点名时运行**（不进自动回退链，避免多花一次真浏览器加载）；价格：免费",
		noteEn: "Free: yes; no key; 360 already works keyless over plain HTTP, so this is a redundant channel - explicit selection only (kept out of the auto chain to avoid an extra real-browser load); price: free"
	},
	{
		id: "sogou_browser",
		label: "搜狗 · 浏览器档",
		badge: "FREE",
		link: "https://www.sogou.com",
		price: "免费",
		noteZh: "免费可用：是；无需 key；⚠️ **真机 4/4 次触发图片点选验证码**，需先在浏览器里人工过一次（之后 cookie 可复用 2-3 次）；**仅显式点名时运行**，自动调用只会制造失败；价格：免费",
		noteEn: "Free: yes; no key; WARNING: triggered an image point-select CAPTCHA in 4/4 real-machine runs - solve it once in the browser first (the cookie then holds for 2-3 searches); explicit selection only, auto-calling it just produces failures; price: free"
	},
	{
		id: "google_browser",
		label: "Google · 浏览器档",
		badge: "FREE",
		link: "https://www.google.com",
		price: "免费",
		noteZh: "免费可用：是；无需 key；外网档，走 udm=14 Web 结果页（最轻、验证码率最低）；默认**无头**（撞墙报错不弹窗），需要人眼过验证码时在代理面板把窗口形态切成有头；**仅显式点名时运行**；需装 dsh-browser-cdp ≥1.22.0；价格：免费",
		noteEn: "Free: yes; no key; offshore tier using udm=14 web results (lightest, lowest captcha rate); **headless by default** (reports bot-wall instead of popping a window) - switch window mode to headed in the proxy panel when you need to solve a captcha; explicit selection only; needs dsh-browser-cdp >=1.22.0; price: free"
	},
	{
		id: "google_hk_browser",
		label: "Google HK · 浏览器档",
		badge: "FREE",
		link: "https://www.google.com.hk",
		price: "免费",
		noteZh: "免费可用：是；无需 key；外网档，走 udm=14 Web 结果页；与 Google（.com）的区别是**明确要 HK 落点**——不预热时 .com 会被 302 到 .com.hk，两者其实同源，本引擎是「就要 HK」的显式意图；默认无头（撞墙报错不弹窗），需要人眼过验证码时在代理面板切成有头；**仅显式点名时运行**；需装 dsh-browser-cdp ≥1.22.0；价格：免费",
		noteEn: "Free: yes; no key; offshore tier using udm=14 web results; differs from Google(.com) by explicitly targeting the HK landing - without warmup .com gets 302d to .com.hk so they overlap; this engine is the explicit give-me-HK intent; headless by default (reports bot-wall instead of popping a window) - switch to headed in the proxy panel to solve a captcha; explicit selection only; needs dsh-browser-cdp >=1.22.0; price: free"
	},
	{
		id: "yandex_browser",
		label: "Yandex · 浏览器档",
		badge: "FREE",
		link: "https://yandex.com",
		price: "免费",
		noteZh: "免费可用：是；无需 key；外网档，**有头 + 代理**（无头必撞 SmartCaptcha）；**仅显式点名时运行**；需装 dsh-browser-cdp ≥1.15.0；价格：免费",
		noteEn: "Free: yes; no key; offshore tier - headed + proxy required (headless hits SmartCaptcha); explicit selection only; needs dsh-browser-cdp >=1.15.0; price: free"
	},
	{
		id: "mojeek_browser",
		label: "Mojeek · 浏览器档",
		badge: "FREE",
		link: "https://www.mojeek.com",
		price: "免费",
		noteZh: "免费可用：是；无需 key；外网档，**有头 + 代理**；真机 10/10（人工过一次验证码后）；**仅显式点名时运行**；需装 dsh-browser-cdp ≥1.15.0；价格：免费",
		noteEn: "Free: yes; no key; offshore tier - headed + proxy; real-machine 10/10 after solving one CAPTCHA manually; explicit selection only; needs dsh-browser-cdp >=1.15.0; price: free"
	},
	{
		id: "ecosia_browser",
		label: "Ecosia · 浏览器档",
		badge: "FREE",
		link: "https://www.ecosia.org",
		price: "免费",
		noteZh: "免费可用：是；无需 key；外网档，**有头 + 代理**；真机 10/10（人工过一次验证码后）；**仅显式点名时运行**；需装 dsh-browser-cdp ≥1.15.0；价格：免费",
		noteEn: "Free: yes; no key; offshore tier - headed + proxy; real-machine 10/10 after solving one CAPTCHA manually; explicit selection only; needs dsh-browser-cdp >=1.15.0; price: free"
	},
	{
		id: "brave_browser",
		label: "Brave Search · 浏览器档",
		badge: "FREE",
		link: "https://search.brave.com",
		price: "免费",
		noteZh: "免费可用：是；无需 key；外网档，**有头 + 代理**；⚠️ 主结果 href 是 /go/v1 跟踪壳，仅 result-cluster 卡带真链；**仅显式点名时运行**；需装 dsh-browser-cdp ≥1.15.0；价格：免费",
		noteEn: "Free: yes; no key; offshore tier - headed + proxy; WARNING: main result hrefs are /go/v1 redirect shells, only result-cluster cards carry real links; explicit selection only; needs dsh-browser-cdp >=1.15.0; price: free"
	},
	{
		id: "exa",
		label: "Exa",
		badge: "FREE",
		link: "https://dashboard.exa.ai/api-keys",
		price: "免key·$10/月",
		noteZh: "免费可用：是；无 key：MCP 匿名免费；配 key：约 $10/月额度（~1400 次）；价格：超额按量",
		noteEn: "Free: yes; no-key: anonymous MCP; with-key: ~$10/mo (~1,400 searches); price: pay-as-you-go beyond"
	},
	{
		id: "tavily",
		label: "Tavily",
		badge: "FREE",
		link: "https://app.tavily.com/home",
		price: "免key·1k/月",
		noteZh: "免费可用：是；无 key：keyless 匿名免费；配 key：约 1000 credits/月；价格：超额按量",
		noteEn: "Free: yes; no-key: keyless anonymous; with-key: ~1,000 credits/mo; price: pay-as-you-go beyond"
	},
	{
		id: "keenable",
		label: "Keenable",
		badge: "FREE",
		link: "https://keenable.ai/login",
		price: "免key",
		noteZh: "免费可用：是；无 key：公开 MCP 匿名；配 key：更高额度、按组织限流；价格：免费额度",
		noteEn: "Free: yes; no-key: public MCP anonymous; with-key: higher quota; price: free tier"
	},
	{
		id: "firecrawl",
		label: "Firecrawl",
		badge: "FREE",
		link: "https://www.firecrawl.dev",
		price: "免key·1k/月",
		noteZh: "免费可用：是；无 key：官方免 key 约 1000/月；配 key：提升限额；价格：超额按量",
		noteEn: "Free: yes; no-key: official keyless ~1,000/mo; with-key: higher limits; price: pay-as-you-go beyond"
	},
	{
		id: "parallel",
		label: "Parallel",
		badge: "FREE",
		link: "https://platform.parallel.ai",
		price: "免key",
		noteZh: "免费可用：是；无 key：官方 MCP 匿名额度；配 key：精确时间过滤+提额；价格：超额按量",
		noteEn: "Free: yes; no-key: official MCP anonymous; with-key: precise time filter + quota; price: pay-as-you-go beyond"
	},
	{
		id: "perplexity",
		label: "Perplexity",
		badge: "API KEY",
		link: "https://www.perplexity.ai/settings/api",
		price: "按量",
		noteZh: "免费可用：否；无 key：不可用；配 key：必需 PERPLEXITY_API_KEY；价格：按 token 计费",
		noteEn: "Free: no; no-key: unavailable; with-key: PERPLEXITY_API_KEY required; price: token-billed"
	},
	{
		id: "serpbase",
		label: "SerpBase · Google",
		badge: "API KEY",
		link: "https://serpbase.dev",
		price: "送100次",
		noteZh: "免费可用：注册送；无 key：不可用；配 key：注册送 100 次；价格：超额按量",
		noteEn: "Free: signup 100; no-key: unavailable; with-key: 100 free calls; price: pay-as-you-go beyond"
	},
	{
		id: "serply",
		label: "Serply · Google",
		badge: "API KEY",
		link: "https://serply.io",
		price: "2500/月",
		noteZh: "免费可用：新账户送；无 key：不可用；配 key：30 天内 2500 次免费；价格：超额按量",
		noteEn: "Free: new-account 2,500/30d; no-key: unavailable; with-key: 2,500 free in 30 days; price: beyond that"
	},
	{
		id: "deepseek-tools",
		label: "DeepSeek Tools · 直连",
		badge: "API KEY",
		link: "https://platform.deepseek.com/api_keys",
		price: "≈5厘/次",
		noteZh: "免费可用：否；无 key：不可用；配 key：与 DeepSeek Official 共用 DEEPSEEK_API_KEY；价格：按次计费 ≈5厘/次；直连 /v1/tools/search 无模型轮次，同 query 实测 ~0.3s（official 约 5-6s）",
		noteEn: "Free: no; no-key: unavailable; with-key: shares DEEPSEEK_API_KEY with DeepSeek Official; price: per-call ≈¥0.005; hits /v1/tools/search directly with no model turns — ~0.3s vs ~5-6s for official on the same query"
	},
	{
		id: "deepseek-image",
		label: "DeepSeek Image · 直连",
		badge: "API KEY",
		link: "https://platform.deepseek.com/api_keys",
		price: "≈5厘/次",
		noteZh: "免费可用：否；无 key：不可用；配 key：DEEPSEEK_API_KEY（与 DeepSeek Tools/Official 共用）；价格：按次计费 ≈5厘/次（$0.75/1000 次成功请求）；**显式专用**：不进自动回退与默认图槽；支持文搜图 text_to_image 与图搜图 image_to_image（URL/base64 + 可选 query/region）；返回的图片链为 7 天临时链接",
		noteEn: "Free: no; no-key: unavailable; with-key: DEEPSEEK_API_KEY (shared with DeepSeek Tools/Official); price: per-call ≈¥0.005 ($0.75 per 1,000 successful requests); explicit selection only (not in auto fallback or the default image slot); supports text_to_image and image_to_image (URL/base64 + optional query/region); returned image URLs are temporary links valid for 7 days"
	},
	{
		id: "deepseek-official",
		label: "DeepSeek Official",
		badge: "API KEY",
		link: "https://platform.deepseek.com/api_keys",
		price: "≈5厘/次",
		noteZh: "免费可用：否；无 key：不可用；配 key：必需 DEEPSEEK_API_KEY；价格（2026-10 官方）：Search $0.75/千次成功请求 ≈ 单次 5 厘；经 DSH 宿主的服务端工具调用 2026-11-01 前免费",
		noteEn: "Free: no; no-key: unavailable; with-key: DEEPSEEK_API_KEY; price (2026-10 official): Search $0.75 per 1,000 successful requests ≈ ¥0.005 per request; server-side tool calls via the DSH harness are free until 2026-11-01"
	},
	{
		id: "you",
		label: "You.com",
		badge: "API KEY",
		link: "https://you.com/platform/api-keys",
		price: "注册送额",
		noteZh: "免费可用：注册送；无 key：不可用；配 key：注册即送免费额度；价格：超额按量",
		noteEn: "Free: signup quota; no-key: unavailable; with-key: free on signup; price: pay-as-you-go beyond"
	},
	{
		id: "baidu",
		label: "Baidu · 百度千帆",
		badge: "API KEY",
		link: "https://console.bce.baidu.com/qianfan",
		price: "50次/日",
		noteZh: "免费可用：每日赠；无 key：不可用；配 key：每日赠 50 次；价格：超额后付费",
		noteEn: "Free: 50/day; no-key: unavailable; with-key: 50 free/day; price: post-pay beyond"
	},
	{
		id: "kimi",
		label: "Kimi · Moonshot",
		badge: "API KEY",
		link: "https://platform.moonshot.cn",
		price: "~¥0.01/次",
		noteZh: "免费可用：否；无 key：不可用；配 key：必需 MOONSHOT_API_KEY；价格：basic 约 ¥0.01/次",
		noteEn: "Free: no; no-key: unavailable; with-key: MOONSHOT_API_KEY; price: ~¥0.01/query"
	},
	{
		id: "aliyun",
		label: "Aliyun · 百炼",
		badge: "API KEY",
		link: "https://bailian.console.aliyun.com",
		price: "~¥0.03/次",
		noteZh: "免费可用：新用户送；无 key：不可用；配 key：新用户 200 次免费包；价格：约 ¥0.03/次",
		noteEn: "Free: 200 for new users; no-key: unavailable; with-key: DASHSCOPE_API_KEY; price: ~¥0.03/query"
	},
	{
		id: "doubao",
		label: "Doubao · 豆包搜索",
		badge: "API KEY",
		link: "https://console.volcengine.com/search-infinity/web-search",
		price: "500次/月",
		noteZh: "免费可用：每月送；无 key：不可用；配 key：每月 500 次免费；价格：超出按量",
		noteEn: "Free: 500/mo; no-key: unavailable; with-key: 500 free/month; price: pay-as-you-go beyond"
	},
	{
		id: "zhihu_global",
		label: "Zhihu · 知乎全网",
		badge: "API KEY",
		link: "https://developer.zhihu.com",
		price: "按量",
		noteZh: "免费可用：否；无 key：不可用；配 key：必需 ZHIHU_API_KEY（开放平台）；价格：按量，支持时间过滤",
		noteEn: "Free: no; no-key: unavailable; with-key: ZHIHU_API_KEY; price: per-use, supports time filter"
	},
	{
		id: "zhihu_site",
		label: "Zhihu · 知乎站内",
		badge: "API KEY",
		link: "https://developer.zhihu.com",
		price: "按量",
		noteZh: "免费可用：否；无 key：不可用；配 key：必需 ZHIHU_API_KEY；价格：按量，不支持时间过滤",
		noteEn: "Free: no; no-key: unavailable; with-key: ZHIHU_API_KEY; price: per-use, no time filter"
	},
	{
		id: "zhipu",
		label: "Zhipu · 智谱",
		badge: "API KEY",
		link: "https://bigmodel.cn/usercenter/proj-mgmt/apikeys",
		price: "¥0.03/次",
		noteZh: "免费可用：否；无 key：不可用；配 key：普通平台 ZHIPU_API_KEY（非 Coding Plan）；价格：search_pro 约 0.03 元/次（std 0.01 / sogou·quark 0.05）",
		noteEn: "Free: no; no-key: unavailable; with-key: platform ZHIPU_API_KEY (not Coding Plan); price: search_pro ~¥0.03 (std 0.01 / sogou·quark 0.05)"
	},
	{
		id: "bocha",
		label: "Bocha · 博查",
		badge: "API KEY",
		link: "https://open.bochaai.com",
		price: "¥0.036/次",
		noteZh: "免费可用：注册送；无 key：不可用；配 key：BOCHA_API_KEY，注册送额度；价格：约 0.036 元/次（DeepSeek 官方供应方，中文强）",
		noteEn: "Free: signup quota; no-key: unavailable; with-key: BOCHA_API_KEY; price: ~¥0.036/search (DeepSeek's official vendor, strong Chinese)"
	},
	{
		id: "metaso",
		label: "Metaso · 秘塔",
		badge: "API KEY",
		link: "https://metaso.cn",
		price: "¥0.03/次",
		noteZh: "免费可用：注册送；无 key：不可用；配 key：METASO_API_KEY(mk-)，注册送 5000 点；价格：约 0.03 元/query；支持网页/学术/文库多模态",
		noteEn: "Free: 5,000 on signup; no-key: unavailable; with-key: METASO_API_KEY(mk-); price: ~¥0.03/query; web/academic/docs"
	},
	{
		id: "openai",
		label: "OpenAI · 内置搜索",
		badge: "API KEY",
		link: "https://platform.openai.com/api-keys",
		price: "按次",
		noteZh: "免费可用：否；无 key：不可用；配 key：OPENAI_API_KEY；价格：模型内置 web_search 按次计费，仅显式选用",
		noteEn: "Free: no; no-key: unavailable; with-key: OPENAI_API_KEY; price: built-in web_search per-call, explicit use only"
	},
	{
		id: "gemini",
		label: "Gemini · 内置搜索",
		badge: "API KEY",
		link: "https://aistudio.google.com/apikey",
		price: "按次",
		noteZh: "免费可用：否；无 key：不可用；配 key：GEMINI_API_KEY / GOOGLE_API_KEY；价格：Google Search grounding 按次计费，仅显式选用",
		noteEn: "Free: no; no-key: unavailable; with-key: GEMINI/GOOGLE_API_KEY; price: Google Search grounding per-call, explicit use only"
	},
	{
		id: "claude",
		label: "Claude · 内置搜索",
		badge: "API KEY",
		link: "https://console.anthropic.com/settings/keys",
		price: "按次",
		noteZh: "免费可用：否；无 key：不可用；配 key：ANTHROPIC_API_KEY；价格：服务端 web_search 按次计费，仅显式选用",
		noteEn: "Free: no; no-key: unavailable; with-key: ANTHROPIC_API_KEY; price: server-side web_search per-call, explicit use only"
	},
	{
		id: "grok",
		label: "Grok · X 搜索",
		badge: "API KEY",
		link: "https://console.x.ai",
		price: "按次",
		noteZh: "免费可用：否；无 key：不可用；配 key：XAI_API_KEY；价格：xAI Responses API + x_search，按 token+工具次数计费，仅显式选用（X/Twitter）",
		noteEn: "Free: no; no-key: unavailable; with-key: XAI_API_KEY; price: xAI Responses + x_search, token+tool billed, explicit use only (X/Twitter)"
	},
	{
		id: "degoog",
		label: "Degoog · 自建聚合",
		badge: "FREE",
		link: "https://github.com/degoog-org/degoog",
		price: "自建",
		noteZh: "免费可用：自建实例后可用；无 key：不需要（自带实例池）；配 key：无；价格：自建服务器成本",
		noteEn: "Free: self-hosted; no-key: yes (instance pool); with-key: N/A; price: your own server"
	},
	{
		id: "brave_api",
		label: "Brave Search · API",
		badge: "API KEY",
		link: "https://api.search.brave.com",
		price: "$5/千次",
		noteZh: "免费可用：freemium；无 key：不可用；配 key：BRAVE_API_KEY（$5/1000 次）；价格：按量",
		noteEn: "Free: freemium; no-key: unavailable; with-key: BRAVE_API_KEY ($5/1,000 calls); price: pay-as-you-go"
	},
	{
		id: "serper",
		label: "Serper · Google",
		badge: "API KEY",
		link: "https://serper.dev",
		price: "送额度",
		noteZh: "免费可用：注册送；无 key：不可用；配 key：SERPER_API_KEY；价格：超额按量",
		noteEn: "Free: signup quota; no-key: unavailable; with-key: SERPER_API_KEY; price: beyond quota"
	},
	{
		id: "outcrawl",
		label: "Outcrawl",
		badge: "API KEY",
		link: "https://outcrawl.ai",
		price: "按量",
		noteZh: "免费可用：否；无 key：不可用；配 key：OUTCRAWL_API_KEY；价格：按量（无时间过滤）",
		noteEn: "Free: no; no-key: unavailable; with-key: OUTCRAWL_API_KEY; price: pay-as-you-go (no time filter)"
	},
	{
		id: "google",
		label: "Google · CSE",
		badge: "API KEY",
		link: "https://console.cloud.google.com/apis/credentials",
		price: "100次/日",
		noteZh: "免费可用：100 次/日；无 key：不可用；配 key：GOOGLE_CSE_API_KEY + googleCseId（cx）；价格：$5/1000 次",
		noteEn: "Free: 100/day; no-key: unavailable; with-key: GOOGLE_CSE_API_KEY + googleCseId (cx); price: $5/1,000 calls"
	},
	{
		id: "yandex_api",
		label: "Yandex · Search API",
		badge: "API KEY",
		link: "https://cloud.yandex.com",
		price: "按量",
		noteZh: "免费可用：否；无 key：不可用；配 key：YANDEX_API_KEY + yandexFolderId；**仅显式点名时运行**；价格：按量",
		noteEn: "Free: no; no-key: unavailable; with-key: YANDEX_API_KEY + yandexFolderId; explicit selection only; price: pay-as-you-go"
	},
	{
		id: "yuanbao",
		label: "腾讯元宝 · WSA",
		badge: "API KEY",
		link: "https://cloud.tencent.com/product/wsa",
		price: "按量",
		noteZh: "免费可用：否；无 key：不可用；配 key：YUANBAO_API_KEY；国内直连（不走代理）；**仅显式点名时运行**",
		noteEn: "Free: no; no-key: unavailable; with-key: YUANBAO_API_KEY; CN direct egress; explicit selection only"
	},
	{
		id: "specstream",
		label: "Specstream",
		badge: "API KEY",
		link: "https://specstream.ai",
		price: "按量",
		noteZh: "免费可用：否；无 key：不可用；配 key：SPECSTREAM_API_KEY；**仅显式点名时运行**；无时间过滤",
		noteEn: "Free: no; no-key: unavailable; with-key: SPECSTREAM_API_KEY; explicit selection only; no time filter"
	},
	{
		id: "tapline",
		label: "Tapline · Brave",
		badge: "API KEY",
		link: "https://tapline.sh",
		price: "按量",
		noteZh: "免费可用：否；无 key：不可用；配 key：TAPLINE_API_KEY；**仅显式点名时运行**；时间用 freshness",
		noteEn: "Free: no; no-key: unavailable; with-key: TAPLINE_API_KEY; explicit selection only; freshness time filter"
	},
	{
		id: "tinyfish",
		label: "TinyFish",
		badge: "API KEY",
		link: "https://tinyfish.ai",
		price: "按量",
		noteZh: "免费可用：否；无 key：不可用；配 key：TINYFISH_API_KEY；时间用 after_date",
		noteEn: "Free: no; no-key: unavailable; with-key: TINYFISH_API_KEY; after_date time filter"
	},
	{
		id: "jina",
		label: "Jina · Reader",
		badge: "API KEY",
		link: "https://jina.ai/reader",
		price: "freemium",
		noteZh: "免费可用：有免费额度；无 key：不可用；配 key：JINA_API_KEY；无时间过滤",
		noteEn: "Free: free tier; no-key: unavailable; with-key: JINA_API_KEY; no time filter"
	},
	{
		id: "wechat",
		label: "微信 · 搜狗",
		badge: "FREE",
		link: "https://weixin.sogou.com",
		price: "免费",
		noteZh: "免费可用：是；无需 key；国内直连；⚠️ /link 签名链单次有效、偶发验证码；**默认关闭**，需手动启用",
		noteEn: "Free: yes; no key; CN direct; /link signatures are single-use and CAPTCHAs are common; **disabled by default**"
	},
	{
		id: "toutiao",
		label: "头条 · 搜索",
		badge: "FREE",
		link: "https://so.toutiao.com",
		price: "免费",
		noteZh: "免费可用：是；无需 key；国内直连；JSON island 抽取；**默认关闭**，需手动启用",
		noteEn: "Free: yes; no key; CN direct; JSON-island extraction; **disabled by default**"
	},
	{
		id: "agy",
		label: "agy · 反重力 CLI",
		badge: "CLI",
		link: null,
		price: "本地",
		noteZh: "免费可用：是（本机 CLI）；无 key：不需要；配 key：暂无 API key 通道；**不进自动链**，未装 CLI 时自动跳过",
		noteEn: "Free: yes (local CLI); no-key: yes; with-key: no API-key channel yet; not in the auto chain; skipped when the CLI is missing"
	},
	{
		id: "yahoo",
		label: "Yahoo · Search",
		badge: "FREE",
		link: "https://search.yahoo.com",
		price: "免费",
		noteZh: "免费可用：是；无需 key；外网档（默认走代理）；结果链接是 /RU= 跳转壳，已解析成真链；**仅显式点名**",
		noteEn: "Free: yes; no key; global egress (proxy by default); /RU= redirect shells are resolved to real links; explicit selection only"
	},
	{
		id: "yahoojp",
		label: "Yahoo! JAPAN",
		badge: "FREE",
		link: "https://search.yahoo.co.jp",
		price: "免费",
		noteZh: "免费可用：是；无需 key；外网档；Google 索引的日本前台；时间档 vd=d|w|m1|y；**仅显式点名**",
		noteEn: "Free: yes; no key; global egress; Google index via Yahoo! JAPAN; time filter vd=d|w|m1|y; explicit selection only"
	},
	{
		id: "seznam",
		label: "Seznam · 捷克",
		badge: "FREE",
		link: "https://search.seznam.cz",
		price: "免费",
		noteZh: "免费可用：是；无需 key；外网档；结果在页面内嵌 JSON（renderer-state-data）；捷克语强、英语可用；**仅显式点名**",
		noteEn: "Free: yes; no key; global egress; hits live in the inlined renderer-state-data JSON; strong on Czech; explicit selection only"
	},
	{
		id: "naver",
		label: "Naver · 韩国",
		badge: "FREE",
		link: "https://search.naver.com",
		price: "免费",
		noteZh: "免费可用：是；无需 key；外网档；韩语首选，跳过 UGC/广告位；**仅显式点名**",
		noteEn: "Free: yes; no key; global egress; best for Korean, skips UGC/ads; explicit selection only"
	},
	{
		id: "daum",
		label: "Daum · 韩国",
		badge: "FREE",
		link: "https://search.daum.net",
		price: "免费",
		noteZh: "免费可用：是；无需 key；外网档；cubic 卡片抽取 + 经典列表兜底；**仅显式点名**",
		noteEn: "Free: yes; no key; global egress; cubic-card extraction with classic-list fallback; explicit selection only"
	},
	{
		id: "bilibili",
		label: "哔哩哔哩 · 视频",
		badge: "FREE",
		link: "https://www.bilibili.com",
		price: "免费",
		noteZh: "免费可用：是；无需 key；国内直连；只取视频结果组（标题/简介/发布日期）；**视频档**",
		noteEn: "Free: yes; no key; CN direct; video group only (title/description/date); video vertical"
	},
	{
		id: "googlenews",
		label: "Google News · RSS",
		badge: "FREE",
		link: "https://news.google.com",
		price: "免费",
		noteZh: "免费可用：是；无需 key；外网档；RSS，时间档拼进查询（when:）；**新闻档 · 仅显式点名**",
		noteEn: "Free: yes; no key; global egress; RSS, time filter via when:; news vertical, explicit selection only"
	},
	{
		id: "mwmbl",
		label: "Mwmbl · 小网站索引",
		badge: "FREE",
		link: "https://mwmbl.org",
		price: "免费",
		noteZh: "免费可用：是；无需 key；开源非营利小网站索引，rps 1.0；**不进自动链**",
		noteEn: "Free: yes; no key; open-source non-profit small-web index, rps 1.0; not in the auto chain"
	},
	{
		id: "sogou-video",
		label: "搜狗 · 视频",
		badge: "FREE",
		link: "https://v.sogou.com",
		price: "免费",
		noteZh: "免费可用：是；无需 key；国内直连；原始 HTML 即含视频卡，/vc/np 小写 base32 解出真链；**视频档 · 仅显式点名**",
		noteEn: "Free: yes; no key; CN direct; raw HTML carries the video cards, /vc/np lowercase base32 decodes to real links; video vertical, explicit selection only"
	},
	{
		id: "wikipedia",
		label: "维基百科 · wiki",
		badge: "FREE",
		link: "https://zh.wikipedia.org",
		price: "免费",
		noteZh: "免费可用：是；无需 key；需代理（直连被境）；list=search API，自定义 UA；**wiki 槽 · 仅显式点名**",
		noteEn: "Free: yes; no key; needs proxy (direct blocked); list=search API with custom UA; wiki slot, explicit selection only"
	},
	{
		id: "stackoverflow",
		label: "Stack Overflow · 开发者",
		badge: "FREE",
		link: "https://stackoverflow.com",
		price: "免费",
		noteZh: "免费可用：是；无需 key；api.stackexchange 直连；配额在 body；与 platform_search 同 URL 去重；**dev 槽 · 仅显式点名**",
		noteEn: "Free: yes; no key; api.stackexchange direct; quota in body; deduped with platform_search by URL; dev slot, explicit selection only"
	},
	{
		id: "csdn",
		label: "CSDN · 开发者",
		badge: "FREE",
		link: "https://so.csdn.net",
		price: "免费",
		noteZh: "免费可用：是；无需 key；国内直连；走 JSON API（页面是 SPA 壳）；剥追踪参；**dev 槽 · 仅显式点名**",
		noteEn: "Free: yes; no key; CN direct; JSON API (page is an SPA shell); tracking params stripped; dev slot, explicit selection only"
	},
	{
		id: "so_51cto",
		label: "51CTO · 开发者",
		badge: "FREE",
		link: "https://so.51cto.com",
		price: "免费",
		noteZh: "仅登记（blocked）：so.51cto.com 反爬壳（_0x + EO_Bot_Ssid），不发请求；**dev 槽 · 仅显式点名**",
		noteEn: "Registered only (blocked): so.51cto.com anti-bot shell (_0x + EO_Bot_Ssid), no request; dev slot, explicit selection only"
	},
	{
		id: "baidu_news_browser",
		label: "百度资讯 · 浏览器档",
		badge: "FREE",
		link: "https://www.baidu.com",
		price: "免费",
		noteZh: "免费可用：是；无需 key；百度资讯垂直（浏览器档）；2026-12-21 真机 10 卡、标题 h3、href 直链；**news 槽 · 仅显式点名**",
		noteEn: "Free: yes; no key; Baidu News vertical (browser tier); 2026-12-21 real capture: 10 cards, h3 titles, direct hrefs; news slot, explicit selection only"
	},
	{
		id: "baidu_baike_browser",
		label: "百度百科 · 浏览器档",
		badge: "FREE",
		link: "https://baike.baidu.com",
		price: "免费",
		noteZh: "免费可用：是；无需 key；百度百科词条搜索（浏览器档）；2026-12-21 真机 10 张词条卡（a.result-title + .result-content）；**baike 槽 · 仅显式点名**",
		noteEn: "Free: yes; no key; Baidu Baike entry search (browser tier); 2026-12-21 real capture: 10 lemma cards (a.result-title + .result-content); baike slot, explicit selection only"
	},
	{
		id: "baidu_image_browser",
		label: "百度图片 · 浏览器档",
		badge: "FREE",
		link: "https://image.baidu.com",
		price: "免费",
		noteZh: "免费可用：是；无需 key；百度图片（浏览器档）；2026-12-21 真机 30 cell / 20 图带 alt；url 取 detail href 的 fromurl（源页）→ objurl 兜底；**image 槽 · 仅显式点名**",
		noteEn: "Free: yes; no key; Baidu Images (browser tier); 2026-12-21 real capture: 30 cells / 20 with alt; url = fromurl (source page) from the detail href, objurl fallback; image slot, explicit selection only"
	},
	{
		id: "baidu_video_browser",
		label: "百度视频 · 浏览器档",
		badge: "FREE",
		link: "https://www.baidu.com",
		price: "免费",
		noteZh: "免费可用：是；无需 key；百度视频（浏览器档）；2026-12-21 真机 10 卡（div.video_list.video_short）；href 是 baidu.com/link 壳 → 逐条解析真链（默认 10 条）；**video 槽 · 仅显式点名**",
		noteEn: "Free: yes; no key; Baidu Video (browser tier); 2026-12-21 real capture: 10 cards (div.video_list.video_short); hrefs are baidu.com/link shells -> resolved one by one (default 10); video slot, explicit selection only"
	},
	{
		id: "sogou_news_browser",
		label: "搜狗资讯 · 浏览器档",
		badge: "FREE",
		link: "https://www.sogou.com",
		price: "免费",
		noteZh: "免费可用：是；无需 key；搜狗资讯 zixun 入口（浏览器档）；2026-12-21 ego-lite 真机 9 卡（li.result-card-wrap / .news-title）；⚠️ 新 Chrome profile 可能被 302 到 /captcha 需人工过验证；**news 槽 · 仅显式点名**",
		noteEn: "Free: yes; no key; Sogou News zixun entry (browser tier); 2026-12-21 ego-lite real capture: 9 cards (li.result-card-wrap / .news-title); a fresh Chrome profile may still 302 to /captcha and need a human pass; news slot, explicit selection only"
	},
	{
		id: "so360_video_browser",
		label: "360 视频 · 浏览器档",
		badge: "FREE",
		link: "https://tv.360kan.com",
		price: "免费",
		noteZh: "免费可用：是；无需 key；360 视频真入口 tv.360kan.com/s?q=（不是 so.com src=video）；2026-12-21 真机 20 张 a.v-item 视频卡（标题/时长/来源·日期）；**video 槽 · 仅显式点名**",
		noteEn: "Free: yes; no key; 360 Video real entry tv.360kan.com/s?q= (not so.com src=video); 2026-12-21 real capture: 20 a.v-item video cards (title/duration/source/date); video slot, explicit selection only"
	},
	{
		id: "google_video_browser",
		label: "谷歌视频 · 浏览器档",
		badge: "FREE",
		link: "https://www.google.com",
		price: "免费",
		noteZh: "免费可用：是；无需 key；谷歌视频 udm=vids（浏览器档）；2026-12-21 二轮 ego 代理出口实测 10 张 h3 卡，真链在卡片 data-curl/data-surl；⚠️ 需外部代理出口（network=global），直连常被判 /sorry；**video 槽 · 仅显式点名**",
		noteEn: "Free: yes; no key; Google Video udm=vids (browser tier); 2026-12-21 second-round ego proxy capture: 10 h3 cards with real links in card data-curl/data-surl; needs an external proxy egress (network=global); video slot, explicit selection only"
	},
	{
		id: "google_shorts_browser",
		label: "谷歌短视频 · 浏览器档",
		badge: "FREE",
		link: "https://www.google.com",
		price: "免费",
		noteZh: "免费可用：是；无需 key；谷歌短视频 udm=39（浏览器档）；2026-12-21 二轮 ego 代理出口实测 9 张 Shorts 卡 div.WVV5ke[data-vid]，真链 youtube.com/shorts/<vid>；⚠️ 需外部代理出口（network=global）；**shorts 槽 · 仅显式点名**",
		noteEn: "Free: yes; no key; Google Shorts udm=39 (browser tier); 2026-12-21 second-round ego proxy capture: 9 Shorts cards div.WVV5ke[data-vid], real links youtube.com/shorts/<vid>; needs an external proxy egress (network=global); shorts slot, explicit selection only"
	},
	{
		id: "google_image_browser",
		label: "谷歌图片 · 浏览器档",
		badge: "FREE",
		link: "https://www.google.com",
		price: "免费",
		noteZh: "免费可用：是；无需 key；谷歌图片 udm=2（浏览器档）；2026-12-21 真机落盘 100 张 div.vEWxFf，源页 = data-lpage（100/100 绝对 URL、0 个 google 域）、标题 img.HsbbGb[alt]；a[href] 是 /goto 壳不取；⚠️ 需外部代理出口（network=global），直连/频繁抓取会被判 /sorry；**image 槽 · 仅显式点名**",
		noteEn: "Free: yes; no key; Google Images udm=2 (browser tier); 2026-12-21 live capture: 100 div.vEWxFf cards; source page = data-lpage (100/100 absolute, 0 google hosts), title img.HsbbGb[alt]; a[href] is a /goto shell and is not used; needs a proxy egress (network=global): direct or repeated fetches hit /sorry; image slot, explicit selection only"
	}
];
const ENGINE_IDS = ENGINES.filter((engine) => engine.id !== "auto" && engine.id !== "multi").map((engine) => engine.id);
const DEFAULT_FALLBACK_ORDER = [
	"exa",
	"tavily",
	"keenable",
	"firecrawl",
	"parallel",
	"perplexity",
	"serpbase",
	"serply",
	"deepseek-tools",
	"deepseek-official",
	"you",
	"baidu",
	"kimi",
	"aliyun",
	"doubao",
	"zhipu",
	"bocha",
	"metaso",
	"zhihu_global",
	"zhihu_site",
	"bing",
	"anysearch",
	"ddg",
	"ddg-lite",
	"searxng"
];
const SEARXNG_PUBLIC_POOL = [
	"https://opnxng.com",
	"https://priv.au",
	"https://searx.be",
	"https://searx.tiekoetter.com",
	"https://search.inetol.net",
	"https://paulgo.io"
];
const normalizeFallbackOrder = (value) => {
	const configured = Array.isArray(value) ? value.filter((id) => ENGINE_IDS.includes(id)) : [];
	return [.../* @__PURE__ */ new Set([
		...configured,
		...DEFAULT_FALLBACK_ORDER,
		...ENGINE_IDS
	])];
};
async function bridgeJson(response, label) {
	const text = await response.text();
	let parsed = null;
	try {
		parsed = text ? JSON.parse(text) : null;
	} catch {
		parsed = null;
	}
	if (!response.ok) return {
		ok: false,
		code: "bridge-http",
		message: parsed && parsed.message ? String(parsed.message) : label + " HTTP " + response.status + (text ? ": " + text.slice(0, 80) : "")
	};
	if (parsed === null) return {
		ok: false,
		code: "bridge-bad-json",
		message: label + " 返回的不是 JSON（桥可能未挂载）"
	};
	return parsed;
}
async function bridgeDescribe() {
	return bridgeJson(await fetch(`${BRIDGE_PREFIX}/describe`, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: "{}"
	}), "describe");
}
async function bridgeMutate(payload) {
	return (await fetch(`${BRIDGE_PREFIX}/mutate`, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify(payload)
	})).json();
}
async function bridgeRawSearch(payload) {
	return (await fetch(`${BRIDGE_PREFIX}/raw-search`, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify(payload)
	})).json();
}
async function bridgeBrowserDep(payload) {
	return bridgeJson(await fetch(`${BRIDGE_PREFIX}/browser-dep`, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify(payload ?? {})
	}), "browser-dep");
}
async function bridgeSearxngProbe(urls) {
	return (await fetch(`${BRIDGE_PREFIX}/searxng-probe`, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify({ urls })
	})).json();
}
async function bridgeTestEngines(payload) {
	return (await fetch(`${BRIDGE_PREFIX}/test-engines`, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify(payload ?? {})
	})).json();
}
async function bridgeTakeoverStatus() {
	return (await fetch(`${BRIDGE_PREFIX}/takeover-status`, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: "{}"
	})).json();
}
async function bridgeProxyProbe(payload) {
	return (await fetch(`${BRIDGE_PREFIX}/proxy-probe`, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify(payload ?? {})
	})).json();
}
async function bridgeProxyFollow() {
	return (await fetch(`${BRIDGE_PREFIX}/proxy-follow`, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: "{}"
	})).json();
}
async function bridgePoolStatus() {
	return (await fetch(`${BRIDGE_PREFIX}/pool-status`, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: "{}"
	})).json();
}
async function bridgePoolHeaded(slotKey) {
	return (await fetch(`${BRIDGE_PREFIX}/pool-headed`, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify({ slotKey })
	})).json();
}
async function bridgeCheckUpdate() {
	return (await fetch(`${BRIDGE_PREFIX}/check-update`, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: "{}"
	})).json();
}
async function bridgeCredentialsStatus() {
	return (await fetch(`${BRIDGE_PREFIX}/credentials-status`, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: "{}"
	})).json();
}
async function bridgeCredentialsSet(key, value) {
	return (await fetch(`${BRIDGE_PREFIX}/credentials-set`, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify({
			key,
			value
		})
	})).json();
}
function summaryText() {
	return (typeof navigator === "undefined" ? "zh" : String(navigator.languages && navigator.languages[0] || navigator.language || "zh").toLowerCase()).startsWith("en") ? "13 engines · time filtering · platform search · web_fetch" : "13 个搜索引擎 · 时间筛选 · 平台搜索 · web_fetch";
}
const GUIDE_NS = "union-search";
const GUIDE_BASE_LOCALES = [
	"zh",
	"en",
	"ja",
	"ko",
	"fr",
	"de",
	"it",
	"ru",
	"es",
	"pt"
];
const GUIDE_COPY = {
	zh: {
		title: "快速上手",
		skip: "跳过引导",
		next: "下一步",
		prev: "上一步",
		done: "开始使用",
		restart: "重新查看引导",
		stepOf: (current, total) => `第 ${current} / ${total} 步`
	},
	en: {
		title: "Quick start",
		skip: "Skip guide",
		next: "Next",
		prev: "Back",
		done: "Get started",
		restart: "Show guide again",
		stepOf: (current, total) => `Step ${current} of ${total}`
	},
	ja: {
		title: "クイックスタート",
		skip: "ガイドをスキップ",
		next: "次へ",
		prev: "戻る",
		done: "はじめる",
		restart: "ガイドをもう一度表示",
		stepOf: (current, total) => `ステップ ${current} / ${total}`
	},
	ko: {
		title: "빠른 시작",
		skip: "가이드 건너뛰기",
		next: "다음",
		prev: "이전",
		done: "시작하기",
		restart: "가이드 다시 보기",
		stepOf: (current, total) => `${current} / ${total} 단계`
	},
	fr: {
		title: "Démarrage rapide",
		skip: "Ignorer le guide",
		next: "Suivant",
		prev: "Retour",
		done: "Commencer",
		restart: "Revoir le guide",
		stepOf: (current, total) => `Étape ${current} sur ${total}`
	},
	de: {
		title: "Schnellstart",
		skip: "Anleitung überspringen",
		next: "Weiter",
		prev: "Zurück",
		done: "Loslegen",
		restart: "Anleitung erneut anzeigen",
		stepOf: (current, total) => `Schritt ${current} von ${total}`
	},
	it: {
		title: "Avvio rapido",
		skip: "Salta la guida",
		next: "Avanti",
		prev: "Indietro",
		done: "Inizia",
		restart: "Rivedi la guida",
		stepOf: (current, total) => `Passo ${current} di ${total}`
	},
	ru: {
		title: "Быстрый старт",
		skip: "Пропустить руководство",
		next: "Далее",
		prev: "Назад",
		done: "Начать",
		restart: "Показать руководство снова",
		stepOf: (current, total) => `Шаг ${current} из ${total}`
	},
	es: {
		title: "Inicio rápido",
		skip: "Omitir la guía",
		next: "Siguiente",
		prev: "Atrás",
		done: "Empezar",
		restart: "Ver la guía de nuevo",
		stepOf: (current, total) => `Paso ${current} de ${total}`
	},
	pt: {
		title: "Início rápido",
		skip: "Ignorar o guia",
		next: "Próximo",
		prev: "Voltar",
		done: "Começar",
		restart: "Ver o guia novamente",
		stepOf: (current, total) => `Passo ${current} de ${total}`
	}
};
function normalizeGuideLocale(tag) {
	const primary = String(tag || "").toLowerCase().trim().split(/[-_]/)[0];
	return GUIDE_BASE_LOCALES.includes(primary) ? primary : "";
}
function currentGuideLocale() {
	try {
		return normalizeGuideLocale(typeof document === "undefined" ? "" : document.documentElement && document.documentElement.lang || "") || "en";
	} catch {
		return "en";
	}
}
function guideLocale(pref) {
	return normalizeGuideLocale(pref) || currentGuideLocale();
}
function guideLabels(locale) {
	return GUIDE_COPY[locale] || GUIDE_COPY.en;
}
function guideSteps(map, locale) {
	if (!map) return [];
	const order = [
		locale,
		"en",
		"zh"
	];
	for (const key of order) {
		const hit = key ? map[key] : void 0;
		if (hit && hit.length > 0) return hit;
	}
	for (const key of Object.keys(map)) if (map[key] && map[key].length > 0) return map[key];
	return [];
}
function guideStorageKey(ns) {
	return "dsh.guide." + ns + ".skipped";
}
function isGuideSkipped(ns) {
	try {
		return typeof localStorage !== "undefined" && localStorage.getItem(guideStorageKey(ns)) === "1";
	} catch {
		return false;
	}
}
function skipGuide(ns) {
	try {
		localStorage.setItem(guideStorageKey(ns), "1");
	} catch {}
}
function resetGuide(ns) {
	try {
		localStorage.removeItem(guideStorageKey(ns));
	} catch {}
}
const GUIDE_CSS = ".sgGuide{border:1px solid rgba(127,127,127,.28);background:rgba(127,127,127,.06);border-radius:12px;padding:14px 16px;margin:0}.sgGuideHead{display:flex;align-items:center;gap:8px;margin:0 0 10px}.sgGuideTitle{font-size:14px;font-weight:600}.sgGuideStep{font-size:12px;color:#6e6e73;margin-left:auto}@media (prefers-color-scheme: dark){.sgGuideStep{color:#a1a1a6}}.sgGuideBody{font-size:13px;line-height:1.6;min-height:52px}.sgGuideBody b{font-weight:600}.sgGuideDots{display:flex;gap:6px;margin:10px 0 0}.sgGuideDot{width:6px;height:6px;border-radius:50%;background:rgba(127,127,127,.3)}.sgGuideDot-on{background:#4d6bfe}.sgGuideFoot{display:flex;align-items:center;gap:8px;margin:12px 0 0}.sgGuideBtn{appearance:none;font:inherit;font-size:12px;padding:5px 12px;border-radius:8px;border:1px solid rgba(127,127,127,.3);background:transparent;color:inherit;cursor:pointer}.sgGuideBtn-primary{background:#4d6bfe;border-color:transparent;color:#fff}.sgGuideBtn-skip{margin-right:auto;color:#6e6e73;border-color:transparent;text-decoration:underline}.sgGuideRestart{appearance:none;font:inherit;font-size:12px;padding:0;border:0;background:transparent;color:#4d6bfe;cursor:pointer;text-decoration:underline;align-self:flex-start}";
function injectGuideCss() {
	try {
		if (typeof document === "undefined") return;
		if (typeof document.querySelector !== "function") return;
		if (typeof document.createElement !== "function") return;
		if (!document.head) return;
		if (document.querySelector("style[data-plugin-css=\"union-search-guide\"]") !== null) return;
		const tag = document.createElement("style");
		tag.dataset.pluginCss = "union-search-guide";
		tag.textContent = GUIDE_CSS;
		document.head.appendChild(tag);
	} catch {}
}
function GuidePanel(props) {
	const ns = props.ns;
	const steps = props.steps || [];
	const labels = guideLabels(guideLocale(props.locale));
	const [index, setIndex] = react.useState(0);
	react.useEffect(() => {
		injectGuideCss();
	}, []);
	if (steps.length === 0) return null;
	const current = steps[Math.min(index, steps.length - 1)];
	const last = index >= steps.length - 1;
	const finish = (skip) => {
		if (skip) skipGuide(ns);
		if (typeof props.onClose === "function") props.onClose();
	};
	return react_jsx_runtime.jsx("section", {
		className: "sgGuide",
		"aria-label": labels.title,
		children: [
			react_jsx_runtime.jsx("header", {
				className: "sgGuideHead",
				children: [react_jsx_runtime.jsx("span", {
					className: "sgGuideTitle",
					children: labels.title
				}), react_jsx_runtime.jsx("span", {
					className: "sgGuideStep",
					children: labels.stepOf(index + 1, steps.length)
				})]
			}),
			react_jsx_runtime.jsx("div", {
				className: "sgGuideBody",
				children: [react_jsx_runtime.jsx("b", { children: current.title }), react_jsx_runtime.jsx("div", { children: current.body })]
			}),
			react_jsx_runtime.jsx("div", {
				className: "sgGuideDots",
				"aria-hidden": "true",
				children: steps.map((step, i) => react_jsx_runtime.jsx("span", { className: "sgGuideDot" + (i === index ? " sgGuideDot-on" : "") }, "guide-dot-" + i))
			}),
			react_jsx_runtime.jsx("footer", {
				className: "sgGuideFoot",
				children: [
					react_jsx_runtime.jsx("button", {
						type: "button",
						className: "sgGuideBtn sgGuideBtn-skip",
						onClick: () => finish(true),
						children: labels.skip
					}),
					index > 0 ? react_jsx_runtime.jsx("button", {
						type: "button",
						className: "sgGuideBtn",
						onClick: () => setIndex(index - 1),
						children: labels.prev
					}) : null,
					last ? react_jsx_runtime.jsx("button", {
						type: "button",
						className: "sgGuideBtn sgGuideBtn-primary",
						onClick: () => finish(false),
						children: labels.done
					}) : react_jsx_runtime.jsx("button", {
						type: "button",
						className: "sgGuideBtn sgGuideBtn-primary",
						onClick: () => setIndex(index + 1),
						children: labels.next
					})
				]
			})
		]
	});
}
function Section(props) {
	const storageKey = "dsh.union-search.sec." + props.id;
	const [secOpen, setSecOpen] = react.useState(() => {
		try {
			const raw = localStorage.getItem(storageKey);
			return raw === null ? props.defaultOpen !== false : raw === "1";
		} catch {
			return props.defaultOpen !== false;
		}
	});
	const toggle = () => setSecOpen((o) => {
		try {
			localStorage.setItem(storageKey, o ? "0" : "1");
		} catch {}
		return !o;
	});
	return react_jsx_runtime.jsx("div", {
		className: secOpen ? "dshfs-sec dshfs-secOpen" : "dshfs-sec",
		children: [react_jsx_runtime.jsx("button", {
			type: "button",
			className: "dshfs-secHead",
			"aria-expanded": secOpen,
			onClick: toggle,
			children: [
				react_jsx_runtime.jsx("span", {
					className: "dshfs-secTitle",
					children: props.title
				}),
				props.badge ? react_jsx_runtime.jsx("span", {
					className: "dshfs-secBadge",
					children: props.badge
				}) : null,
				react_jsx_runtime.jsx("span", {
					className: secOpen ? "dshfs-chevron dshfs-chevronOpen" : "dshfs-chevron",
					children: "▾"
				})
			]
		}), secOpen ? react_jsx_runtime.jsx("div", {
			className: "dshfs-secBody",
			children: props.children
		}) : null]
	});
}
function GuideRestartButton(props) {
	const labels = guideLabels(guideLocale(props.locale));
	return react_jsx_runtime.jsx("button", {
		type: "button",
		className: "sgGuideRestart",
		style: props.style,
		onClick: () => {
			resetGuide(props.ns);
			if (typeof props.onOpen === "function") props.onOpen();
		},
		children: labels.restart
	});
}
const UNION_SEARCH_GUIDE_STEPS = {
	zh: [
		{
			title: "先用免费引擎",
			body: "Bing / DuckDuckGo / AnySearch / SearXNG 免 key 直接可用，Exa、Tavily、Keenable、Firecrawl、Parallel 不填 key 也能用。要更高额度或更专业的结果，再到下方「API 密钥」填付费引擎的 key；读取优先级：凭据中心 > 设置页 > 环境变量。"
		},
		{
			title: "auto 与 multi 怎么选",
			body: "auto 按查询语言和时间过滤自动优选单个引擎；multi 并发跑路由/优先级前 3 个已启用引擎并合并去重。要多源核对就用 multi_search 工具或把搜索引擎设为 multi；回退顺序在「全局回退优先级」里调整，被禁用的引擎会从所有链路里剔除。"
		},
		{
			title: "失败后去哪看",
			body: "搜索失败会按「回退触发条件」里勾选的失败类别换下一个引擎；取消某类勾选＝遇到该类错误就停下并报出原因（缺 key、被禁用、不支持时间过滤不算失败，始终换引擎）。排错先用底部「测试引擎 / 测试全部引擎」定位是哪个引擎挂了。"
		}
	],
	en: [
		{
			title: "Start with the free engines",
			body: "Bing / DuckDuckGo / AnySearch / SearXNG work with no key, and Exa, Tavily, Keenable, Firecrawl and Parallel also run keyless. For higher quota or professional results, add a paid engine's key under \"API keys\" below; keys resolve in this order: credential center > settings page > environment variables."
		},
		{
			title: "Pick auto or multi",
			body: "auto picks one engine from the query language and time filter; multi runs the top 3 enabled routed engines in parallel and merges duplicates. For cross-source checks use the multi_search tool or set the engine to multi; fallback order lives in \"Global fallback priority\", and disabled engines are excluded from every chain."
		},
		{
			title: "Where failures show up",
			body: "A failed search moves to the next engine only for the failure classes ticked in \"Fallback triggers\"; unticking one stops the chain and reports the error (missing key, disabled and no-time-filter are not failures and always move on). Diagnose with the \"Test engine / Test all engines\" buttons at the bottom."
		}
	]
};
function TagFilterBar(props) {
	const t = tt(props.lang);
	const axes = TAG_AXES;
	const filter = props.filter || {};
	const counts = props.counts || {};
	const active = axes.some((axis) => (filter[axis.id] || []).length > 0);
	const axisLabel = (axisId) => t.tagAxisTitle && t.tagAxisTitle[axisId] || axisId;
	const valueLabel = (key) => t.tagValue && t.tagValue[key] || key.replace(/^tag_/, "").replace(/_/g, "-");
	return react_jsx_runtime.jsx("div", {
		className: "dshfs-tagBar",
		children: [react_jsx_runtime.jsx("div", {
			className: "dshfs-tagBarHead",
			children: [react_jsx_runtime.jsx("span", {
				className: "dshfs-label",
				children: t.filterTitle
			}), active ? react_jsx_runtime.jsx("button", {
				type: "button",
				className: "dshfs-btn dshfs-tagClear",
				onClick: () => props.onFilterChange({}),
				children: t.filterClear
			}) : react_jsx_runtime.jsx("span", {
				className: "dshfs-hint",
				children: t.filterAll
			})]
		}), axes.map((axis) => react_jsx_runtime.jsx("div", {
			className: "dshfs-tagRow",
			children: [react_jsx_runtime.jsx("span", {
				className: "dshfs-tagAxisName",
				children: axisLabel(axis.id)
			}), ...axis.values.map((value) => {
				const key = "tag_" + axis.id + "_" + value.replace(/-/g, "_");
				const picked = (filter[axis.id] || []).includes(value);
				const total = counts[axis.id] && counts[axis.id][value] || 0;
				return react_jsx_runtime.jsx("button", {
					type: "button",
					className: "dshfs-tagChip" + (picked ? " dshfs-tagChipOn" : ""),
					disabled: total === 0 && !picked,
					onClick: () => {
						const cur = filter[axis.id] || [];
						const next = picked ? cur.filter((v) => v !== value) : [...cur, value];
						const merged = { ...filter };
						if (next.length) merged[axis.id] = next;
						else delete merged[axis.id];
						props.onFilterChange(merged);
					},
					children: valueLabel(key) + " " + total
				}, key);
			})]
		}, axis.id))]
	});
}
function UnionSearchCard(props) {
	const pageMode = !!(props && props.page);
	const [open, setOpen] = react.useState(pageMode);
	const [guideOpen, setGuideOpen] = react.useState(() => !isGuideSkipped(GUIDE_NS));
	const [state, setState] = react.useState({ status: "loading" });
	const [provider, setProvider] = react.useState("bing");
	const [disabledEngines, setDisabledEngines] = react.useState([]);
	const [tagFilter, setTagFilter] = react.useState({});
	const [batchMsg, setBatchMsg] = react.useState("");
	const [browserTierEnabled, setBrowserTierEnabled] = react.useState(true);
	const [browserDep, setBrowserDep] = react.useState(null);
	const [depBusy, setDepBusy] = react.useState(false);
	const [fallbackOrder, setFallbackOrder] = react.useState(DEFAULT_FALLBACK_ORDER);
	const [priorityDrag, setPriorityDrag] = react.useState(null);
	const [priorityDrop, setPriorityDrop] = react.useState(null);
	const priorityDragRef = react.useRef(null);
	const [fallbackOn, setFallbackOn] = react.useState(() => FAILURE_CLASS_META.map((cls) => cls.id));
	const [safeSearch, setSafeSearch] = react.useState("off");
	const [bingMarket, setBingMarket] = react.useState("zh-CN");
	const [anysearchKey, setAnysearchKey] = react.useState("");
	const [exaKey, setExaKey] = react.useState("");
	const [tavilyKey, setTavilyKey] = react.useState("");
	const [keenableKey, setKeenableKey] = react.useState("");
	const [firecrawlKey, setFirecrawlKey] = react.useState("");
	const [parallelKey, setParallelKey] = react.useState("");
	const [perplexityKey, setPerplexityKey] = react.useState("");
	const [deepseekKey, setDeepseekKey] = react.useState("");
	const [serpbaseKey, setSerpbaseKey] = react.useState("");
	const [serplyKey, setSerplyKey] = react.useState("");
	const [youcomKey, setYoucomKey] = react.useState("");
	const [baiduKey, setBaiduKey] = react.useState("");
	const [kimiKey, setKimiKey] = react.useState("");
	const [aliyunKey, setAliyunKey] = react.useState("");
	const [doubaoKey, setDoubaoKey] = react.useState("");
	const [openaiKey, setOpenaiKey] = react.useState("");
	const [geminiKey, setGeminiKey] = react.useState("");
	const [claudeKey, setClaudeKey] = react.useState("");
	const [zhihuKey, setZhihuKey] = react.useState("");
	const [zhipuKey, setZhipuKey] = react.useState("");
	const [bochaKey, setBochaKey] = react.useState("");
	const [metasoKey, setMetasoKey] = react.useState("");
	const [grokKey, setGrokKey] = react.useState("");
	const [braveApiKey, setBraveApiKey] = react.useState("");
	const [serperApiKey, setSerperApiKey] = react.useState("");
	const [outcrawlApiKey, setOutcrawlApiKey] = react.useState("");
	const [googleCseApiKey, setGoogleCseApiKey] = react.useState("");
	const [yandexApiKey, setYandexApiKey] = react.useState("");
	const [yuanbaoApiKey, setYuanbaoApiKey] = react.useState("");
	const [specstreamApiKey, setSpecstreamApiKey] = react.useState("");
	const [taplineApiKey, setTaplineApiKey] = react.useState("");
	const [tinyfishApiKey, setTinyfishApiKey] = react.useState("");
	const [jinaApiKey, setJinaApiKey] = react.useState("");
	const [platforms, setPlatforms] = react.useState([
		"github",
		"v2ex",
		"bilibili",
		"reddit",
		"hn",
		"stackoverflow",
		"wikipedia",
		"npm",
		"youtube",
		"vimeo"
	]);
	const [cacheTtl, setCacheTtl] = react.useState(5);
	const [blockSystemSearch, setBlockSystemSearch] = react.useState(false);
	const [autoRestoreOnDispose, setAutoRestoreOnDispose] = react.useState(true);
	const [takeoverStatus, setTakeoverStatus] = react.useState(null);
	const [fetchTakeover, setFetchTakeover] = react.useState(false);
	const [browserFetchTier, setBrowserFetchTier] = react.useState(false);
	const [browserFetchAllowHosts, setBrowserFetchAllowHosts] = react.useState("");
	const [deepseekToolsBaseUrl, setDeepseekToolsBaseUrl] = react.useState("");
	const [advanceFetchEnabled, setAdvanceFetchEnabled] = react.useState(true);
	const [advanceFetchAllowPrivate, setAdvanceFetchAllowPrivate] = react.useState(false);
	const [bridgeRestrictLoopback, setBridgeRestrictLoopback] = react.useState(false);
	const [httpsProxy, setHttpsProxy] = react.useState("");
	const [browserProxy, setBrowserProxy] = react.useState("");
	const [engineEgress, setEngineEgress] = react.useState({});
	const [browserEgress, setBrowserEgress] = react.useState({});
	const [browserWindowMode, setBrowserWindowMode] = react.useState({});
	const [preferredSources, setPreferredSources] = react.useState({});
	const [pool, setPool] = react.useState(null);
	const [poolBusy, setPoolBusy] = react.useState("");
	const [poolMsg, setPoolMsg] = react.useState("");
	const [probe, setProbe] = react.useState(null);
	const [follow, setFollow] = react.useState(null);
	const [probeBusy, setProbeBusy] = react.useState(false);
	const [searxngLang, setSearxngLang] = react.useState("auto");
	const [searxngMode, setSearxngMode] = react.useState("public");
	const [searxngLocalUrl, setSearxngLocalUrl] = react.useState("http://localhost:8080");
	const [searxngInstancesText, setSearxngInstancesText] = react.useState("");
	const [searxngProbing, setSearxngProbing] = react.useState(false);
	const [searxngProbeResults, setSearxngProbeResults] = react.useState(null);
	const [searxngPrimaryHint, setSearxngPrimaryHint] = react.useState("");
	const [testingAll, setTestingAll] = react.useState(false);
	const [testAllResults, setTestAllResults] = react.useState(null);
	const [suggestSelection, setSuggestSelection] = react.useState({});
	const [keysConfigured, setKeysConfigured] = react.useState({});
	const [keyStorage, setKeyStorage] = react.useState("credentials");
	const [credConfigured, setCredConfigured] = react.useState({});
	const [lang, setLang] = react.useState("zh");
	const [dirty, setDirty] = react.useState(false);
	const [saving, setSaving] = react.useState(false);
	const [failed, setFailed] = react.useState(false);
	const [saveError, setSaveError] = react.useState("");
	const [testing, setTesting] = react.useState(false);
	const [testResult, setTestResult] = react.useState(null);
	const [checkingUpdate, setCheckingUpdate] = react.useState(false);
	const [upgrading, setUpgrading] = react.useState(false);
	const [updateInfo, setUpdateInfo] = react.useState(null);
	const refreshFollow = react.useCallback(async () => {
		try {
			const r = await bridgeProxyFollow();
			setFollow(r && r.ok && r.value ? r.value : null);
		} catch {
			setFollow(null);
		}
	}, []);
	const refreshPool = react.useCallback(async () => {
		try {
			const r = await bridgePoolStatus();
			setPool(r && r.ok && r.value ? r.value : {
				available: false,
				slots: [],
				reason: r && r.message || "pool-status failed"
			});
		} catch (e) {
			setPool({
				available: false,
				slots: [],
				reason: e && e.message ? e.message : String(e)
			});
		}
	}, []);
	const autoSaveRef = react.useRef(null);
	const autoBaseRef = react.useRef(null);
	const [revision, setRevision] = react.useState(null);
	const [syncPhase, setSyncPhase] = react.useState("idle");
	const [syncFields, setSyncFields] = react.useState([]);
	const [syncNotice, setSyncNotice] = react.useState("");
	const ensureAutoSave = () => {
		if (autoSaveRef.current) return autoSaveRef.current;
		autoSaveRef.current = createAutoSave({
			ns: NS,
			mutate: (payload) => bridgeMutate(payload),
			describe: async () => {
				const r = await bridgeDescribe();
				const view = r && r.ok ? r.value.namespaces.find((n) => n.ns === NS) : void 0;
				return view ? view.revision : null;
			},
			onState: (next) => {
				setSyncPhase(next.phase);
				setSyncFields(next.fields ?? []);
				if (next.phase === "conflict") setSyncNotice(t.syncConflict);
				else if (next.phase === "error") setSyncNotice(next.message || next.code || t.syncError);
				else if (next.phase === "saved") setSyncNotice("");
			},
			onSaved: (info) => {
				if (typeof info.revision === "number") setRevision(info.revision);
			},
			onConflict: () => {
				autoBaseRef.current = null;
				load();
			}
		});
		return autoSaveRef.current;
	};
	react.useEffect(() => () => {
		if (autoSaveRef.current) autoSaveRef.current.dispose();
	}, []);
	const syncSnapshot = () => {
		const snapshot = {
			provider,
			disabledEngines,
			fallbackOrder: normalizeFallbackOrder(fallbackOrder),
			fallbackOn: normalizeFallbackOn(fallbackOn),
			lang,
			keyStorage,
			safeSearch,
			bingMarket,
			searxngMode,
			searxngLanguage: searxngLang,
			platforms,
			cacheTtl: Math.min(Math.max(Number(cacheTtl) ?? 5, 0), 5),
			blockSystemSearch,
			browserTierEnabled,
			autoRestoreOnDispose,
			fetchTakeover,
			browserFetchTier,
			browserFetchAllowHosts: String(browserFetchAllowHosts).trim(),
			deepseekToolsBaseUrl: String(deepseekToolsBaseUrl).trim(),
			advanceFetchEnabled,
			advanceFetchAllowPrivate,
			bridgeRestrictLoopback,
			httpsProxy: String(httpsProxy).trim(),
			browserProxy: String(browserProxy).trim(),
			engineEgress: engineEgress ?? {},
			browserEgress: browserEgress ?? {},
			browserWindowMode: browserWindowMode ?? {},
			preferredSources: preferredSources ?? {}
		};
		if (searxngMode === "local") snapshot.searxngLocalUrl = (searxngLocalUrl || "").trim() || "http://localhost:8080";
		if (searxngMode === "custom") snapshot.searxngInstances = [...new Set(searxngInstancesText.split(/\r?\n/).map((s) => s.trim()).filter(Boolean))];
		const encoded = {};
		for (const [field, value] of Object.entries(snapshot)) encoded[field] = JSON.stringify(value);
		return encoded;
	};
	react.useEffect(() => {
		if (state.status !== "ready") return;
		const autoSave = ensureAutoSave();
		const current = syncSnapshot();
		if (autoBaseRef.current === null) {
			autoBaseRef.current = current;
			return;
		}
		const base = autoBaseRef.current;
		for (const field of Object.keys(current)) {
			if (base[field] === current[field]) continue;
			base[field] = current[field];
			let value;
			try {
				value = JSON.parse(current[field]);
			} catch {
				value = current[field];
			}
			if (field === "fallbackOn") autoSave.push(field, [{
				op: "set",
				path: [field],
				value
			}, {
				op: "set",
				path: ["fallbackOnVersion"],
				value: 2
			}]);
			else autoSave.push(field, [{
				op: "set",
				path: [field],
				value
			}]);
		}
	});
	const load = react.useCallback(async () => {
		try {
			const result = await bridgeDescribe();
			if (result.ok) {
				const view = result.value.namespaces.find((n) => n.ns === NS);
				if (view) {
					const v = view.value ?? {};
					setProvider(v.provider ?? "ddg");
					setDisabledEngines(Array.isArray(v.disabledEngines) ? [...new Set(v.disabledEngines.filter((id) => ENGINES.some((engine) => engine.id === id && id !== "auto" && id !== "multi")))] : []);
					setFallbackOrder(normalizeFallbackOrder(v.fallbackOrder));
					setFallbackOn(migrateFallbackOn(v.fallbackOn, v.fallbackOnVersion));
					setSafeSearch(v.safeSearch === "strict" || v.safeSearch === "moderate" ? v.safeSearch : "off");
					setBingMarket(v.bingMarket === void 0 ? "zh-CN" : v.bingMarket);
					setSearxngMode(v.searxngMode === "local" || v.searxngMode === "custom" ? v.searxngMode : Array.isArray(v.searxngInstances) && v.searxngInstances.length > 0 ? "custom" : "public");
					setSearxngLocalUrl(v.searxngLocalUrl === void 0 || v.searxngLocalUrl === "" ? "http://localhost:8080" : v.searxngLocalUrl);
					setSearxngInstancesText(Array.isArray(v.searxngInstances) ? v.searxngInstances.join("\n") : "");
					setLang(v.lang === "en" ? "en" : "zh");
					setAnysearchKey(v.anysearchApiKey ?? "");
					setExaKey(v.exaApiKey ?? "");
					setTavilyKey(v.tavilyApiKey ?? "");
					setKeenableKey(v.keenableApiKey ?? "");
					setFirecrawlKey(v.firecrawlApiKey ?? "");
					setParallelKey(v.parallelApiKey ?? "");
					setPerplexityKey(v.perplexityApiKey ?? "");
					setDeepseekKey(v.deepseekApiKey ?? "");
					setSerpbaseKey(v.serpbaseApiKey ?? "");
					setSerplyKey(v.serplyApiKey ?? "");
					setYoucomKey(v.youcomApiKey ?? "");
					setBaiduKey(v.baiduApiKey ?? "");
					setKimiKey(v.kimiApiKey ?? "");
					setAliyunKey(v.aliyunApiKey ?? "");
					setDoubaoKey(v.doubaoApiKey ?? "");
					setOpenaiKey(v.openaiApiKey ?? "");
					setGeminiKey(v.geminiApiKey ?? "");
					setClaudeKey(v.claudeApiKey ?? "");
					setZhihuKey(v.zhihuApiKey ?? "");
					setZhipuKey(v.zhipuApiKey ?? "");
					setBochaKey(v.bochaApiKey ?? "");
					setMetasoKey(v.metasoApiKey ?? "");
					setGrokKey(v.grokApiKey ?? "");
					setPlatforms(Array.isArray(v.platforms) && v.platforms.length > 0 ? v.platforms : [
						"github",
						"v2ex",
						"bilibili",
						"reddit",
						"hn",
						"stackoverflow",
						"wikipedia",
						"npm",
						"youtube",
						"vimeo"
					]);
					setCacheTtl(v.cacheTtl === void 0 ? 5 : Math.min(Math.max(Number(v.cacheTtl) ?? 5, 0), 5));
					setBlockSystemSearch(v.blockSystemSearch === true);
					setBrowserTierEnabled(v.browserTierEnabled !== false);
					setAutoRestoreOnDispose(v.autoRestoreOnDispose !== false);
					setFetchTakeover(v.fetchTakeover === true);
					setBrowserFetchTier(v.browserFetchTier === true);
					setBrowserFetchAllowHosts(typeof v.browserFetchAllowHosts === "string" ? v.browserFetchAllowHosts : "");
					setDeepseekToolsBaseUrl(typeof v.deepseekToolsBaseUrl === "string" ? v.deepseekToolsBaseUrl : "");
					setAdvanceFetchEnabled(v.advanceFetchEnabled !== false);
					setAdvanceFetchAllowPrivate(v.advanceFetchAllowPrivate === true);
					setBridgeRestrictLoopback(v.bridgeRestrictLoopback === true);
					setHttpsProxy(typeof v.httpsProxy === "string" ? v.httpsProxy : "");
					setBrowserProxy(typeof v.browserProxy === "string" ? v.browserProxy : "");
					setEngineEgress(v.engineEgress && typeof v.engineEgress === "object" && !Array.isArray(v.engineEgress) ? { ...v.engineEgress } : {});
					setBrowserEgress(v.browserEgress && typeof v.browserEgress === "object" && !Array.isArray(v.browserEgress) ? { ...v.browserEgress } : {});
					setBrowserWindowMode(v.browserWindowMode && typeof v.browserWindowMode === "object" && !Array.isArray(v.browserWindowMode) ? { ...v.browserWindowMode } : {});
					setPreferredSources(v.preferredSources && typeof v.preferredSources === "object" && !Array.isArray(v.preferredSources) ? { ...v.preferredSources } : {});
					setSearxngLang(typeof v.searxngLanguage === "string" && v.searxngLanguage ? v.searxngLanguage : "auto");
					const configured = {};
					for (const secret of view.secrets ?? []) if (secret.set) {
						const path = secret.path.join(".");
						if (path === "anysearchApiKey") configured.anysearch = true;
						if (path === "exaApiKey") configured.exa = true;
						if (path === "tavilyApiKey") configured.tavily = true;
						if (path === "keenableApiKey") configured.keenable = true;
						if (path === "firecrawlApiKey") configured.firecrawl = true;
						if (path === "parallelApiKey") configured.parallel = true;
						if (path === "perplexityApiKey") configured.perplexity = true;
						if (path === "deepseekApiKey") configured.deepseek = true;
						if (path === "serpbaseApiKey") configured.serpbase = true;
						if (path === "serplyApiKey") configured.serply = true;
						if (path === "youcomApiKey") configured.youcom = true;
						if (path === "baiduApiKey") configured.baidu = true;
						if (path === "kimiApiKey") configured.kimi = true;
						if (path === "aliyunApiKey") configured.aliyun = true;
						if (path === "doubaoApiKey") configured.doubao = true;
						if (path === "openaiApiKey") configured.openai = true;
						if (path === "geminiApiKey") configured.gemini = true;
						if (path === "claudeApiKey") configured.claude = true;
						if (path === "zhihuApiKey") configured.zhihu = true;
						if (path === "zhipuApiKey") configured.zhipu = true;
						if (path === "bochaApiKey") configured.bocha = true;
						if (path === "metasoApiKey") configured.metaso = true;
						if (path === "grokApiKey") configured.grok = true;
						if (path === "braveApiKey") configured.brave_api = true;
						if (path === "serperApiKey") configured.serper = true;
						if (path === "outcrawlApiKey") configured.outcrawl = true;
						if (path === "googleCseApiKey") configured.google = true;
						if (path === "yandexApiKey") configured.yandex_api = true;
						if (path === "yuanbaoApiKey") configured.yuanbao = true;
						if (path === "specstreamApiKey") configured.specstream = true;
						if (path === "taplineApiKey") configured.tapline = true;
						if (path === "tinyfishApiKey") configured.tinyfish = true;
						if (path === "jinaApiKey") configured.jina = true;
					}
					setKeysConfigured(configured);
					setKeyStorage(v.keyStorage === "settings" ? "settings" : "credentials");
					setState({
						status: "ready",
						writable: result.value.writable
					});
					if (typeof view.revision === "number") setRevision(view.revision);
					const autoSaveNow = ensureAutoSave();
					autoSaveNow.setRevision(typeof view.revision === "number" ? view.revision : null);
					autoSaveNow.reset();
					autoBaseRef.current = null;
					try {
						const cred = await bridgeCredentialsStatus();
						if (cred.ok) {
							const cc = {};
							const map = {
								anysearchApiKey: "anysearch",
								exaApiKey: "exa",
								tavilyApiKey: "tavily",
								keenableApiKey: "keenable",
								firecrawlApiKey: "firecrawl",
								parallelApiKey: "parallel",
								perplexityApiKey: "perplexity",
								deepseekApiKey: "deepseek",
								serpbaseApiKey: "serpbase",
								serplyApiKey: "serply",
								youcomApiKey: "youcom",
								baiduApiKey: "baidu",
								kimiApiKey: "kimi",
								aliyunApiKey: "aliyun",
								doubaoApiKey: "doubao",
								openaiApiKey: "openai",
								geminiApiKey: "gemini",
								claudeApiKey: "claude",
								zhihuApiKey: "zhihu",
								zhipuApiKey: "zhipu",
								bochaApiKey: "bocha",
								metasoApiKey: "metaso",
								grokApiKey: "grok"
							};
							for (const [k, v] of Object.entries(cred.value.configured ?? {})) if (map[k]) cc[map[k]] = v;
							setCredConfigured(cc);
						}
					} catch {}
					try {
						const ts = await bridgeTakeoverStatus();
						if (ts && ts.ok && ts.value) setTakeoverStatus(ts.value);
					} catch {}
				} else setState({ status: "unavailable" });
			} else setState({ status: "unavailable" });
		} catch {
			setState({ status: "unavailable" });
		}
	}, []);
	react.useEffect(() => {
		load();
		refreshPool();
		refreshFollow();
		refreshDep(false);
	}, [
		load,
		refreshPool,
		refreshFollow
	]);
	async function refreshDep(force) {
		setDepBusy(true);
		try {
			const r = await bridgeBrowserDep(force ? {
				force: true,
				write: true
			} : {});
			setBrowserDep(r && r.ok ? r.value : {
				state: "unknown",
				reason: String(r && r.message || "bridge error")
			});
		} catch (e) {
			setBrowserDep({
				state: "unknown",
				reason: e && e.message ? e.message : String(e)
			});
		} finally {
			setDepBusy(false);
		}
	}
	const select = (value) => {
		setProvider(value);
		setDirty(true);
		setFailed(false);
		setSaveError("");
	};
	const runSearxngProbe = async () => {
		let urls;
		if (searxngMode === "local") urls = [(searxngLocalUrl || "").trim() || "http://localhost:8080"];
		else if (searxngMode === "custom") {
			urls = [...new Set(searxngInstancesText.split(/\r?\n/).map((s) => s.trim()).filter(Boolean))];
			if (urls.length === 0) {
				setSearxngProbeResults([{
					url: "",
					ok: false,
					error: t.searxngProbeFailEmpty
				}]);
				return;
			}
		} else urls = SEARXNG_PUBLIC_POOL;
		setSearxngProbing(true);
		setSearxngProbeResults(null);
		try {
			const result = await bridgeSearxngProbe(urls);
			if (result && result.ok) setSearxngProbeResults(result.value.results);
			else setSearxngProbeResults([{
				url: "",
				ok: false,
				error: result && result.message || "probe failed"
			}]);
		} catch (e) {
			setSearxngProbeResults([{
				url: "",
				ok: false,
				error: e && e.message ? e.message : String(e)
			}]);
		} finally {
			setSearxngProbing(false);
		}
	};
	const searxngProbeLine = (r) => (r.ok ? "✓ " : "✗ ") + (r.url ? r.url + " — " : "") + (r.ok ? `${r.latencyMs}ms · ${r.results}` : `${r.error ?? (r.status !== void 0 ? `HTTP ${r.status}` : "failed")}${r.hint ? ` ${r.hint}` : ""}`);
	const useAsPrimary = (url) => {
		if (!url) return;
		if (searxngMode === "local") setSearxngLocalUrl(url);
		else if (searxngMode === "custom") {
			const rest = searxngInstancesText.split(/\r?\n/).map((s) => s.trim()).filter(Boolean).filter((s) => s !== url);
			setSearxngInstancesText([url, ...rest].join("\n"));
		} else {
			setSearxngMode("custom");
			setSearxngInstancesText(url);
			setSearxngProbeResults(null);
		}
		setSearxngPrimaryHint("");
		if (provider !== "searxng") {
			if ([
				"bing",
				"ddg",
				"ddg-lite",
				"anysearch"
			].includes(provider)) setProvider("searxng");
			else setSearxngPrimaryHint(t.searxngUsePrimaryKeptMode);
		}
		setDirty(true);
		setFailed(false);
		setSaveError("");
	};
	const runTestAllEngines = async () => {
		setTestingAll(true);
		setTestAllResults(null);
		setSuggestSelection({});
		try {
			const result = await bridgeTestEngines({});
			if (result && result.ok) {
				const rows = result.value.results ?? [];
				setTestAllResults(rows);
				const failed = rows.filter((r) => r.status === "fail" && r.engine && r.engine !== "auto" && r.engine !== "multi" && r.engine !== "—").map((r) => r.engine);
				setSuggestSelection(Object.fromEntries(failed.map((engine) => [engine, true])));
			} else setTestAllResults([{
				engine: "—",
				status: "fail",
				error: result && result.message || "test failed"
			}]);
		} catch (e) {
			setTestAllResults([{
				engine: "—",
				status: "fail",
				error: e && e.message ? e.message : String(e)
			}]);
		} finally {
			setTestingAll(false);
		}
	};
	const save = async () => {
		setSaving(true);
		setFailed(false);
		setSaveError("");
		const errors = [];
		try {
			const keyFields = [
				["anysearchApiKey", anysearchKey],
				["exaApiKey", exaKey],
				["tavilyApiKey", tavilyKey],
				["keenableApiKey", keenableKey],
				["firecrawlApiKey", firecrawlKey],
				["parallelApiKey", parallelKey],
				["perplexityApiKey", perplexityKey],
				["deepseekApiKey", deepseekKey],
				["serpbaseApiKey", serpbaseKey],
				["serplyApiKey", serplyKey],
				["youcomApiKey", youcomKey],
				["baiduApiKey", baiduKey],
				["kimiApiKey", kimiKey],
				["aliyunApiKey", aliyunKey],
				["doubaoApiKey", doubaoKey],
				["openaiApiKey", openaiKey],
				["geminiApiKey", geminiKey],
				["claudeApiKey", claudeKey],
				["zhihuApiKey", zhihuKey],
				["zhipuApiKey", zhipuKey],
				["bochaApiKey", bochaKey],
				["metasoApiKey", metasoKey],
				["grokApiKey", grokKey],
				["braveApiKey", braveApiKey],
				["serperApiKey", serperApiKey],
				["outcrawlApiKey", outcrawlApiKey],
				["googleCseApiKey", googleCseApiKey],
				["yandexApiKey", yandexApiKey],
				["yuanbaoApiKey", yuanbaoApiKey],
				["specstreamApiKey", specstreamApiKey],
				["taplineApiKey", taplineApiKey],
				["tinyfishApiKey", tinyfishApiKey],
				["jinaApiKey", jinaApiKey]
			];
			if (keyStorage === "credentials") for (const [field, value] of keyFields) {
				if (!value.trim()) continue;
				const r = await bridgeCredentialsSet(field, value.trim());
				if (!r || !r.ok) {
					const code = r && r.code || "error";
					const msg = r && r.message || "";
					errors.push(`credentials-set ${field}: ${code}${msg ? " — " + msg : ""}`);
				}
			}
			const ops = [{
				op: "set",
				path: ["provider"],
				value: provider
			}];
			ops.push({
				op: "set",
				path: ["disabledEngines"],
				value: disabledEngines
			});
			ops.push({
				op: "set",
				path: ["fallbackOrder"],
				value: normalizeFallbackOrder(fallbackOrder)
			});
			ops.push({
				op: "set",
				path: ["fallbackOn"],
				value: normalizeFallbackOn(fallbackOn)
			});
			ops.push({
				op: "set",
				path: ["fallbackOnVersion"],
				value: 2
			});
			ops.push({
				op: "set",
				path: ["lang"],
				value: lang
			});
			ops.push({
				op: "set",
				path: ["keyStorage"],
				value: keyStorage
			});
			ops.push({
				op: "set",
				path: ["safeSearch"],
				value: safeSearch
			});
			ops.push({
				op: "set",
				path: ["bingMarket"],
				value: bingMarket
			});
			ops.push({
				op: "set",
				path: ["searxngMode"],
				value: searxngMode
			});
			if (searxngMode === "local") ops.push({
				op: "set",
				path: ["searxngLocalUrl"],
				value: (searxngLocalUrl || "").trim() || "http://localhost:8080"
			});
			if (searxngMode === "custom") {
				const searxngList = [...new Set(searxngInstancesText.split(/\r?\n/).map((s) => s.trim()).filter(Boolean))];
				ops.push({
					op: "set",
					path: ["searxngInstances"],
					value: searxngList
				});
			}
			if (keyStorage !== "credentials") {
				for (const [field, value] of keyFields) if (value.trim()) ops.push({
					op: "set",
					path: [field],
					value: value.trim()
				});
			}
			ops.push({
				op: "set",
				path: ["platforms"],
				value: platforms
			});
			ops.push({
				op: "set",
				path: ["cacheTtl"],
				value: Math.min(Math.max(Number(cacheTtl) ?? 5, 0), 5)
			});
			ops.push({
				op: "set",
				path: ["blockSystemSearch"],
				value: blockSystemSearch
			});
			ops.push({
				op: "set",
				path: ["browserTierEnabled"],
				value: browserTierEnabled
			});
			ops.push({
				op: "set",
				path: ["autoRestoreOnDispose"],
				value: autoRestoreOnDispose
			});
			ops.push({
				op: "set",
				path: ["fetchTakeover"],
				value: fetchTakeover
			});
			ops.push({
				op: "set",
				path: ["browserFetchTier"],
				value: browserFetchTier
			});
			ops.push({
				op: "set",
				path: ["browserFetchAllowHosts"],
				value: String(browserFetchAllowHosts).trim()
			});
			ops.push({
				op: "set",
				path: ["deepseekToolsBaseUrl"],
				value: String(deepseekToolsBaseUrl).trim()
			});
			ops.push({
				op: "set",
				path: ["advanceFetchEnabled"],
				value: advanceFetchEnabled
			});
			ops.push({
				op: "set",
				path: ["advanceFetchAllowPrivate"],
				value: advanceFetchAllowPrivate
			});
			ops.push({
				op: "set",
				path: ["bridgeRestrictLoopback"],
				value: bridgeRestrictLoopback
			});
			ops.push({
				op: "set",
				path: ["httpsProxy"],
				value: String(httpsProxy).trim()
			});
			ops.push({
				op: "set",
				path: ["browserProxy"],
				value: String(browserProxy).trim()
			});
			ops.push({
				op: "set",
				path: ["engineEgress"],
				value: engineEgress ?? {}
			});
			ops.push({
				op: "set",
				path: ["browserEgress"],
				value: browserEgress ?? {}
			});
			ops.push({
				op: "set",
				path: ["browserWindowMode"],
				value: browserWindowMode ?? {}
			});
			ops.push({
				op: "set",
				path: ["preferredSources"],
				value: preferredSources ?? {}
			});
			ops.push({
				op: "set",
				path: ["searxngLanguage"],
				value: searxngLang
			});
			const result = await bridgeMutate({
				ns: NS,
				ops
			});
			if (!result || !result.ok) {
				const code = result && result.code || "error";
				const msg = result && result.message || "";
				errors.push(`mutate: ${code}${msg ? " — " + msg : ""}`);
			}
			if (errors.length === 0) {
				setDirty(false);
				setProvider(result.value.value.provider ?? provider);
				setFailed(false);
				setSaveError("");
				load();
			} else {
				const detail = errors.join("; ");
				setFailed(true);
				setSaveError(detail);
				console.error("[dsh-union-search] save failed:", detail);
			}
		} catch (e) {
			const msg = e && e.message ? e.message : String(e);
			setFailed(true);
			setSaveError(`exception: ${msg}`);
			console.error("[dsh-union-search] save exception:", e);
		} finally {
			setSaving(false);
		}
	};
	const discard = () => {
		load();
		setDirty(false);
		setFailed(false);
		setSaveError("");
	};
	const runTest = async () => {
		setTesting(true);
		setTestResult(null);
		setFailed(false);
		setSaveError("");
		try {
			const result = await bridgeRawSearch({
				query: "DeepSeek Harness",
				maxResults: 2,
				engine: provider
			});
			if (result.ok) {
				const sources = result.value.sources ?? [];
				setTestResult({
					ok: true,
					count: sources.length,
					engine: result.value.provider === "multi_search" ? "multi" : result.value.provider ?? provider,
					content: result.value.content ?? "",
					sample: sources[0]?.title ?? ""
				});
			} else setTestResult({
				ok: false,
				error: result.message ?? "unknown error"
			});
		} catch {
			setTestResult({
				ok: false,
				error: "request failed"
			});
		} finally {
			setTesting(false);
		}
	};
	const runCheckUpdate = async () => {
		setCheckingUpdate(true);
		setUpdateInfo(null);
		setFailed(false);
		setSaveError("");
		try {
			const result = await bridgeCheckUpdate();
			if (result.ok) setUpdateInfo({
				ok: true,
				...result.value
			});
			else setUpdateInfo({ ok: false });
		} catch {
			setUpdateInfo({ ok: false });
		} finally {
			setCheckingUpdate(false);
		}
	};
	const runUpdate = async () => {
		setUpgrading(true);
		setUpdateInfo(null);
		setFailed(false);
		setSaveError("");
		try {
			const result = await (await fetch(`${BRIDGE_PREFIX}/update`, {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: "{}"
			})).json();
			if (result.ok) setUpdateInfo({
				ok: true,
				hasUpdate: false,
				upgraded: true,
				message: result.value.message,
				latest: result.value.latest
			});
			else setUpdateInfo({
				ok: false,
				upgradeFailed: result.message ?? "upgrade failed"
			});
		} catch {
			setUpdateInfo({
				ok: false,
				upgradeFailed: "request failed"
			});
		} finally {
			setUpgrading(false);
		}
	};
	if (state.status === "loading") return null;
	const ready = state.status === "ready";
	const t = tt(lang);
	const runProbe = async () => {
		setProbeBusy(true);
		try {
			const r = await bridgeProxyProbe({});
			if (r && r.ok) setProbe(r.value ?? {});
			else setProbe({ error: r && (r.message || r.code) || "probe failed" });
		} catch (e) {
			setProbe({ error: e && e.message ? e.message : String(e) });
		} finally {
			setProbeBusy(false);
		}
	};
	const escalateSlot = async (slotKey) => {
		setPoolBusy(slotKey);
		setPoolMsg("");
		try {
			const r = await bridgePoolHeaded(slotKey);
			if (r && r.ok) {
				setPoolMsg(t.poolOpenDone);
				await refreshPool();
			} else setPoolMsg(t.poolOpenFailed + "：" + (r && (r.message || r.code) || "error"));
		} catch (e) {
			setPoolMsg(t.poolOpenFailed + "：" + (e && e.message ? e.message : String(e)));
		} finally {
			setPoolBusy("");
		}
	};
	const title = "Union Search";
	const description = t.description;
	const enabledEngineCount = ENGINES.filter((e) => e.id !== "auto" && e.id !== "multi" && !disabledEngines.includes(e.id)).length;
	const allEngineChoices = ENGINES.filter((engine) => engine.id !== "auto" && engine.id !== "multi");
	const visibleEngines = filterEnginesByTags(allEngineChoices, tagFilter);
	const hiddenByFilterCount = allEngineChoices.length - visibleEngines.length;
	const engineTagCounts = tagCounts(allEngineChoices);
	const persistBatchEngines = async (nextDisabled, nextProvider, message) => {
		setSaving(true);
		setFailed(false);
		setSaveError("");
		try {
			const ops = [{
				op: "set",
				path: ["disabledEngines"],
				value: nextDisabled
			}];
			if (nextProvider) ops.push({
				op: "set",
				path: ["provider"],
				value: nextProvider
			});
			const result = await bridgeMutate({
				ns: NS,
				ops
			});
			if (!result || !result.ok) {
				const code = result && result.code || "error";
				const msg = result && result.message || "";
				setFailed(true);
				setSaveError(`mutate: ${code}${msg ? " — " + msg : ""}`);
				setBatchMsg(t.batchSaveFailed);
				setDirty(true);
				return false;
			}
			setBatchMsg(message);
			return true;
		} catch (e) {
			const msg = e && e.message ? e.message : String(e);
			setFailed(true);
			setSaveError(`exception: ${msg}`);
			setBatchMsg(t.batchSaveFailed);
			setDirty(true);
			return false;
		} finally {
			setSaving(false);
		}
	};
	const toggleBatchEngines = (wantEnabled) => {
		const hits = visibleEngines.map((engine) => engine.id);
		if (!hits.length) return;
		const allIds = allEngineChoices.map((engine) => engine.id);
		const { nextDisabled, skipped, changed } = computeBatchToggle(disabledEngines, hits, allIds, wantEnabled);
		if (!changed) {
			setBatchMsg(skipped > 0 ? t.batchSkipped(skipped) : t.batchNoop);
			return;
		}
		const nextProvider = !wantEnabled && hits.includes(provider) ? "auto" : null;
		setDisabledEngines(nextDisabled);
		if (nextProvider) setProvider(nextProvider);
		const message = skipped > 0 ? t.batchSkipped(skipped) : t.batchSaved;
		persistBatchEngines(nextDisabled, nextProvider, message);
	};
	const currentEngine = ENGINES.find((e) => e.id === provider) ?? ENGINES.find((e) => e.id === "bing") ?? ENGINES[0];
	const moveFallbackEngine = (engineId, delta) => {
		setFallbackOrder((prev) => {
			return moveInPriorityOrder(normalizeFallbackOrder(prev), engineId, delta, disabledEngines);
		});
		setDirty(true);
		setFailed(false);
		setSaveError("");
	};
	const applyPriorityOrder = (next) => {
		const current = partitionFallbackOrder(normalizeFallbackOrder(fallbackOrder), disabledEngines);
		const view = Array.isArray(next) ? next : current;
		if (view.join(",") === current.join(",")) return false;
		setFallbackOrder(view.slice());
		setDirty(true);
		setFailed(false);
		setSaveError("");
		return true;
	};
	const samePriorityGroup = (a, b) => disabledEngines.includes(a) === disabledEngines.includes(b);
	const endPriorityDrag = () => {
		priorityDragRef.current = null;
		setPriorityDrag(null);
		setPriorityDrop(null);
	};
	const dragEngineStart = (engineId) => (e) => {
		priorityDragRef.current = engineId;
		setPriorityDrag(engineId);
		setPriorityDrop(null);
		try {
			e.dataTransfer.effectAllowed = "move";
			e.dataTransfer.setData("text/plain", engineId);
		} catch (_) {}
	};
	const dragEngineOver = (engineId) => (e) => {
		const dragId = priorityDragRef.current;
		if (!dragId || dragId === engineId || !samePriorityGroup(dragId, engineId)) {
			if (priorityDrop !== PRIORITY_DROP_BLOCKED) setPriorityDrop(PRIORITY_DROP_BLOCKED);
			return;
		}
		e.preventDefault();
		try {
			e.dataTransfer.dropEffect = "move";
		} catch (_) {}
		const rect = e.currentTarget.getBoundingClientRect();
		const before = e.clientY < rect.top + rect.height / 2;
		if (!priorityDrop || priorityDrop === PRIORITY_DROP_BLOCKED || priorityDrop.id !== engineId || priorityDrop.before !== before) setPriorityDrop({
			id: engineId,
			before
		});
	};
	const dragEngineLeave = (e) => {
		if (priorityDrop === PRIORITY_DROP_BLOCKED) return;
		if (priorityDrop) setPriorityDrop(null);
	};
	const dragEngineDrop = (engineId) => (e) => {
		const dragId = priorityDragRef.current || e.dataTransfer && e.dataTransfer.getData("text/plain") || "";
		if (!dragId || dragId === engineId || !samePriorityGroup(dragId, engineId)) return;
		e.preventDefault();
		const rect = e.currentTarget.getBoundingClientRect();
		const before = e.clientY < rect.top + rect.height / 2;
		endPriorityDrag();
		applyPriorityOrder(reorderPriorityOrder(normalizeFallbackOrder(fallbackOrder), dragId, engineId, disabledEngines, before));
	};
	const priorityKeyDown = (engineId) => (e) => {
		if (!e.altKey) return;
		const delta = e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0;
		if (!delta) return;
		e.preventDefault();
		applyPriorityOrder(moveInPriorityOrder(normalizeFallbackOrder(fallbackOrder), engineId, delta, disabledEngines));
	};
	const badgeClass = currentEngine.badge === "AUTO" ? "dshfs-badge dshfs-badgeAuto" : currentEngine.badge === "MULTI" ? "dshfs-badge dshfs-badgeMulti" : currentEngine.badge === "FREE" ? "dshfs-badge dshfs-badgeFree" : "dshfs-badge dshfs-badgeKey";
	const priceBadge = !currentEngine.price ? null : react_jsx_runtime.jsx("span", {
		className: "dshfs-badge dshfs-badgePrice",
		title: (lang === "zh" ? currentEngine.noteZh : currentEngine.noteEn) || currentEngine.price,
		children: currentEngine.price
	});
	const priceTag = (id) => {
		const e = ENGINES.find((x) => x.id === id);
		return !e || !e.price ? null : react_jsx_runtime.jsx("span", {
			className: "dshfs-badge dshfs-badgePrice",
			title: (lang === "zh" ? e.noteZh : e.noteEn) || e.price,
			children: e.price
		});
	};
	const toggleLang = () => {
		setLang((prev) => prev === "en" ? "zh" : "en");
		setDirty(true);
		setFailed(false);
		setSaveError("");
	};
	const priorityView = partitionFallbackOrder(normalizeFallbackOrder(fallbackOrder), disabledEngines);
	const defaultPriorityView = partitionFallbackOrder(DEFAULT_FALLBACK_ORDER, disabledEngines);
	return react_jsx_runtime.jsx("li", {
		className: (open ? "dshfs-card dshfs-cardOpen" : "dshfs-card") + (pageMode ? " dshfs-pageMode" : ""),
		children: [react_jsx_runtime.jsx("button", {
			type: "button",
			className: "dshfs-header",
			"aria-expanded": pageMode ? void 0 : open,
			onClick: pageMode ? void 0 : () => setOpen(!open),
			children: [
				react_jsx_runtime.jsx("span", {
					className: "dshfs-headText",
					children: [react_jsx_runtime.jsx("span", {
						className: "dshfs-name",
						children: title
					}), react_jsx_runtime.jsx("span", {
						className: "dshfs-description",
						children: description
					})]
				}),
				react_jsx_runtime.jsx("span", {
					className: badgeClass,
					children: currentEngine.badge
				}),
				priceBadge,
				react_jsx_runtime.jsx("button", {
					type: "button",
					className: "dshfs-syncPill dshfs-sync-" + syncPhase,
					title: syncNotice || t.syncHint,
					onClick: (e) => {
						e.stopPropagation();
						if (syncPhase === "conflict") {
							autoBaseRef.current = null;
							load();
						} else if (syncPhase === "error") ensureAutoSave().retry();
					},
					children: t[SYNC_PHASE_KEYS[syncPhase]] ?? t.syncIdle
				}),
				dirty ? react_jsx_runtime.jsx("span", {
					className: "dshfs-pending",
					children: t.unsaved
				}) : null,
				react_jsx_runtime.jsx("button", {
					type: "button",
					className: "dshfs-btn dshfs-langToggle",
					onClick: (e) => {
						e.stopPropagation();
						toggleLang();
					},
					children: t.toggleLang
				}),
				react_jsx_runtime.jsx("span", {
					className: open ? "dshfs-chevron dshfs-chevronOpen" : "dshfs-chevron",
					children: "▾"
				})
			]
		}), open ? react_jsx_runtime.jsx("div", {
			className: "dshfs-body",
			children: [
				react_jsx_runtime.jsx(GuideRestartButton, {
					key: "guide-restart",
					ns: GUIDE_NS,
					locale: lang,
					style: { marginBottom: 8 },
					onOpen: () => setGuideOpen(true)
				}),
				guideOpen ? react_jsx_runtime.jsx(GuidePanel, {
					ns: GUIDE_NS,
					locale: lang,
					steps: guideSteps(UNION_SEARCH_GUIDE_STEPS, guideLocale(lang)),
					onClose: () => setGuideOpen(false)
				}) : null,
				react_jsx_runtime.jsx("div", {
					key: "star-slot",
					style: { display: "none" },
					ref: (n) => {
						if (!n) return;
						const doc = n.ownerDocument ?? document;
						const body = n.closest(".dshfs-body");
						if (!body || body.querySelector(".dsh-star-foot, .dsh-star-foot-collapsed, .dsh-star-row")) return;
						const foot = doc.createElement("div");
						foot.className = "dshfs-starFoot";
						foot.appendChild(mountStarRow(doc));
						body.appendChild(foot);
					}
				}),
				react_jsx_runtime.jsx(Section, {
					id: "engines",
					title: t.sec_engines,
					defaultOpen: true,
					children: [
						(() => {
							const dep = browserDep || { state: "pending" };
							const stateKey = {
								ready: "depReady",
								"installed-disabled": "depInstalledDisabled",
								"installed-not-loaded": "depInstalledNotLoaded",
								"not-installed": "depNotInstalled",
								unknown: "depUnknown",
								pending: "depUnknown"
							}[dep.state] || "depUnknown";
							const actionKey = {
								ready: "depActionReady",
								"installed-disabled": "depActionInstalledDisabled",
								"installed-not-loaded": "depActionInstalledNotLoaded",
								"not-installed": "depActionNotInstalled",
								unknown: "depActionNotInstalled",
								pending: ""
							}[dep.state] || "";
							const locked = dep.state !== "ready";
							return react_jsx_runtime.jsx("div", {
								className: "dshfs-field dshfs-depBlock",
								children: [
									react_jsx_runtime.jsx("div", {
										className: "dshfs-label",
										children: [t.browserTierLabel, react_jsx_runtime.jsx("span", {
											className: "dshfs-depBadge dshfs-depBadge-" + dep.state,
											children: t[stateKey] + (dep.version ? " · dsh-browser-cdp " + dep.version : "")
										})]
									}),
									react_jsx_runtime.jsx("div", {
										className: "dshfs-depRow",
										children: [react_jsx_runtime.jsx("label", {
											className: "dshfs-platform",
											children: [react_jsx_runtime.jsx("input", {
												type: "checkbox",
												checked: browserTierEnabled === true,
												disabled: !ready || saving || locked,
												title: locked ? t.depLockedHint : "",
												onChange: (e) => {
													setBrowserTierEnabled(e.target.checked);
													setDirty(true);
													setFailed(false);
													setSaveError("");
												}
											}), react_jsx_runtime.jsx("span", {
												className: "dshfs-hint",
												children: t.browserTierDesc
											})]
										}), react_jsx_runtime.jsx("button", {
											type: "button",
											className: "dshfs-btn",
											disabled: !ready || depBusy,
											onClick: () => void refreshDep(true),
											children: t.depRecheck
										})]
									}),
									dep.reason ? react_jsx_runtime.jsx("p", {
										className: "dshfs-hint",
										children: dep.reason
									}) : null,
									dep.serviceSource ? react_jsx_runtime.jsx("p", {
										className: "dshfs-hint",
										children: t.depEvidence(dep.serviceSource, dep.reportAt ? new Date(dep.reportAt).toLocaleTimeString() : "-", dep.injectFired === true)
									}) : null,
									actionKey ? react_jsx_runtime.jsx("p", {
										className: locked ? "dshfs-depAction" : "dshfs-hint",
										children: t[actionKey]
									}) : null,
									locked ? react_jsx_runtime.jsx("p", {
										className: "dshfs-depAction",
										children: t.depLockedHint
									}) : null
								]
							});
						})(),
						react_jsx_runtime.jsx("div", {
							className: "dshfs-field",
							children: [
								react_jsx_runtime.jsx("div", {
									className: "dshfs-label",
									children: [
										t.searchEngine,
										react_jsx_runtime.jsx("span", {
											className: badgeClass,
											children: currentEngine.badge
										}),
										priceBadge
									]
								}),
								react_jsx_runtime.jsx("select", {
									className: "dshfs-select",
									value: provider,
									disabled: !ready || saving,
									onChange: (e) => select(e.target.value),
									children: ENGINES.map((engine) => react_jsx_runtime.jsx("option", {
										value: engine.id,
										disabled: engine.id !== "auto" && engine.id !== "multi" && disabledEngines.includes(engine.id),
										children: `${engine.label} (${engine.badge})${engine.price ? " · " + engine.price : ""}${engine.id !== "auto" && engine.id !== "multi" && disabledEngines.includes(engine.id) ? " · DISABLED" : ""}`
									}, engine.id))
								}),
								currentEngine.link ? react_jsx_runtime.jsx("a", {
									className: "dshfs-link",
									href: currentEngine.link,
									target: "_blank",
									rel: "noopener noreferrer",
									children: currentEngine.badge === "FREE" ? t.visit : t.getKey
								}) : null,
								react_jsx_runtime.jsx("p", {
									className: "dshfs-hint",
									children: t.engineHint
								})
							]
						}),
						react_jsx_runtime.jsx(TagFilterBar, {
							lang,
							filter: tagFilter,
							counts: engineTagCounts,
							onFilterChange: (next) => {
								setTagFilter(next);
								setBatchMsg("");
							}
						}),
						react_jsx_runtime.jsx("div", {
							className: "dshfs-field",
							children: [
								react_jsx_runtime.jsx("div", {
									className: "dshfs-label",
									children: t.engineEnable
								}),
								react_jsx_runtime.jsx("div", {
									className: "dshfs-platforms",
									children: visibleEngines.map((engine) => {
										const enabled = !disabledEngines.includes(engine.id);
										const lastEnabled = enabled && enabledEngineCount <= 1;
										const engTags = tagsForEngine(engine.id);
										const depLocked = engTags.browser === "browser-free" && (browserTierEnabled === false || browserDep && browserDep.state !== "ready");
										return react_jsx_runtime.jsx("label", {
											className: "dshfs-platform",
											children: [
												react_jsx_runtime.jsx("input", {
													type: "checkbox",
													checked: depLocked ? false : enabled,
													disabled: !ready || saving || lastEnabled || depLocked,
													onChange: (e) => {
														const nextEnabled = e.target.checked;
														setDisabledEngines((prev) => {
															return nextEnabled ? prev.filter((id) => id !== engine.id) : [.../* @__PURE__ */ new Set([...prev, engine.id])];
														});
														if (!nextEnabled && provider === engine.id) setProvider("auto");
														setDirty(true);
														setFailed(false);
														setSaveError("");
													}
												}),
												`${engine.label} (${engine.badge})${engine.price ? " · " + engine.price : ""}`,
												engTags.browser === "browser-free" ? react_jsx_runtime.jsx("span", {
													className: "dshfs-tagBadge dshfs-tagBadgeBrowser",
													title: t.badgeBrowserFree,
													children: "browser-free"
												}) : null,
												engTags.billing === "paid" ? react_jsx_runtime.jsx("span", {
													className: "dshfs-tagBadge dshfs-tagWarn",
													title: t.badgePaid,
													children: "paid"
												}) : null,
												engTags.captcha === "high" ? react_jsx_runtime.jsx("span", {
													className: "dshfs-tagBadge dshfs-tagWarn",
													title: t.badgeCaptchaHigh,
													children: "⚠"
												}) : null,
												depLocked ? react_jsx_runtime.jsx("span", {
													className: "dshfs-depRowLockHint",
													title: t.depGridLockedRow,
													children: t.depGridLockedRow
												}) : null
											]
										}, engine.id);
									})
								}),
								react_jsx_runtime.jsx("div", {
									className: "dshfs-batchRow",
									children: [
										react_jsx_runtime.jsx("button", {
											type: "button",
											className: "dshfs-btn",
											disabled: !ready || saving || !visibleEngines.length,
											onClick: () => toggleBatchEngines(true),
											children: t.batchEnable
										}),
										react_jsx_runtime.jsx("button", {
											type: "button",
											className: "dshfs-btn",
											disabled: !ready || saving || !visibleEngines.length,
											onClick: () => toggleBatchEngines(false),
											children: t.batchDisable
										}),
										react_jsx_runtime.jsx("span", {
											className: "dshfs-hint",
											children: hiddenByFilterCount > 0 ? t.filterHidden(hiddenByFilterCount) : t.batchHint
										}),
										batchMsg ? react_jsx_runtime.jsx("span", {
											className: "dshfs-tagWarnText",
											children: batchMsg
										}) : null
									]
								}),
								visibleEngines.length === 0 ? react_jsx_runtime.jsx("p", {
									className: "dshfs-hint",
									children: t.filterEmpty
								}) : null,
								react_jsx_runtime.jsx("p", {
									className: "dshfs-hint",
									children: t.engineEnableHint
								})
							]
						}),
						react_jsx_runtime.jsx("div", {
							className: "dshfs-field",
							children: [
								react_jsx_runtime.jsx("div", {
									className: "dshfs-label",
									children: t.fallbackPriority
								}),
								react_jsx_runtime.jsx("div", {
									className: "dshfs-priorityList",
									children: priorityView.map((engineId, index) => {
										const engine = ENGINES.find((item) => item.id === engineId);
										if (!engine) return null;
										const isDisabled = disabledEngines.includes(engineId);
										const dropHere = priorityDrop && priorityDrop !== PRIORITY_DROP_BLOCKED && priorityDrop.id === engineId ? priorityDrop : null;
										let rowClass = "dshfs-priorityRow" + (isDisabled ? " dshfs-priorityRowDisabled" : "");
										if (priorityDrag === engineId) rowClass += " dshfs-priDrag";
										if (dropHere) rowClass += dropHere.before ? " dshfs-priDropBefore" : " dshfs-priDropAfter";
										return react_jsx_runtime.jsx("div", {
											className: rowClass,
											draggable: ready && !saving,
											tabIndex: 0,
											title: t.priorityDragHint,
											onDragStart: dragEngineStart(engineId),
											onDragOver: dragEngineOver(engineId),
											onDragLeave: dragEngineLeave,
											onDrop: dragEngineDrop(engineId),
											onDragEnd: endPriorityDrag,
											onKeyDown: priorityKeyDown(engineId),
											children: [
												react_jsx_runtime.jsx("span", {
													className: "dshfs-priorityIndex",
													children: String(index + 1)
												}),
												react_jsx_runtime.jsx("span", {
													className: "dshfs-priorityName",
													children: `${engine.label} (${engine.badge})${engine.price ? " · " + engine.price : ""}${isDisabled ? " · " + t.priorityDisabled : ""}`
												}),
												react_jsx_runtime.jsx("span", {
													className: "dshfs-priorityActions",
													children: [react_jsx_runtime.jsx("button", {
														type: "button",
														className: "dshfs-btn dshfs-priorityBtn",
														disabled: !ready || saving || index === 0,
														onClick: () => moveFallbackEngine(engineId, -1),
														"aria-label": `${engine.label} ↑`,
														title: "↑",
														children: "↑"
													}, "up"), react_jsx_runtime.jsx("button", {
														type: "button",
														className: "dshfs-btn dshfs-priorityBtn",
														disabled: !ready || saving || index === priorityView.length - 1,
														onClick: () => moveFallbackEngine(engineId, 1),
														"aria-label": `${engine.label} ↓`,
														title: "↓",
														children: "↓"
													}, "down")]
												})
											]
										}, engineId);
									})
								}),
								react_jsx_runtime.jsx("p", {
									className: "dshfs-hint",
									children: priorityDrop === PRIORITY_DROP_BLOCKED ? t.priorityDragBlocked : t.priorityDragHint
								}),
								react_jsx_runtime.jsx("div", { children: react_jsx_runtime.jsx("button", {
									type: "button",
									className: "dshfs-btn",
									disabled: !ready || saving || priorityView.join(",") === defaultPriorityView.join(","),
									onClick: () => {
										setFallbackOrder(defaultPriorityView.slice());
										setDirty(true);
										setFailed(false);
										setSaveError("");
									},
									children: t.fallbackPriorityReset
								}) }),
								react_jsx_runtime.jsx("p", {
									className: "dshfs-hint",
									children: t.fallbackPriorityHint
								})
							]
						}),
						react_jsx_runtime.jsx("div", {
							className: "dshfs-field",
							children: [
								react_jsx_runtime.jsx("div", {
									className: "dshfs-label",
									children: t.fallbackOnLabel
								}),
								react_jsx_runtime.jsx("div", {
									className: "dshfs-platforms",
									children: FAILURE_CLASS_META.map((cls) => {
										const checked = fallbackOn.includes(cls.id);
										return react_jsx_runtime.jsx("label", {
											className: "dshfs-platform",
											children: [react_jsx_runtime.jsx("input", {
												type: "checkbox",
												checked,
												disabled: !ready || saving,
												onChange: (e) => {
													const on = e.target.checked;
													setFallbackOn((prev) => on ? [.../* @__PURE__ */ new Set([...prev, cls.id])] : prev.filter((id) => id !== cls.id));
													setDirty(true);
													setFailed(false);
													setSaveError("");
												}
											}), t[cls.labelKey]]
										}, cls.id);
									})
								}),
								react_jsx_runtime.jsx("p", {
									className: "dshfs-hint",
									children: t.fallbackOnHint
								})
							]
						})
					]
				}),
				react_jsx_runtime.jsx(Section, {
					id: "proxy",
					title: t.sec_proxy,
					defaultOpen: true,
					children: proxySectionChildren({
						t,
						ready,
						saving,
						engineLabel: (id) => {
							const hit = ENGINES.find((engine) => engine.id === id);
							return hit ? hit.label : id;
						},
						httpsProxy,
						browserProxy,
						engineEgress,
						browserEgress,
						onChangeHttpsProxy: (value) => {
							setHttpsProxy(value);
							setDirty(true);
							setFailed(false);
							setSaveError("");
						},
						onChangeBrowserProxy: (value) => {
							setBrowserProxy(value);
							setDirty(true);
							setFailed(false);
							setSaveError("");
						},
						onChangeEngineEgress: (id, mode) => {
							setEngineEgress({
								...engineEgress,
								[id]: mode
							});
							setDirty(true);
							setFailed(false);
							setSaveError("");
						},
						onChangeBrowserEgress: (id, mode) => {
							setBrowserEgress({
								...browserEgress,
								[id]: mode
							});
							setDirty(true);
							setFailed(false);
							setSaveError("");
						},
						browserWindowMode,
						onChangeBrowserWindowMode: (id, mode) => {
							const next = { ...browserWindowMode };
							if (mode === "") delete next[id];
							else next[id] = mode;
							setBrowserWindowMode(next);
							setDirty(true);
							setFailed(false);
							setSaveError("");
						},
						probe,
						probeBusy,
						onProbe: () => {
							runProbe();
						},
						pool,
						poolBusySlot: poolBusy,
						poolMessage: poolMsg,
						follow,
						onFollowRefresh: () => {
							refreshFollow();
						},
						onPoolRefresh: () => {
							refreshPool();
						},
						onPoolHeaded: (slotKey) => {
							escalateSlot(slotKey);
						}
					})
				}),
				react_jsx_runtime.jsx(Section, {
					id: "slotOrder",
					title: t.sec_slotOrder,
					defaultOpen: false,
					children: slotOrderSectionChildren({
						t,
						disabled: !ready || saving,
						slotLabels: {
							web: t.tagValue.tag_slot_web,
							news: t.tagValue.tag_slot_news,
							baike: t.tagValue.tag_slot_baike,
							wiki: t.tagValue.tag_slot_wiki,
							image: t.tagValue.tag_slot_image,
							video: t.tagValue.tag_slot_video,
							shorts: t.tagValue.tag_slot_shorts,
							dev: t.tagValue.tag_slot_dev
						},
						engineLabel: (id) => {
							const hit = ENGINES.find((engine) => engine.id === id);
							return hit ? hit.label : id;
						},
						preferredSources,
						onMove: (slot, net, engine, delta) => {
							setPreferredSources((prev) => moveCellEngine(prev, slot, net, engine, delta));
							setDirty(true);
							setFailed(false);
							setSaveError("");
						},
						onReset: (slot, net) => {
							setPreferredSources((prev) => resetCellOrder(prev, slot, net));
							setDirty(true);
							setFailed(false);
							setSaveError("");
						}
					})
				}),
				react_jsx_runtime.jsx(Section, {
					id: "behavior",
					title: t.sec_behavior,
					defaultOpen: false,
					children: [
						react_jsx_runtime.jsx("div", {
							className: "dshfs-field",
							children: [
								react_jsx_runtime.jsx("div", {
									className: "dshfs-label",
									children: t.safeSearchLabel
								}),
								react_jsx_runtime.jsx("select", {
									className: "dshfs-select",
									value: safeSearch,
									disabled: !ready || saving,
									onChange: (e) => setSafeSearch(e.target.value),
									children: [
										react_jsx_runtime.jsx("option", {
											value: "off",
											children: t.safeSearchOff
										}, "off"),
										react_jsx_runtime.jsx("option", {
											value: "moderate",
											children: t.safeSearchModerate
										}, "moderate"),
										react_jsx_runtime.jsx("option", {
											value: "strict",
											children: t.safeSearchStrict
										}, "strict")
									]
								}),
								react_jsx_runtime.jsx("p", {
									className: "dshfs-hint",
									children: t.safeSearchHint
								})
							]
						}),
						react_jsx_runtime.jsx("div", {
							className: "dshfs-field",
							children: [
								react_jsx_runtime.jsx("div", {
									className: "dshfs-label",
									children: t.bingMarketLabel
								}),
								react_jsx_runtime.jsx("select", {
									className: "dshfs-select",
									value: bingMarket,
									disabled: !ready || saving,
									onChange: (e) => setBingMarket(e.target.value),
									children: [
										react_jsx_runtime.jsx("option", {
											value: "zh-CN",
											children: t.marketZhCN
										}, "zh-CN"),
										react_jsx_runtime.jsx("option", {
											value: "zh-TW",
											children: t.marketZhTW
										}, "zh-TW"),
										react_jsx_runtime.jsx("option", {
											value: "en-US",
											children: t.marketEnUS
										}, "en-US"),
										react_jsx_runtime.jsx("option", {
											value: "en-GB",
											children: t.marketEnGB
										}, "en-GB"),
										react_jsx_runtime.jsx("option", {
											value: "ru-RU",
											children: t.marketRuRU
										}, "ru-RU"),
										react_jsx_runtime.jsx("option", {
											value: "ja-JP",
											children: t.marketJaJP
										}, "ja-JP"),
										react_jsx_runtime.jsx("option", {
											value: "de-DE",
											children: t.marketDeDE
										}, "de-DE"),
										react_jsx_runtime.jsx("option", {
											value: "fr-FR",
											children: t.marketFrFR
										}, "fr-FR"),
										react_jsx_runtime.jsx("option", {
											value: "es-ES",
											children: t.marketEsES
										}, "es-ES"),
										react_jsx_runtime.jsx("option", {
											value: "ko-KR",
											children: t.marketKoKR
										}, "ko-KR")
									]
								}),
								react_jsx_runtime.jsx("p", {
									className: "dshfs-hint",
									children: t.bingMarketHint
								})
							]
						}),
						react_jsx_runtime.jsx("div", {
							className: "dshfs-field",
							children: [
								react_jsx_runtime.jsx("div", {
									className: "dshfs-label",
									children: t.searxngInstancesLabel
								}),
								react_jsx_runtime.jsx("select", {
									className: "dshfs-select",
									value: searxngMode,
									disabled: !ready || saving,
									onChange: (e) => {
										setSearxngMode(e.target.value);
										setSearxngProbeResults(null);
										setDirty(true);
										setFailed(false);
										setSaveError("");
									},
									children: [
										react_jsx_runtime.jsx("option", {
											value: "public",
											children: t.searxngModePublic
										}, "public"),
										react_jsx_runtime.jsx("option", {
											value: "local",
											children: t.searxngModeLocal
										}, "local"),
										react_jsx_runtime.jsx("option", {
											value: "custom",
											children: t.searxngModeCustom
										}, "custom")
									]
								}),
								react_jsx_runtime.jsx("p", {
									className: "dshfs-hint",
									children: t.searxngModeHint
								}),
								react_jsx_runtime.jsx("div", {
									className: "dshfs-label",
									children: t.searxngLanguageLabel
								}),
								react_jsx_runtime.jsx("select", {
									className: "dshfs-select",
									value: searxngLang,
									disabled: !ready || saving,
									onChange: (e) => {
										setSearxngLang(e.target.value);
										setDirty(true);
										setFailed(false);
										setSaveError("");
									},
									children: [
										"auto",
										"zh-CN",
										"zh-TW",
										"en",
										"ja",
										"ko",
										"ru",
										"de",
										"fr",
										"es",
										"all"
									].map((v) => react_jsx_runtime.jsx("option", {
										value: v,
										children: v === "auto" ? t.searxngLanguageAuto : v
									}, v))
								}),
								react_jsx_runtime.jsx("p", {
									className: "dshfs-hint",
									children: t.searxngLanguageHint
								}),
								searxngMode === "local" ? react_jsx_runtime.jsx("input", {
									className: "dshfs-input",
									type: "text",
									placeholder: t.searxngLocalUrlPh,
									value: searxngLocalUrl,
									disabled: !ready || saving,
									onChange: (e) => {
										setSearxngLocalUrl(e.target.value);
										setDirty(true);
										setFailed(false);
										setSaveError("");
									}
								}) : null,
								searxngMode === "custom" ? react_jsx_runtime.jsx("textarea", {
									className: "dshfs-input",
									rows: 4,
									placeholder: t.searxngCustomPh,
									value: searxngInstancesText,
									disabled: !ready || saving,
									style: {
										height: "auto",
										minHeight: "88px",
										paddingTop: "8px",
										paddingBottom: "8px",
										fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
										fontSize: "13px",
										resize: "vertical"
									},
									onChange: (e) => {
										setSearxngInstancesText(e.target.value);
										setDirty(true);
										setFailed(false);
										setSaveError("");
									}
								}) : null,
								searxngMode === "custom" && !searxngInstancesText.trim() && provider === "searxng" ? react_jsx_runtime.jsx("p", {
									className: "dshfs-hint",
									style: {
										color: "#b26a00",
										whiteSpace: "normal"
									},
									children: t.searxngCustomEmptyWarn
								}, "searxng-custom-empty-warn") : null,
								searxngMode === "local" ? react_jsx_runtime.jsx("p", {
									className: "dshfs-hint",
									children: t.searxngLocalHint
								}) : null,
								react_jsx_runtime.jsx("div", {
									className: "dshfs-footer",
									children: [react_jsx_runtime.jsx("button", {
										className: "dshfs-btn",
										type: "button",
										disabled: !ready || saving || searxngProbing,
										onClick: () => {
											runSearxngProbe();
										},
										children: searxngProbing ? t.searxngProbing : t.searxngProbe
									}, "searxng-probe-btn"), react_jsx_runtime.jsx("button", {
										className: "dshfs-btn",
										type: "button",
										disabled: !ready || saving || !dirty,
										onClick: () => {
											save();
										},
										children: saving ? t.saving : t.save
									}, "searxng-save-btn")]
								}),
								searxngProbeResults && searxngProbeResults.length > 0 ? react_jsx_runtime.jsx("div", { children: searxngProbeResults.map((r, i) => react_jsx_runtime.jsx("div", {
									style: {
										display: "flex",
										alignItems: "center",
										gap: 8
									},
									children: [react_jsx_runtime.jsx("p", {
										className: "dshfs-hint",
										style: {
											color: r.ok ? "#1a7f37" : "#c62828",
											whiteSpace: "normal",
											margin: 0,
											flex: "1 1 auto",
											minWidth: 0
										},
										children: searxngProbeLine(r)
									}, "searxng-probe-" + i), r.ok && r.url ? react_jsx_runtime.jsx("button", {
										className: "dshfs-btn",
										type: "button",
										style: {
											height: 26,
											padding: "0 10px",
											fontSize: 12,
											flexShrink: 0
										},
										disabled: !ready || saving,
										onClick: () => {
											useAsPrimary(r.url);
										},
										children: t.searxngUsePrimary
									}, "searxng-probe-use-" + i) : null]
								}, "searxng-probe-row-" + i)) }, "searxng-probe-results") : null,
								searxngPrimaryHint ? react_jsx_runtime.jsx("p", {
									className: "dshfs-hint",
									style: {
										color: "#b26a00",
										whiteSpace: "normal"
									},
									children: searxngPrimaryHint
								}, "searxng-primary-hint") : null
							]
						}, "searxng-field"),
						react_jsx_runtime.jsx("div", {
							className: "dshfs-field",
							children: [
								react_jsx_runtime.jsx("div", {
									className: "dshfs-label",
									children: t.cacheTtl
								}),
								react_jsx_runtime.jsx("input", {
									className: "dshfs-input dshfs-ttl",
									type: "number",
									min: 0,
									max: 5,
									step: 1,
									value: cacheTtl,
									disabled: !ready || saving,
									onChange: (e) => {
										setCacheTtl(Number(e.target.value));
										setDirty(true);
										setFailed(false);
										setSaveError("");
									}
								}),
								react_jsx_runtime.jsx("p", {
									className: "dshfs-hint",
									children: t.cacheTtlHint
								})
							]
						})
					]
				}),
				react_jsx_runtime.jsx(Section, {
					id: "keys",
					title: t.sec_keys,
					defaultOpen: true,
					children: [react_jsx_runtime.jsx("div", {
						className: "dshfs-field",
						children: [
							react_jsx_runtime.jsx("div", {
								className: "dshfs-label",
								children: t.apiKeys
							}),
							priceTag("anysearch"),
							react_jsx_runtime.jsx("input", {
								className: "dshfs-input",
								type: "password",
								placeholder: t.anysearchPh(keysConfigured.anysearch),
								value: anysearchKey,
								disabled: !ready || saving,
								onChange: (e) => {
									setAnysearchKey(e.target.value);
									setDirty(true);
									setFailed(false);
									setSaveError("");
								}
							}),
							priceTag("exa"),
							react_jsx_runtime.jsx("input", {
								className: "dshfs-input",
								type: "password",
								placeholder: t.exaPh(keysConfigured.exa),
								value: exaKey,
								disabled: !ready || saving,
								onChange: (e) => {
									setExaKey(e.target.value);
									setDirty(true);
									setFailed(false);
									setSaveError("");
								}
							}),
							priceTag("tavily"),
							react_jsx_runtime.jsx("input", {
								className: "dshfs-input",
								type: "password",
								placeholder: t.tavilyPh(keysConfigured.tavily),
								value: tavilyKey,
								disabled: !ready || saving,
								onChange: (e) => {
									setTavilyKey(e.target.value);
									setDirty(true);
									setFailed(false);
									setSaveError("");
								}
							}),
							priceTag("keenable"),
							react_jsx_runtime.jsx("input", {
								className: "dshfs-input",
								type: "password",
								placeholder: t.keenablePh(keysConfigured.keenable),
								value: keenableKey,
								disabled: !ready || saving,
								onChange: (e) => {
									setKeenableKey(e.target.value);
									setDirty(true);
									setFailed(false);
									setSaveError("");
								}
							}),
							priceTag("firecrawl"),
							react_jsx_runtime.jsx("input", {
								className: "dshfs-input",
								type: "password",
								placeholder: t.firecrawlPh(keysConfigured.firecrawl),
								value: firecrawlKey,
								disabled: !ready || saving,
								onChange: (e) => {
									setFirecrawlKey(e.target.value);
									setDirty(true);
									setFailed(false);
									setSaveError("");
								}
							}),
							priceTag("parallel"),
							react_jsx_runtime.jsx("input", {
								className: "dshfs-input",
								type: "password",
								placeholder: t.parallelPh(keysConfigured.parallel),
								value: parallelKey,
								disabled: !ready || saving,
								onChange: (e) => {
									setParallelKey(e.target.value);
									setDirty(true);
									setFailed(false);
									setSaveError("");
								}
							}),
							priceTag("perplexity"),
							react_jsx_runtime.jsx("input", {
								className: "dshfs-input",
								type: "password",
								placeholder: t.perplexityPh(keysConfigured.perplexity),
								value: perplexityKey,
								disabled: !ready || saving,
								onChange: (e) => {
									setPerplexityKey(e.target.value);
									setDirty(true);
									setFailed(false);
									setSaveError("");
								}
							}),
							priceTag("serpbase"),
							react_jsx_runtime.jsx("input", {
								className: "dshfs-input",
								type: "password",
								placeholder: t.serpbasePh(keysConfigured.serpbase),
								value: serpbaseKey,
								disabled: !ready || saving,
								onChange: (e) => {
									setSerpbaseKey(e.target.value);
									setDirty(true);
									setFailed(false);
									setSaveError("");
								}
							}),
							priceTag("serply"),
							react_jsx_runtime.jsx("input", {
								className: "dshfs-input",
								type: "password",
								placeholder: t.serplyPh(keysConfigured.serply),
								value: serplyKey,
								disabled: !ready || saving,
								onChange: (e) => {
									setSerplyKey(e.target.value);
									setDirty(true);
									setFailed(false);
									setSaveError("");
								}
							}),
							priceTag("you"),
							react_jsx_runtime.jsx("input", {
								className: "dshfs-input",
								type: "password",
								placeholder: t.youcomPh(keysConfigured.youcom),
								value: youcomKey,
								disabled: !ready || saving,
								onChange: (e) => {
									setYoucomKey(e.target.value);
									setDirty(true);
									setFailed(false);
									setSaveError("");
								}
							}),
							priceTag("deepseek-official"),
							react_jsx_runtime.jsx("input", {
								className: "dshfs-input",
								type: "password",
								placeholder: t.deepseekPh(keysConfigured.deepseek),
								value: deepseekKey,
								disabled: !ready || saving,
								onChange: (e) => {
									setDeepseekKey(e.target.value);
									setDirty(true);
									setFailed(false);
									setSaveError("");
								}
							}),
							react_jsx_runtime.jsx("p", {
								className: "dshfs-hint",
								children: t.deepseekToolsBaseUrl
							}),
							react_jsx_runtime.jsx("input", {
								className: "dshfs-input",
								type: "text",
								placeholder: "https://api.deepseek.com/v1/tools/search",
								value: deepseekToolsBaseUrl,
								disabled: !ready || saving,
								onChange: (e) => {
									setDeepseekToolsBaseUrl(e.target.value);
									setDirty(true);
									setFailed(false);
									setSaveError("");
								}
							}),
							react_jsx_runtime.jsx("p", {
								className: "dshfs-hint",
								children: t.deepseekToolsBaseUrlHint
							}),
							priceTag("baidu"),
							react_jsx_runtime.jsx("input", {
								className: "dshfs-input",
								type: "password",
								placeholder: t.baiduPh(keysConfigured.baidu),
								value: baiduKey,
								disabled: !ready || saving,
								onChange: (e) => {
									setBaiduKey(e.target.value);
									setDirty(true);
									setFailed(false);
									setSaveError("");
								}
							}),
							priceTag("kimi"),
							react_jsx_runtime.jsx("input", {
								className: "dshfs-input",
								type: "password",
								placeholder: t.kimiPh(keysConfigured.kimi),
								value: kimiKey,
								disabled: !ready || saving,
								onChange: (e) => {
									setKimiKey(e.target.value);
									setDirty(true);
									setFailed(false);
									setSaveError("");
								}
							}),
							priceTag("aliyun"),
							react_jsx_runtime.jsx("input", {
								className: "dshfs-input",
								type: "password",
								placeholder: t.aliyunPh(keysConfigured.aliyun),
								value: aliyunKey,
								disabled: !ready || saving,
								onChange: (e) => {
									setAliyunKey(e.target.value);
									setDirty(true);
									setFailed(false);
									setSaveError("");
								}
							}),
							priceTag("doubao"),
							react_jsx_runtime.jsx("input", {
								className: "dshfs-input",
								type: "password",
								placeholder: t.doubaoPh(keysConfigured.doubao),
								value: doubaoKey,
								disabled: !ready || saving,
								onChange: (e) => {
									setDoubaoKey(e.target.value);
									setDirty(true);
									setFailed(false);
									setSaveError("");
								}
							}),
							priceTag("openai"),
							react_jsx_runtime.jsx("input", {
								className: "dshfs-input",
								type: "password",
								placeholder: t.openaiPh(keysConfigured.openai),
								value: openaiKey,
								disabled: !ready || saving,
								onChange: (e) => {
									setOpenaiKey(e.target.value);
									setDirty(true);
									setFailed(false);
									setSaveError("");
								}
							}),
							priceTag("gemini"),
							react_jsx_runtime.jsx("input", {
								className: "dshfs-input",
								type: "password",
								placeholder: t.geminiPh(keysConfigured.gemini),
								value: geminiKey,
								disabled: !ready || saving,
								onChange: (e) => {
									setGeminiKey(e.target.value);
									setDirty(true);
									setFailed(false);
									setSaveError("");
								}
							}),
							priceTag("claude"),
							react_jsx_runtime.jsx("input", {
								className: "dshfs-input",
								type: "password",
								placeholder: t.claudePh(keysConfigured.claude),
								value: claudeKey,
								disabled: !ready || saving,
								onChange: (e) => {
									setClaudeKey(e.target.value);
									setDirty(true);
									setFailed(false);
									setSaveError("");
								}
							}),
							priceTag("zhihu_global"),
							react_jsx_runtime.jsx("input", {
								className: "dshfs-input",
								type: "password",
								placeholder: t.zhihuPh(keysConfigured.zhihu),
								value: zhihuKey,
								disabled: !ready || saving,
								onChange: (e) => {
									setZhihuKey(e.target.value);
									setDirty(true);
									setFailed(false);
									setSaveError("");
								}
							}),
							priceTag("zhipu"),
							react_jsx_runtime.jsx("input", {
								className: "dshfs-input",
								type: "password",
								placeholder: t.zhipuPh(keysConfigured.zhipu),
								value: zhipuKey,
								disabled: !ready || saving,
								onChange: (e) => {
									setZhipuKey(e.target.value);
									setDirty(true);
									setFailed(false);
									setSaveError("");
								}
							}),
							priceTag("bocha"),
							react_jsx_runtime.jsx("input", {
								className: "dshfs-input",
								type: "password",
								placeholder: t.bochaPh(keysConfigured.bocha),
								value: bochaKey,
								disabled: !ready || saving,
								onChange: (e) => {
									setBochaKey(e.target.value);
									setDirty(true);
									setFailed(false);
									setSaveError("");
								}
							}),
							priceTag("metaso"),
							react_jsx_runtime.jsx("input", {
								className: "dshfs-input",
								type: "password",
								placeholder: t.metasoPh(keysConfigured.metaso),
								value: metasoKey,
								disabled: !ready || saving,
								onChange: (e) => {
									setMetasoKey(e.target.value);
									setDirty(true);
									setFailed(false);
									setSaveError("");
								}
							}),
							priceTag("grok"),
							react_jsx_runtime.jsx("input", {
								className: "dshfs-input",
								type: "password",
								placeholder: t.grokPh(keysConfigured.grok),
								value: grokKey,
								disabled: !ready || saving,
								onChange: (e) => {
									setGrokKey(e.target.value);
									setDirty(true);
									setFailed(false);
									setSaveError("");
								}
							}),
							priceTag("brave_api"),
							react_jsx_runtime.jsx("input", {
								className: "dshfs-input",
								type: "password",
								placeholder: keysConfigured.brave_api ? "已配置 · 留空保持不变" : "填入 BRAVE_API_KEY",
								value: braveApiKey,
								disabled: !ready || saving,
								onChange: (e) => {
									setBraveApiKey(e.target.value);
									setDirty(true);
									setFailed(false);
									setSaveError("");
								}
							}),
							priceTag("serper"),
							react_jsx_runtime.jsx("input", {
								className: "dshfs-input",
								type: "password",
								placeholder: keysConfigured.serper ? "已配置 · 留空保持不变" : "填入 SERPER_API_KEY",
								value: serperApiKey,
								disabled: !ready || saving,
								onChange: (e) => {
									setSerperApiKey(e.target.value);
									setDirty(true);
									setFailed(false);
									setSaveError("");
								}
							}),
							priceTag("outcrawl"),
							react_jsx_runtime.jsx("input", {
								className: "dshfs-input",
								type: "password",
								placeholder: keysConfigured.outcrawl ? "已配置 · 留空保持不变" : "填入 OUTCRAWL_API_KEY",
								value: outcrawlApiKey,
								disabled: !ready || saving,
								onChange: (e) => {
									setOutcrawlApiKey(e.target.value);
									setDirty(true);
									setFailed(false);
									setSaveError("");
								}
							}),
							priceTag("google"),
							react_jsx_runtime.jsx("input", {
								className: "dshfs-input",
								type: "password",
								placeholder: keysConfigured.google ? "已配置 · 留空保持不变" : "填入 GOOGLE_CSE_API_KEY",
								value: googleCseApiKey,
								disabled: !ready || saving,
								onChange: (e) => {
									setGoogleCseApiKey(e.target.value);
									setDirty(true);
									setFailed(false);
									setSaveError("");
								}
							}),
							priceTag("yandex_api"),
							react_jsx_runtime.jsx("input", {
								className: "dshfs-input",
								type: "password",
								placeholder: keysConfigured.yandex_api ? "已配置 · 留空保持不变" : "填入 YANDEX_API_KEY",
								value: yandexApiKey,
								disabled: !ready || saving,
								onChange: (e) => {
									setYandexApiKey(e.target.value);
									setDirty(true);
									setFailed(false);
									setSaveError("");
								}
							}),
							priceTag("yuanbao"),
							react_jsx_runtime.jsx("input", {
								className: "dshfs-input",
								type: "password",
								placeholder: keysConfigured.yuanbao ? "已配置 · 留空保持不变" : "填入 YUANBAO_API_KEY",
								value: yuanbaoApiKey,
								disabled: !ready || saving,
								onChange: (e) => {
									setYuanbaoApiKey(e.target.value);
									setDirty(true);
									setFailed(false);
									setSaveError("");
								}
							}),
							priceTag("specstream"),
							react_jsx_runtime.jsx("input", {
								className: "dshfs-input",
								type: "password",
								placeholder: keysConfigured.specstream ? "已配置 · 留空保持不变" : "填入 SPECSTREAM_API_KEY",
								value: specstreamApiKey,
								disabled: !ready || saving,
								onChange: (e) => {
									setSpecstreamApiKey(e.target.value);
									setDirty(true);
									setFailed(false);
									setSaveError("");
								}
							}),
							priceTag("tapline"),
							react_jsx_runtime.jsx("input", {
								className: "dshfs-input",
								type: "password",
								placeholder: keysConfigured.tapline ? "已配置 · 留空保持不变" : "填入 TAPLINE_API_KEY",
								value: taplineApiKey,
								disabled: !ready || saving,
								onChange: (e) => {
									setTaplineApiKey(e.target.value);
									setDirty(true);
									setFailed(false);
									setSaveError("");
								}
							}),
							priceTag("tinyfish"),
							react_jsx_runtime.jsx("input", {
								className: "dshfs-input",
								type: "password",
								placeholder: keysConfigured.tinyfish ? "已配置 · 留空保持不变" : "填入 TINYFISH_API_KEY",
								value: tinyfishApiKey,
								disabled: !ready || saving,
								onChange: (e) => {
									setTinyfishApiKey(e.target.value);
									setDirty(true);
									setFailed(false);
									setSaveError("");
								}
							}),
							priceTag("jina"),
							react_jsx_runtime.jsx("input", {
								className: "dshfs-input",
								type: "password",
								placeholder: keysConfigured.jina ? "已配置 · 留空保持不变" : "填入 JINA_API_KEY",
								value: jinaApiKey,
								disabled: !ready || saving,
								onChange: (e) => {
									setJinaApiKey(e.target.value);
									setDirty(true);
									setFailed(false);
									setSaveError("");
								}
							}),
							react_jsx_runtime.jsx("p", {
								className: "dshfs-hint",
								children: t.keysHint
							}),
							react_jsx_runtime.jsx("div", {
								className: "dshfs-fieldRow",
								children: [react_jsx_runtime.jsx("label", {
									className: "dshfs-label",
									children: t.keyStorage
								}), react_jsx_runtime.jsx("select", {
									className: "dshfs-select dshfs-keyStorage",
									value: keyStorage,
									disabled: !ready || saving,
									onChange: (e) => {
										setKeyStorage(e.target.value);
										setDirty(true);
										setFailed(false);
										setSaveError("");
									},
									children: [react_jsx_runtime.jsx("option", {
										value: "credentials",
										children: t.keyStorageCred
									}), react_jsx_runtime.jsx("option", {
										value: "settings",
										children: t.keyStorageSettings
									})]
								})]
							}),
							react_jsx_runtime.jsx("p", {
								className: "dshfs-hint",
								children: keyStorage === "credentials" ? t.keyStorageCredHint(credConfigured) : t.keyStorageSettingsHint
							})
						]
					})]
				}),
				react_jsx_runtime.jsx(Section, {
					id: "platform",
					title: t.sec_platform,
					defaultOpen: false,
					children: [react_jsx_runtime.jsx("div", {
						className: "dshfs-field",
						children: [
							react_jsx_runtime.jsx("div", {
								className: "dshfs-label",
								children: t.platformSearch
							}),
							react_jsx_runtime.jsx("div", {
								className: "dshfs-platforms",
								children: [
									["github", "GitHub"],
									["v2ex", "V2EX"],
									["bilibili", "Bilibili"],
									["reddit", "Reddit"],
									["hn", "Hacker News"],
									["stackoverflow", "Stack Overflow"],
									["wikipedia", "Wikipedia"],
									["npm", "npm"],
									["youtube", "YouTube"],
									["vimeo", "Vimeo"]
								].map(([id, label]) => react_jsx_runtime.jsx("label", {
									className: "dshfs-platform",
									children: [react_jsx_runtime.jsx("input", {
										type: "checkbox",
										checked: platforms.includes(id),
										disabled: !ready || saving,
										onChange: (e) => {
											setPlatforms((prev) => e.target.checked ? [...prev, id] : prev.filter((p) => p !== id));
											setDirty(true);
											setFailed(false);
											setSaveError("");
										}
									}), label]
								}, id))
							}),
							react_jsx_runtime.jsx("p", {
								className: "dshfs-hint",
								children: t.platformHint
							})
						]
					})]
				}),
				react_jsx_runtime.jsx(Section, {
					id: "block",
					title: t.sec_block,
					defaultOpen: false,
					children: [react_jsx_runtime.jsx("div", {
						className: "dshfs-field",
						children: [react_jsx_runtime.jsx("label", {
							className: "dshfs-platform",
							children: [react_jsx_runtime.jsx("input", {
								type: "checkbox",
								checked: blockSystemSearch,
								disabled: !ready || saving,
								onChange: (e) => {
									setBlockSystemSearch(e.target.checked);
									setDirty(true);
									setFailed(false);
									setSaveError("");
								}
							}), t.blockSystemSearch]
						}), react_jsx_runtime.jsx("p", {
							className: "dshfs-hint",
							children: t.blockSystemSearchHint
						})]
					}), react_jsx_runtime.jsx("div", {
						className: "dshfs-field",
						children: [
							react_jsx_runtime.jsx("label", {
								className: "dshfs-platform",
								children: [react_jsx_runtime.jsx("input", {
									type: "checkbox",
									checked: autoRestoreOnDispose,
									disabled: !ready || saving,
									onChange: (e) => {
										setAutoRestoreOnDispose(e.target.checked);
										setDirty(true);
										setFailed(false);
										setSaveError("");
									}
								}), t.autoRestoreOnDispose]
							}),
							react_jsx_runtime.jsx("p", {
								className: "dshfs-hint",
								children: t.autoRestoreOnDisposeHint
							}),
							takeoverStatus && takeoverStatus.ran ? react_jsx_runtime.jsx("p", {
								className: "dshfs-hint" + (takeoverStatus.state === "dangling" ? " dshfs-danger" : ""),
								children: (takeoverStatus.state === "dangling" ? t.takeoverDangling : takeoverStatus.state === "foreign" ? t.takeoverForeign : t.takeoverOk) + (takeoverStatus.search && takeoverStatus.search.value || takeoverStatus.fetch && takeoverStatus.fetch.value ? " — " + t.takeoverPinnedBy + ": " + [takeoverStatus.search ? "searchProvider=" + (takeoverStatus.search.value || "-") + " (" + takeoverStatus.search.kind + ")" : "", takeoverStatus.fetch ? "fetchProvider=" + (takeoverStatus.fetch.value || "-") + " (" + takeoverStatus.fetch.kind + ")" : ""].filter(Boolean).join(", ") : "")
							}) : null
						]
					})]
				}),
				react_jsx_runtime.jsx(Section, {
					id: "fetch",
					title: t.sec_fetch,
					defaultOpen: false,
					children: [
						react_jsx_runtime.jsx("div", {
							className: "dshfs-field",
							children: [react_jsx_runtime.jsx("label", {
								className: "dshfs-platform",
								children: [react_jsx_runtime.jsx("input", {
									type: "checkbox",
									checked: fetchTakeover,
									disabled: !ready || saving,
									onChange: (e) => {
										setFetchTakeover(e.target.checked);
										setDirty(true);
										setFailed(false);
										setSaveError("");
									}
								}), t.fetchTakeover]
							}), react_jsx_runtime.jsx("p", {
								className: "dshfs-hint",
								children: t.fetchTakeoverHint
							})]
						}),
						react_jsx_runtime.jsx("div", {
							className: "dshfs-field",
							children: [
								react_jsx_runtime.jsx("label", {
									className: "dshfs-platform",
									children: [react_jsx_runtime.jsx("input", {
										type: "checkbox",
										checked: browserFetchTier,
										disabled: !ready || saving,
										onChange: (e) => {
											setBrowserFetchTier(e.target.checked);
											setDirty(true);
											setFailed(false);
											setSaveError("");
										}
									}), t.browserFetchTier]
								}),
								react_jsx_runtime.jsx("p", {
									className: "dshfs-hint",
									children: t.browserFetchTierHint
								}),
								react_jsx_runtime.jsx("input", {
									type: "text",
									className: "dshfs-input",
									placeholder: "linkedin.com,weibo.com",
									value: browserFetchAllowHosts,
									disabled: !ready || saving || !browserFetchTier,
									onChange: (e) => {
										setBrowserFetchAllowHosts(e.target.value);
										setDirty(true);
										setFailed(false);
										setSaveError("");
									}
								}),
								react_jsx_runtime.jsx("p", {
									className: "dshfs-hint",
									children: t.browserFetchAllowHostsHint
								})
							]
						}),
						react_jsx_runtime.jsx("div", {
							className: "dshfs-field",
							children: [react_jsx_runtime.jsx("label", {
								className: "dshfs-platform",
								children: [react_jsx_runtime.jsx("input", {
									type: "checkbox",
									checked: advanceFetchEnabled,
									disabled: !ready || saving,
									onChange: (e) => {
										setAdvanceFetchEnabled(e.target.checked);
										setDirty(true);
										setFailed(false);
										setSaveError("");
									}
								}), t.advanceFetchEnabled]
							}), react_jsx_runtime.jsx("p", {
								className: "dshfs-hint",
								children: t.advanceFetchEnabledHint
							})]
						}),
						react_jsx_runtime.jsx("div", {
							className: "dshfs-field",
							children: [react_jsx_runtime.jsx("label", {
								className: "dshfs-platform",
								children: [react_jsx_runtime.jsx("input", {
									type: "checkbox",
									checked: advanceFetchAllowPrivate,
									disabled: !ready || saving,
									onChange: (e) => {
										setAdvanceFetchAllowPrivate(e.target.checked);
										setDirty(true);
										setFailed(false);
										setSaveError("");
									}
								}), t.advanceFetchAllowPrivate]
							}), react_jsx_runtime.jsx("p", {
								className: "dshfs-hint",
								children: t.advanceFetchAllowPrivateHint
							})]
						}),
						react_jsx_runtime.jsx("div", {
							className: "dshfs-field",
							children: [react_jsx_runtime.jsx("label", {
								className: "dshfs-platform",
								children: [react_jsx_runtime.jsx("input", {
									type: "checkbox",
									checked: bridgeRestrictLoopback,
									disabled: !ready || saving,
									onChange: (e) => {
										setBridgeRestrictLoopback(e.target.checked);
										setDirty(true);
										setFailed(false);
										setSaveError("");
									}
								}), t.bridgeRestrictLoopback]
							}), react_jsx_runtime.jsx("p", {
								className: "dshfs-hint",
								children: t.bridgeRestrictLoopbackHint
							})]
						})
					]
				}),
				react_jsx_runtime.jsx("div", {
					className: "dshfs-resultRow",
					children: [failed ? react_jsx_runtime.jsx("span", {
						className: "dshfs-failed",
						children: saveError ? t.saveFailedDetail(saveError) : t.saveFailed
					}) : null, testResult ? react_jsx_runtime.jsx("span", {
						className: testResult.ok ? "dshfs-testOk" : "dshfs-failed",
						children: testResult.ok ? t.testOk(testResult) : t.testFail(testResult.error)
					}) : null]
				}),
				!ready ? react_jsx_runtime.jsx("p", {
					className: "dshfs-hint",
					children: t.unavailable
				}) : null,
				react_jsx_runtime.jsx(Section, {
					id: "update",
					title: t.sec_update,
					defaultOpen: false,
					children: [react_jsx_runtime.jsx("div", {
						className: "dshfs-footer",
						children: [
							react_jsx_runtime.jsx("div", {
								className: "dshfs-footerLeft",
								children: [
									react_jsx_runtime.jsx("span", {
										className: "dshfs-version",
										children: "v0.41.96-rc.1"
									}),
									updateInfo && updateInfo.ok && updateInfo.hasUpdate && !updateInfo.installable ? react_jsx_runtime.jsx("a", {
										className: "dshfs-updatePill",
										href: updateInfo.updateUrl,
										target: "_blank",
										rel: "noopener noreferrer",
										title: t.updateAvailable(updateInfo.current, updateInfo.latest),
										children: [react_jsx_runtime.jsx("svg", {
											className: "dshfs-updateIcon",
											viewBox: "0 0 16 16",
											width: 14,
											height: 14,
											"aria-hidden": "true",
											children: react_jsx_runtime.jsx("path", {
												d: "M8 2.2v6.4M5.2 6.4 8 9.2l2.8-2.8M3 10.8v1.4c0 .9.7 1.6 1.6 1.6h6.8c.9 0 1.6-.7 1.6-1.6v-1.4",
												fill: "none",
												stroke: "currentColor",
												strokeWidth: 1.6,
												strokeLinecap: "round",
												strokeLinejoin: "round"
											})
										}), t.hasUpdate]
									}) : react_jsx_runtime.jsx("button", {
										className: "dshfs-updatePill",
										type: "button",
										title: updateInfo && updateInfo.ok && updateInfo.hasUpdate ? t.updateAvailable(updateInfo.current, updateInfo.latest) : void 0,
										onClick: updateInfo && updateInfo.ok && updateInfo.hasUpdate ? runUpdate : runCheckUpdate,
										disabled: upgrading || checkingUpdate || saving || !ready,
										children: [react_jsx_runtime.jsx("svg", {
											className: "dshfs-updateIcon",
											viewBox: "0 0 16 16",
											width: 14,
											height: 14,
											"aria-hidden": "true",
											children: react_jsx_runtime.jsx("path", {
												d: "M8 2.2v6.4M5.2 6.4 8 9.2l2.8-2.8M3 10.8v1.4c0 .9.7 1.6 1.6 1.6h6.8c.9 0 1.6-.7 1.6-1.6v-1.4",
												fill: "none",
												stroke: "currentColor",
												strokeWidth: 1.6,
												strokeLinecap: "round",
												strokeLinejoin: "round"
											})
										}), upgrading ? t.upgrading : checkingUpdate ? t.checkingUpdate : updateInfo && updateInfo.ok && updateInfo.hasUpdate ? t.hasUpdate : t.checkUpdate]
									}),
									updateInfo && updateInfo.ok ? updateInfo.upgraded ? react_jsx_runtime.jsx("span", {
										className: "dshfs-updateOk",
										children: t.upgradeDone(updateInfo.latest)
									}) : updateInfo.hasUpdate ? updateInfo.installable ? null : react_jsx_runtime.jsx("span", {
										className: "dshfs-version",
										children: t.upgradeLinkMode
									}) : react_jsx_runtime.jsx("span", {
										className: "dshfs-updateOk",
										children: t.updateLatest(updateInfo.current)
									}) : updateInfo && !updateInfo.ok ? react_jsx_runtime.jsx("span", {
										className: "dshfs-failed",
										children: updateInfo.upgradeFailed ? t.upgradeFailed(updateInfo.upgradeFailed) : t.updateCheckFailed
									}) : null
								]
							}),
							react_jsx_runtime.jsx("div", {
								className: "dshfs-footerRight",
								children: [
									react_jsx_runtime.jsx("button", {
										className: "dshfs-btn",
										type: "button",
										onClick: runTest,
										disabled: testing || testingAll || saving || !ready,
										children: testing ? t.testing : t.testEngine
									}),
									react_jsx_runtime.jsx("button", {
										className: "dshfs-btn",
										type: "button",
										onClick: () => {
											runTestAllEngines();
										},
										disabled: testingAll || testing || saving || !ready,
										children: testingAll ? t.testingAll : t.testAllEngines
									}),
									react_jsx_runtime.jsx("button", {
										className: "dshfs-btn",
										type: "button",
										onClick: () => {
											setProvider("bing");
											setDirty(true);
											setFailed(false);
											setSaveError("");
										},
										disabled: saving || !ready || provider === "bing" || disabledEngines.includes("bing"),
										children: t.useBing
									}),
									react_jsx_runtime.jsx("button", {
										className: "dshfs-btn",
										type: "button",
										onClick: discard,
										disabled: saving || !dirty,
										children: t.discard
									}),
									syncPhase === "error" || syncPhase === "conflict" ? react_jsx_runtime.jsx("button", {
										className: "dshfs-btn dshfs-syncRetry",
										type: "button",
										onClick: () => {
											if (syncPhase === "conflict") {
												autoBaseRef.current = null;
												load();
											} else ensureAutoSave().retry();
										},
										disabled: !ready,
										title: syncNotice || void 0,
										children: t.syncRetry
									}) : null,
									react_jsx_runtime.jsx("button", {
										className: "dshfs-btn dshfs-save",
										type: "button",
										onClick: save,
										disabled: saving || !ready,
										children: saving ? t.saving : t.allSync
									})
								]
							}),
							testAllResults && testAllResults.length > 0 ? react_jsx_runtime.jsx("div", {
								style: {
									width: "100%",
									display: "flex",
									flexDirection: "column",
									gap: 2
								},
								children: [testAllResults.map((r, i) => react_jsx_runtime.jsx("p", {
									className: "dshfs-hint",
									style: {
										color: r.status === "ok" ? "#1a7f37" : r.status === "disabled" ? "#888" : "#c62828",
										whiteSpace: "normal",
										margin: 0
									},
									children: r.status === "ok" ? `✓ ${r.engine}: ${r.results}${r.engineUsed && r.engineUsed !== r.engine ? ` via ${r.engineUsed}` : ""}${r.sampleTitle ? ` · "${String(r.sampleTitle).slice(0, 40)}"` : ""}` : r.status === "disabled" ? `– ${r.engine}: disabled` : `✗ ${r.engine}: ${r.error ?? "fail"}`
								}, "test-all-" + i)), Object.keys(suggestSelection).length > 0 ? react_jsx_runtime.jsx("div", {
									style: {
										display: "flex",
										alignItems: "center",
										flexWrap: "wrap",
										gap: 10,
										marginTop: 6
									},
									children: [
										react_jsx_runtime.jsx("p", {
											className: "dshfs-hint",
											style: {
												margin: 0,
												whiteSpace: "normal",
												width: "100%"
											},
											children: t.disableSuggestHint
										}, "suggest-hint"),
										...Object.keys(suggestSelection).map((engine) => react_jsx_runtime.jsx("label", {
											style: {
												display: "inline-flex",
												alignItems: "center",
												gap: 4,
												fontSize: 13,
												cursor: "pointer"
											},
											children: [react_jsx_runtime.jsx("input", {
												type: "checkbox",
												checked: suggestSelection[engine] !== false,
												onChange: (e) => {
													setSuggestSelection({
														...suggestSelection,
														[engine]: e.target.checked
													});
												}
											}), engine]
										}, "suggest-" + engine)),
										react_jsx_runtime.jsx("button", {
											className: "dshfs-btn",
											type: "button",
											style: {
												height: 26,
												padding: "0 10px",
												fontSize: 12
											},
											disabled: saving || !ready,
											onClick: () => {
												const selected = Object.keys(suggestSelection).filter((engine) => suggestSelection[engine] !== false);
												if (selected.length > 0) {
													setDisabledEngines([.../* @__PURE__ */ new Set([...disabledEngines, ...selected])]);
													setDirty(true);
													setFailed(false);
													setSaveError("");
												}
												setSuggestSelection({});
											},
											children: t.applyDisable
										}, "suggest-apply")
									]
								}, "test-all-suggest") : null]
							}, "test-all-results") : null
						]
					})]
				})
			]
		}) : null]
	});
}

// src/client/css.ts
const css = [
	".dshfs-card{container-type:inline-size;font-family:-apple-system, \"SF Pro Text\", \"PingFang SC\", \"Segoe UI\", system-ui, sans-serif;border:1px solid rgba(0,0,0,.06);background:rgba(255,255,255,.72);backdrop-filter:blur(20px) saturate(180%);-webkit-backdrop-filter:blur(20px) saturate(180%);border-radius:14px;min-width:0;list-style:none;transition:all 180ms cubic-bezier(.4,0,.2,1);overflow:hidden;margin-bottom:12px;box-shadow:0 1px 2px rgba(0,0,0,.04), 0 10px 30px rgba(0,0,0,.06);color:#1d1d1f}",
	"@media (prefers-color-scheme: dark){.dshfs-card{background:rgba(30,30,32,.7);border:1px solid rgba(255,255,255,.08);color:#f5f5f7;box-shadow:0 1px 2px rgba(0,0,0,.2), 0 10px 30px rgba(0,0,0,.3)}}",
	".dshfs-cardOpen{}",
	".dshfs-header{width:100%;color:inherit;cursor:pointer;text-align:left;font:inherit;background:0 0;border:0;align-items:center;gap:12px;padding:16px 20px;display:flex;transition:background 180ms cubic-bezier(.4,0,.2,1)}",
	".dshfs-header:hover:not(:disabled){background:rgba(0,0,0,.03)}",
	"@media (prefers-color-scheme: dark){.dshfs-header:hover:not(:disabled){background:rgba(255,255,255,.04)}}",
	".dshfs-pageMode>.dshfs-header{cursor:default}",
	".dshfs-pageMode>.dshfs-header:hover{background:0 0}",
	".dshfs-pageMode .dshfs-chevron{display:none}",
	".dshfs-headText{flex-direction:column;flex:1;gap:4px;min-width:0;display:flex;overflow:hidden}",
	".dshfs-name{color:inherit;white-space:nowrap;text-overflow:ellipsis;font-weight:600;font-size:15px;overflow:hidden}",
	".dshfs-description{color:#6e6e73;white-space:nowrap;text-overflow:ellipsis;font-size:13px;overflow:hidden}",
	"@media (prefers-color-scheme: dark){.dshfs-description{color:#a1a1a6}}",
	".dshfs-pending{color:#e5a720;white-space:nowrap;flex:none;font-size:12px;font-weight:500}",
	".dshfs-syncPill{white-space:nowrap;flex:none;font-size:12px;font-weight:500;padding:1px 8px;border-radius:999px;background:rgba(0,0,0,.05);color:#6e6e73}",
	".dshfs-sync-idle{color:#6e6e73}",
	".dshfs-sync-pending{color:#b26a00;background:rgba(229,167,32,.14)}",
	".dshfs-sync-saving{color:#0b63ce;background:rgba(11,99,206,.12)}",
	".dshfs-sync-saved{color:#1a7f37;background:rgba(26,127,55,.12)}",
	".dshfs-sync-conflict{color:#b26a00;background:rgba(229,167,32,.18)}",
	".dshfs-sync-error{color:#c62828;background:rgba(200,40,40,.12)}",
	"@media (prefers-color-scheme: dark){.dshfs-syncPill{background:rgba(255,255,255,.08);color:#a1a1a6}.dshfs-sync-saved{color:#3fb950}.dshfs-sync-error{color:#f85149}.dshfs-sync-pending,.dshfs-sync-conflict{color:#d29922}}",
	".dshfs-chevron{color:#6e6e73;flex:none;font-size:14px;transition:transform 180ms cubic-bezier(.4,0,.2,1)}",
	".dshfs-chevronOpen{transform:rotate(180deg)}",
	"@media (prefers-color-scheme: dark){.dshfs-chevron{color:#a1a1a6}}",
	"@keyframes dshfsFadeIn{from{opacity:0;transform:translateY(-4px)}to{opacity:1;transform:translateY(0)}}",
	".dshfs-body{flex-direction:column;gap:20px;padding:0 20px 20px;display:flex;animation:dshfsFadeIn 240ms cubic-bezier(.4,0,.2,1) forwards}",
	"@media (prefers-reduced-motion: reduce){.dshfs-body{animation:none}}",
	".dshfs-inlineSelect{max-width:260px;height:30px;font-size:12px;border-radius:8px;padding:0 8px}",
	"@container (max-width: 520px){.dshfs-header{padding:12px 14px;gap:10px}.dshfs-body{padding:0 14px 16px;gap:14px}.dshfs-name{white-space:normal;font-size:14px}.dshfs-description{white-space:normal}}",
	"@container (max-width: 380px){.dshfs-header{padding:10px 10px}.dshfs-body{padding:0 10px 12px;gap:12px}.dshfs-select,.dshfs-input{height:34px;font-size:13px}.dshfs-btn{height:30px;padding:0 10px;font-size:12px}}",
	"div:has(> section[data-plugin-config] .dshfs-card){display:flex;flex-direction:column}",
	"div:has(> section[data-plugin-config] .dshfs-card) > section[data-plugin-config]{order:2}",
	"div:has(> section[data-plugin-config] .dshfs-card) > section[data-plugin-rows]{order:1}",
	".dshfs-footer{justify-content:space-between;align-items:center;gap:12px;display:flex;flex-wrap:wrap;padding-top:4px}",
	".dshfs-footerLeft{display:flex;align-items:center;gap:12px;flex-wrap:wrap;min-width:0}",
	".dshfs-footerRight{display:flex;align-items:center;gap:10px;flex-wrap:wrap}",
	".dshfs-failed{color:#ff3b30;font-size:13px}",
	"@media (prefers-color-scheme: dark){.dshfs-failed{color:#ff453a}}",
	".dshfs-testOk{color:#34c759;font-size:13px;line-height:1.5}",
	"@media (prefers-color-scheme: dark){.dshfs-testOk{color:#30d158}}",
	".dshfs-resultRow{display:flex;flex-direction:column;align-items:flex-start;gap:6px;min-width:0;margin-top:-4px}",
	".dshfs-field{flex-direction:column;gap:8px;min-width:0;display:flex}",
	".dshfs-label{color:inherit;font-size:14px;font-weight:500;display:flex;align-items:center;gap:8px}",
	".dshfs-select, .dshfs-input{border:1px solid rgba(0,0,0,.1);font:inherit;font-variant-numeric:tabular-nums;color:inherit;background:rgba(0,0,0,.03);border-radius:10px;padding:0 12px;height:38px;font-size:14px;transition:all 160ms cubic-bezier(.4,0,.2,1);width:100%;box-sizing:border-box}",
	"@media (prefers-color-scheme: dark){.dshfs-select, .dshfs-input{border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.05)}}",
	".dshfs-select{appearance:none;background-image:url(\"data:image/svg+xml;charset=US-ASCII,%3Csvg width='10' height='6' viewBox='0 0 10 6' fill='none' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M1 1L5 5L9 1' stroke='%236e6e73' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E\");background-repeat:no-repeat;background-position:right 12px center;padding-right:32px}",
	"@media (prefers-color-scheme: dark){.dshfs-select{background-image:url(\"data:image/svg+xml;charset=US-ASCII,%3Csvg width='10' height='6' viewBox='0 0 10 6' fill='none' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M1 1L5 5L9 1' stroke='%23a1a1a6' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E\")}}",
	".dshfs-select:hover:not(:disabled), .dshfs-input:hover:not(:disabled){border-color:rgba(0,0,0,.2);background:rgba(0,0,0,.05)}",
	"@media (prefers-color-scheme: dark){.dshfs-select:hover:not(:disabled), .dshfs-input:hover:not(:disabled){border-color:rgba(255,255,255,.2);background:rgba(255,255,255,.08)}}",
	".dshfs-select:focus-visible, .dshfs-input:focus-visible{outline:none;border-color:#0071e3;box-shadow:0 0 0 3px rgba(0,113,227,.25);background:#ffffff}",
	"@media (prefers-color-scheme: dark){.dshfs-select:focus-visible, .dshfs-input:focus-visible{border-color:#0a84ff;box-shadow:0 0 0 3px rgba(10,132,255,.25);background:#1c1c1e}}",
	".dshfs-input:disabled, .dshfs-select:disabled{opacity:.5;cursor:default}",
	".dshfs-select{color-scheme:light dark}",
	".dshfs-select option, .dshfs-select optgroup{background-color:#ffffff;color:#1d1d1f}",
	"@media (prefers-color-scheme: dark){.dshfs-select{color-scheme:dark}.dshfs-select option, .dshfs-select optgroup{background-color:#1e1f24;color:#f5f5f7}}",
	".dshfs-ttl{width:100px}",
	".dshfs-fieldRow{display:flex;align-items:center;gap:12px;flex-wrap:wrap}",
	".dshfs-keyStorage{width:auto;min-width:200px}",
	".dshfs-hint{color:#6e6e73;margin:0;font-size:13px;line-height:1.4}",
	"@media (prefers-color-scheme: dark){.dshfs-hint{color:#a1a1a6}}",
	".dshfs-platforms{display:flex;gap:12px 16px;flex-wrap:wrap}",
	".dshfs-platform{display:flex;align-items:center;gap:6px;color:inherit;font-size:14px;cursor:pointer}",
	".dshfs-platform input{accent-color:#0071e3;width:16px;height:16px}",
	".dshfs-tagBar{display:flex;flex-direction:column;gap:6px;padding:8px 10px;border:1px solid rgba(0,0,0,.08);border-radius:10px;background:rgba(0,0,0,.02)}",
	"@media (prefers-color-scheme: dark){.dshfs-tagBar{border-color:rgba(255,255,255,.09);background:rgba(255,255,255,.035)}}",
	".dshfs-tagBarHead{display:flex;align-items:center;gap:10px;flex-wrap:wrap}",
	".dshfs-tagRow{display:flex;align-items:center;gap:6px;flex-wrap:wrap}",
	".dshfs-tagAxisName{min-width:64px;color:#6e6e73;font-size:12px;flex:none}",
	"@media (prefers-color-scheme: dark){.dshfs-tagAxisName{color:#a1a1a6}}",
	".dshfs-tagChip{font:inherit;font-size:12px;line-height:1;padding:5px 10px;border-radius:999px;border:1px solid rgba(0,0,0,.14);background:transparent;color:inherit;cursor:pointer;transition:all 150ms cubic-bezier(.4,0,.2,1)}",
	".dshfs-tagChip:hover:not(:disabled){background:rgba(0,0,0,.05)}",
	".dshfs-tagChip:disabled{opacity:.4;cursor:default}",
	".dshfs-tagChipOn{border-color:#0071e3;background:rgba(0,113,227,.1);color:#0071e3;font-weight:600}",
	"@media (prefers-color-scheme: dark){.dshfs-tagChip{border-color:rgba(255,255,255,.18)}.dshfs-tagChip:hover:not(:disabled){background:rgba(255,255,255,.07)}.dshfs-tagChipOn{border-color:#0a84ff;background:rgba(10,132,255,.18);color:#7fbaff}}",
	".dshfs-batchRow{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:2px}",
	".dshfs-tagBadge{font-size:11px;line-height:1;padding:3px 7px;border-radius:6px;font-weight:600;flex:none}",
	".dshfs-tagBadgeBrowser{background:rgba(0,113,227,.12);color:#0071e3}",
	".dshfs-tagWarn{background:rgba(255,149,0,.15);color:#b25000}",
	".dshfs-tagWarnText{color:#b25000;font-size:12px}",
	"@media (prefers-color-scheme: dark){.dshfs-tagBadgeBrowser{background:rgba(10,132,255,.2);color:#7fbaff}.dshfs-tagWarn{background:rgba(255,159,10,.2);color:#ffb340}.dshfs-tagWarnText{color:#ffb340}}",
	"@container (max-width: 520px){.dshfs-tagAxisName{min-width:56px}.dshfs-tagChip{padding:4px 8px;font-size:11px}}",
	".dshfs-depBlock{gap:4px}",
	".dshfs-depRow{display:flex;align-items:center;gap:12px;flex-wrap:wrap}",
	".dshfs-depBadge{font-size:11px;line-height:1;padding:4px 8px;border-radius:999px;font-weight:600;margin-left:6px;background:rgba(0,0,0,.06);color:#6e6e73}",
	".dshfs-depBadge-ready{background:rgba(0,160,70,.14);color:#0a7a35}",
	".dshfs-depBadge-installed-disabled,.dshfs-depBadge-installed-not-loaded,.dshfs-depBadge-unknown,.dshfs-depBadge-pending{background:rgba(255,149,0,.15);color:#b25000}",
	".dshfs-depBadge-not-installed{background:rgba(225,29,72,.12);color:#c9252c}",
	".dshfs-depAction{color:#b25000;font-size:12px;margin:0;line-height:1.4}",
	".dshfs-depRowLockHint{font-size:11px;color:#b25000}",
	"@media (prefers-color-scheme: dark){.dshfs-depBadge{background:rgba(255,255,255,.09);color:#a1a1a6}.dshfs-depBadge-ready{background:rgba(48,209,88,.18);color:#5cdf86}.dshfs-depBadge-installed-disabled,.dshfs-depBadge-installed-not-loaded,.dshfs-depBadge-unknown,.dshfs-depBadge-pending{background:rgba(255,159,10,.2);color:#ffb340}.dshfs-depBadge-not-installed{background:rgba(255,69,84,.2);color:#ff828c}.dshfs-depAction,.dshfs-depRowLockHint{color:#ffb340}}",
	".dshfs-priorityList{display:flex;flex-direction:column;gap:6px}",
	".dshfs-priorityRow{display:flex;align-items:center;gap:8px;padding:6px 8px;border:1px solid rgba(0,0,0,.08);border-radius:10px;background:rgba(0,0,0,.02)}",
	"@media (prefers-color-scheme: dark){.dshfs-priorityRow{border-color:rgba(255,255,255,.09);background:rgba(255,255,255,.035)}}",
	".dshfs-priorityRowDisabled{opacity:.58}",
	".dshfs-priorityIndex{width:26px;flex:none;color:#6e6e73;font-size:12px;font-variant-numeric:tabular-nums;text-align:right}",
	"@media (prefers-color-scheme: dark){.dshfs-priorityIndex{color:#a1a1a6}}",
	".dshfs-priorityName{flex:1;min-width:0;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
	".dshfs-priorityActions{display:flex;gap:4px;flex:none}",
	".dshfs-priorityBtn{width:30px;height:28px;padding:0;font-size:14px}",
	".dshfs-priorityRow[draggable=\"true\"]{cursor:grab}",
	".dshfs-priorityRow:active.cursorGrab,.dshfs-priorityRow[draggable=\"true\"]:active{cursor:grabbing}",
	".dshfs-priorityRow:focus-visible{outline:2px solid #0071e3;outline-offset:2px}",
	".dshfs-priDrag{opacity:.45}",
	".dshfs-priDropBefore{box-shadow:inset 0 2px 0 0 #0071e3}",
	".dshfs-priDropAfter{box-shadow:inset 0 -2px 0 0 #0071e3}",
	"@media (prefers-color-scheme: dark){.dshfs-priDropBefore{box-shadow:inset 0 2px 0 0 #0a84ff}.dshfs-priDropAfter{box-shadow:inset 0 -2px 0 0 #0a84ff}.dshfs-priorityRow:focus-visible{outline-color:#0a84ff}}",
	"@media (prefers-color-scheme: dark){.dshfs-platform input{accent-color:#0a84ff}}",
	".dshfs-link{color:#0071e3;font-size:13px;text-decoration:none;align-self:flex-start;padding:2px 0;font-weight:500}",
	".dshfs-link:hover{text-decoration:underline}",
	"@media (prefers-color-scheme: dark){.dshfs-link{color:#0a84ff}}",
	".dshfs-btn{font:inherit;cursor:pointer;border-radius:10px;padding:0 14px;height:32px;display:inline-flex;align-items:center;justify-content:center;font-size:13px;font-weight:500;transition:all 180ms cubic-bezier(.4,0,.2,1);border:1px solid rgba(0,0,0,.1);background:transparent;color:inherit}",
	"@media (prefers-color-scheme: dark){.dshfs-btn{border-color:rgba(255,255,255,.15)}}",
	".dshfs-btn:hover:not(:disabled){background:rgba(0,0,0,.04)}",
	"@media (prefers-color-scheme: dark){.dshfs-btn:hover:not(:disabled){background:rgba(255,255,255,.06)}}",
	".dshfs-btn:active:not(:disabled){transform:scale(0.98)}",
	".dshfs-btn:disabled{opacity:.5;cursor:default}",
	".dshfs-save{border:none;background:#0071e3;color:#ffffff;box-shadow:0 1px 2px rgba(0,0,0,.1)}",
	".dshfs-save:hover:not(:disabled){background:#0077ed;transform:translateY(-1px);box-shadow:0 2px 4px rgba(0,0,0,.15)}",
	".dshfs-save:active:not(:disabled){transform:scale(0.98)}",
	"@media (prefers-color-scheme: dark){.dshfs-save{background:#0a84ff;color:#ffffff}.dshfs-save:hover:not(:disabled){background:#1e8eff}}",
	".dshfs-upgrade{border:1px solid rgba(52,199,89,.4);background:rgba(52,199,89,.15);color:#248a3d}",
	"@media (prefers-color-scheme: dark){.dshfs-upgrade{color:#30d158}}",
	".dshfs-upgrade:hover:not(:disabled){background:rgba(52,199,89,.25)}",
	".dshfs-badge{background:rgba(0,0,0,.05);color:#1d1d1f;white-space:nowrap;border-radius:999px;flex:none;padding:2px 8px;font-size:11px;font-weight:600;letter-spacing:0.3px}",
	"@media (prefers-color-scheme: dark){.dshfs-badge{background:rgba(255,255,255,.1);color:#f5f5f7}}",
	".dshfs-badgeAuto{background:rgba(175,82,222,.15);color:#af52de;border:1px solid rgba(175,82,222,.2)}",
	"@media (prefers-color-scheme: dark){.dshfs-badgeAuto{background:rgba(191,90,242,.15);color:#bf5af2;border-color:rgba(191,90,242,.2)}}",
	".dshfs-badgeMulti{background:rgba(0,122,255,.13);color:#007aff;border:1px solid rgba(0,122,255,.2)}",
	"@media (prefers-color-scheme: dark){.dshfs-badgeMulti{background:rgba(10,132,255,.15);color:#0a84ff;border-color:rgba(10,132,255,.25)}}",
	".dshfs-badgeFree{background:rgba(52,199,89,.15);color:#248a3d;border:1px solid rgba(52,199,89,.2)}",
	"@media (prefers-color-scheme: dark){.dshfs-badgeFree{background:rgba(48,209,88,.15);color:#30d158;border-color:rgba(48,209,88,.2)}}",
	".dshfs-badgeKey{background:rgba(255,149,0,.15);color:#cc7a00;border:1px solid rgba(255,149,0,.2)}",
	"@media (prefers-color-scheme: dark){.dshfs-badgeKey{background:rgba(255,159,10,.15);color:#ff9f0a;border-color:rgba(255,159,10,.2)}}",
	".dshfs-badgePrice{background:rgba(120,120,128,.12);color:#48484a;border:1px solid rgba(120,120,128,.18);font-size:10px;padding:2px 6px;cursor:help}",
	"@media (prefers-color-scheme: dark){.dshfs-badgePrice{background:rgba(120,120,128,.22);color:#c7c7cc;border-color:rgba(120,120,128,.28)}}",
	".dshfs-langToggle{padding:0 8px;height:24px;font-size:11px;border-radius:8px;color:#6e6e73}",
	"@media (prefers-color-scheme: dark){.dshfs-langToggle{color:#a1a1a6}}",
	".dshfs-update{color:#cc7a00;flex:none;font-size:12px;white-space:nowrap;border:1px solid rgba(255,149,0,.3);background:rgba(255,149,0,.12);border-radius:999px;padding:2px 8px}",
	"@media (prefers-color-scheme: dark){.dshfs-update{color:#ff9f0a}}",
	".dshfs-updateOk{color:#248a3d;flex:none;font-size:12px;white-space:nowrap;border:1px solid rgba(52,199,89,.3);background:rgba(52,199,89,.12);border-radius:999px;padding:2px 8px}",
	"@media (prefers-color-scheme: dark){.dshfs-updateOk{color:#30d158}}",
	".dshfs-updateLine{display:flex;align-items:center;gap:10px;flex-wrap:wrap}",
	".dshfs-updatePill{display:inline-flex;align-items:center;gap:6px;border:1px solid rgba(0,113,227,.2);background:rgba(0,113,227,.1);color:#0071e3;font:inherit;font-size:13px;font-weight:500;line-height:1;cursor:pointer;padding:6px 12px;border-radius:999px;text-decoration:none;white-space:nowrap;transition:all 180ms cubic-bezier(.4,0,.2,1)}",
	"@media (prefers-color-scheme: dark){.dshfs-updatePill{color:#0a84ff;background:rgba(10,132,255,.15);border-color:rgba(10,132,255,.25)}}",
	".dshfs-updatePill:hover:not(:disabled){background:rgba(0,113,227,.15);border-color:rgba(0,113,227,.3)}",
	"@media (prefers-color-scheme: dark){.dshfs-updatePill:hover:not(:disabled){background:rgba(10,132,255,.2);border-color:rgba(10,132,255,.4)}}",
	".dshfs-updatePill:disabled{opacity:.5;cursor:default}",
	".dshfs-updateIcon{flex:none;display:block}",
	".dshfs-version{color:#6e6e73;font-size:12px;font-variant-numeric:tabular-nums;white-space:nowrap}",
	"@media (prefers-color-scheme: dark){.dshfs-version{color:#a1a1a6}}",
	".dshfs-sec{border:1px solid rgba(0,0,0,.09);border-radius:10px;margin:0;overflow:hidden}.dshfs-sec+.dshfs-sec{margin-top:-6px}.dshfs-secHead{align-items:center;background:rgba(0,0,0,.03);border:0;cursor:pointer;display:flex;font:inherit;gap:8px;padding:9px 14px;text-align:left;width:100%}.dshfs-secTitle{font-weight:600}.dshfs-secBadge{font-size:11px;opacity:.65}.dshfs-secBody{padding:4px 14px 10px}.dshfs-starFoot{margin-top:-6px;padding-left:14px}",
	"@media (prefers-color-scheme: dark){.dshfs-sec{border-color:rgba(255,255,255,.12)}.dshfs-secHead{background:rgba(255,255,255,.05)}}"
].join("");
const tagId = "dsh-union-search/card.css";
if (typeof document !== "undefined" && document.querySelector("style[data-plugin-css=" + JSON.stringify(tagId) + "]") === null) {
	const tag = document.createElement("style");
	tag.dataset.plugin = "dsh-union-search";
	tag.dataset.pluginCss = tagId;
	tag.textContent = css;
	document.head.appendChild(tag);
}

// src/client/index.ts
const inject = ["slots", "locale"];
function apply(ctx) {
	const safe = (tag, fn) => {
		try {
			fn();
		} catch (e) {
			console.warn("union-search: client surface '" + tag + "' failed: " + (e && e.message ? e.message : String(e)));
		}
	};
	safe("plugins.row.config", () => ctx.slots.inject("plugins.row.config", () => ctx.slots.register({
		name: "plugins.row.config",
		key: "dsh-union-search#web-search-free"
	}, (slotProps) => slotProps && slotProps.view === "summary" ? summaryText() : react_jsx_runtime.jsx(UnionSearchCard, { page: true }))));
	safe("settingsScope", () => ctx.inject(["settingsScope"], (settingsScope) => {
		settingsScope.bind({ namespace: NS });
	}));
	safe("plugins.bundle.config", () => ctx.slots.inject("plugins.bundle.config", () => ctx.slots.register({
		name: "plugins.bundle.config",
		key: "dsh-union-search"
	}, () => react_jsx_runtime.jsx(UnionSearchCard, { page: true }))));
	safe("dsh-family.tab", () => {
		const tFamily = ctx.locale.bind(NS);
		ctx.locale.register(NS, {
			zh: { "family.title": "网页搜索" },
			en: { "family.title": "Web Search" }
		});
		ctx.slots.inject("dsh-family.tab", () => ctx.slots.register({
			name: "dsh-family.tab",
			id: "union-search",
			order: 60,
			label: () => tFamily("family.title"),
			locale: NS,
			inject: () => ({})
		}, () => react_jsx_runtime.jsx(UnionSearchCard, { page: true })));
	});
	safe("commandUi", () => ctx.inject(["commandUi"], (sctx) => {
		const command = sctx.get("commandUi");
		sctx.effect(() => {
			return command.register({
				name: "union-search-engine",
				description: () => "切换搜索引擎 / Switch web search engine",
				available: () => true,
				ui: {
					kind: "popupSelect",
					options: async () => {
						const result = await bridgeDescribe();
						const view = result.ok ? result.value.namespaces.find((n) => n.ns === NS) : void 0;
						const current = view?.value?.provider ?? "bing";
						const disabled = new Set(Array.isArray(view?.value?.disabledEngines) ? view.value.disabledEngines : []);
						return ENGINES.filter((e) => e.id === "auto" || e.id === "multi" || !disabled.has(e.id)).map((e) => ({
							id: e.id,
							label: `${e.label}${e.badge === "AUTO" ? " · 智能路由" : e.badge === "MULTI" ? " · 并发合并" : e.badge === "FREE" ? " · 免费" : " · API Key"}`,
							detail: e.id === current ? view?.value?.lang === "en" ? "current" : "当前" : void 0,
							active: e.id === current
						}));
					},
					onSelect: async (option) => {
						await bridgeMutate({
							ns: NS,
							ops: [{
								op: "set",
								path: ["provider"],
								value: option.id
							}]
						});
					}
				}
			});
		}, "union-search: /union-search-engine command");
	}));
}
exports.apply = apply;
exports.inject = inject;

return module.exports; } });