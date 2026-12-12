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
	ver.textContent = "v0.41.5-compat.1";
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

export { STAR_FOOT_COPY, STAR_FOOT_STYLE, mountStarRow, starLang };