// AUTO-EXTRACT rc.8：lib/client.js 常量/i18n/bridge rpc/guide/卡片与 7 抽屉区逐字搬移。
// 不做 JSX 重写：保持 react_jsx_runtime.jsx(...) 调用形态，保证产物等价（选择器对拍见 tools/extract-client-css.mjs）。
import * as react from "react";
import * as react_jsx_runtime from "react/jsx-runtime";
import { mountStarRow } from "./star-row-copy";
import { PROXY_COPY, proxySectionChildren } from "./proxy-panel";
import { SLOT_ORDER_COPY, slotOrderSectionChildren } from "./slot-order-panel";
import { moveCellEngine, resetCellOrder } from "../engines/selection";
// 0.24.0 feature.1：标签矩阵与 host 半同源（tsdown 会把纯数据模块打进 client.js）。
import { TAG_AXES, ENGINE_TAGS, tagsForEngine, filterEnginesByTags, tagCounts } from "../engines/tags";
// 0.24.1：批量启用/禁用的纯计算抽到 host/client 同源模块，批量动作算完即落盘。
import { computeBatchToggle } from "../engines/batch-engines";
// G2（0.24.3）：即改即存 + 乐观锁核心（纯逻辑，无 React/DOM；同一份源码也被 tools/auto-save.mjs 单测消费）
import { createAutoSave, SYNC_PHASE_KEYS } from "./auto-save";
// 0.24.6：回退优先级列表的展示分区（禁用的引擎沉底，↑↓ 只在本组内换位）
import { partitionFallbackOrder, moveInPriorityOrder, reorderPriorityOrder } from "./priority-order";
import { FAILURE_CLASS_META, migrateFallbackOn, FALLBACK_ON_VERSION, normalizeFallbackOn } from "../engines/failure-classes";

export const BRIDGE_PREFIX = "/api/dsh-union-search-settings";
// rc.1: the settings namespace is the profile composition entry id (the
// `web-search-free` row declared by cordis.patch.yml), not the legacy
// `free-search` settings.yaml section name. Keep in sync with UNION_SEARCH_NS in lib/index.js.
export const NS = "web-search-free";
// 0.24.7：拖到「跨启用/禁用分区」时的落点哨兵（丢同一对象引用 → React 连续 dragover 不重复重渲染）
const PRIORITY_DROP_BLOCKED = { blocked: true };
export const I18N = {
  zh: {
    description: "Union Search —— 免 API key 免费引擎（Bing / DuckDuckGo / AnySearch / SearXNG / Exa / Tavily / Keenable / Firecrawl / Parallel）+ 多种专业付费搜索 API（Perplexity / DeepSeek 官方 / Kimi / 智谱 / 博查 / 秘塔 / 豆包 / You.com / OpenAI / Gemini / Claude / Grok 等）",
    unsaved: "未保存",
    // G2 同步态四态（+ 失败/冲突各一格）：卡片头 pill 与底部按钮共用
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
    keyStorageCredHint: (c) => `保存后写入 ~/.dsh/.credentials.yaml（最高优先级）。当前已配置：${["anysearch", "exa", "tavily", "keenable", "firecrawl", "parallel", "perplexity", "serpbase", "serply", "deepseek", "youcom", "baidu", "kimi", "aliyun", "doubao", "openai", "gemini", "claude", "zhihu", "zhipu", "bocha", "metaso", "grok"].filter((k) => c[k]).map((k) => k.toUpperCase()).join(", ") || "无"}`,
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
    // 0.24.7：优先级拖动两条文案（拖动提示 / 跨区拒绝提示），与 en 成对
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
    // 0.24.0 feature.2：标签筛选条 + 批量分组 + 行内徽章（键集与 en 侧成对，audit 守着）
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
    tagAxisTitle: { browser: "浏览器", billing: "计费", network: "网络", captcha: "验证强度", slot: "结果槽" },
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
      tag_slot_dev: "程序员",
    },
    badgeBrowserFree: "browser-free：借 dsh-browser-cdp 已登录浏览器访问 SERP",
    badgePaid: "按量付费引擎",
    badgeCaptchaHigh: "⚠ 机器人验证强，需人工过一次",
    // 0.24.0-rc.2（task_4.5）：browser-free 依赖块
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
    // 0.24.0-rc.4（task_4c.6）：判定证据行——服务来源 / 落盘时刻 / inject 是否触发
    depEvidence: (source, at, fired) => "判定来源 " + source + " · 落盘 " + at + (fired ? "" : " · inject 未触发"),
    depGridLockedRow: "浏览器档已门控关闭：装好/启用 dsh-browser-cdp 后手动打开总开关",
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
    keyStorageCredHint: (c) => `Saved to ~/.dsh/.credentials.yaml (highest priority). Currently configured: ${["anysearch", "exa", "tavily", "keenable", "firecrawl", "parallel", "perplexity", "serpbase", "serply", "deepseek", "youcom", "baidu", "kimi", "aliyun", "doubao", "openai", "gemini", "claude", "zhihu", "zhipu", "bocha", "metaso", "grok"].filter((k) => c[k]).map((k) => k.toUpperCase()).join(", ") || "none"}`,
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
    // 0.24.0 feature.2: tag filter bar + batch grouping + inline badges (key set mirrors zh)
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
    tagAxisTitle: { browser: "Browser", billing: "Billing", network: "Network", captcha: "Bot check", slot: "Result slot" },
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
      tag_slot_dev: "dev",
    },
    badgeBrowserFree: "browser-free: visits the SERP through your logged-in dsh-browser-cdp browser",
    badgePaid: "pay-per-use engine",
    badgeCaptchaHigh: "\u26a0 strong bot protection - solve one CAPTCHA manually first",
    // 0.24.0-rc.2 (task_4.5): browser-free dependency block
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
    // 0.24.0-rc.4 (task_4c.6): evidence line - service source / report time / whether inject fired
    depEvidence: (source, at, fired) => "verdict from " + source + " \u00b7 report " + at + (fired ? "" : " \u00b7 inject never fired"),
    depGridLockedRow: "Browser tier is gated off: install/enable dsh-browser-cdp, then turn the master switch back on",
  },
};
// 代理与浏览器面板的文案在 ./proxy-panel 里成对维护（zh/en 两份，key 集合由
// test/proxy-panel-audit 守着）；这里一次性并入两个字典，tt() 取词路径不变。
Object.assign(I18N.zh, PROXY_COPY.zh);
Object.assign(I18N.en, PROXY_COPY.en);
// 0.41.85（R8 / task_8.5）：类型 × 地区默认顺序面板文案（zh/en 两份）。
Object.assign(I18N.zh, SLOT_ORDER_COPY.zh);
Object.assign(I18N.en, SLOT_ORDER_COPY.en);

export const tt = (lang) => I18N[lang === "en" ? "en" : "zh"];
// 当前插件版本（与 lib/index.js 的 PLUGIN_VERSION 保持一致）
export const PLUGIN_VERSION = "0.41.96-rc.1";
export const ENGINES = [
  { id: "auto", label: "Auto · 智能路由", badge: "AUTO", link: null },
  { id: "multi", label: "Multi Search · 多引擎", badge: "MULTI", link: null },
  { id: "ddg", label: "DuckDuckGo · HTML", badge: "FREE", link: "https://duckduckgo.com" },
  { id: "ddg-lite", label: "DuckDuckGo · Lite", badge: "FREE", link: "https://duckduckgo.com" },
  { id: "bing", label: "Bing", badge: "FREE", link: "https://www.bing.com" },
  { id: "anysearch", label: "AnySearch · AI", badge: "FREE", link: "https://anysearch.com", price: "免key·匿名", noteZh: "免费可用：是（匿名公共额度）；无 key：匿名免费（有限流）；配 key：提升额度；价格：免费", noteEn: "Free: yes (anonymous); no-key: free anonymous (rate-limited); with-key: higher quota; price: free" },
  { id: "searxng", label: "SearXNG · 元搜索", badge: "FREE", link: "https://github.com/searxng/searxng", price: "免费", noteZh: "免费可用：是；无 key：公网实例池免费；配 key：不需要（可自建实例）；价格：免费", noteEn: "Free: yes; no-key: public instance pool; with-key: N/A (self-host optional); price: free" },
  { id: "so360", label: "360 搜索 · 网页", badge: "FREE", link: "https://www.so.com", price: "免费", noteZh: "免费可用：是；无需 key；国内直连稳定（实测 10/10）；落地 URL 取 data-mdurl；价格：免费", noteEn: "Free: yes; no key; stable direct connect in CN; resolves real URLs via data-mdurl; price: free" },
  { id: "so360-baike", label: "360 搜索 · 百科", badge: "FREE", link: "https://baike.so.com", price: "免费", noteZh: "免费可用：是；无需 key；baike.so.com/doc 直链；价格：免费", noteEn: "Free: yes; no key; direct baike.so.com/doc links; price: free" },
  { id: "so360-image", label: "360 搜索 · 图片", badge: "FREE", link: "https://image.so.com", price: "免费", noteZh: "免费可用：是；无需 key；走 image.so.com JSON 通道；价格：免费", noteEn: "Free: yes; no key; image.so.com JSON channel; price: free" },
  { id: "so360-news", label: "360 搜索 · 新闻", badge: "FREE", link: "https://news.so.com", price: "免费", noteZh: "免费可用：是；无需 key；news.so.com 实时新闻，直链源站；不进 auto 头（需显式点名）；价格：免费", noteEn: "Free: yes; no key; news.so.com real-time, links to source sites; not in auto head (explicit only); price: free" },
  // 段 4 rc.2：浏览器档引擎族。借 dsh-browser-cdp 的已登录浏览器访问 SERP 后结构化抽取。
  { id: "baidu_browser", label: "百度 · 浏览器档", badge: "FREE", link: "https://www.baidu.com", price: "免费", noteZh: "免费可用：是；无需 key；**百度唯一免 key 通路**（官方 baidu 引擎必须有 BAIDU_API_KEY）；借已登录浏览器访问 SERP，落地 URL 取容器 [mu]（真机 10/11 覆盖，零跳转壳）；需装 dsh-browser-cdp ≥1.15.0；进默认回退链；价格：免费", noteEn: "Free: yes; no key; the ONLY keyless Baidu path (the official baidu engine needs BAIDU_API_KEY); visits the SERP in your logged-in browser and reads container [mu] (real-machine 10/11, zero redirect shells); needs dsh-browser-cdp >=1.15.0; in the default fallback chain; price: free" },
  // 0.41.4（改动 3c）：Bing 浏览器接续档。**不是**普通可选引擎——它只在 bing 的 HTTP 路径
  // 撞上服务端降级（返回 10 条无关页）时被自动接续一次。故面板说明必须写清这一点，
  // 否则用户会以为可以手动点它。
  { id: "bing_browser", label: "Bing · 浏览器档（接续）", badge: "FREE", link: "https://cn.bing.com", price: "免费", noteZh: "免费可用：是；无需 key；**接续档**——只在 bing 的 HTTP 路径返回降级结果（10 条无关页，如搜 exit 却给词典页）时自动接上，用带 JS+cookie 的浏览器重取同一查询；不进 auto 链、不进默认回退链（不会无预期开窗）；真机取证 10/10 行、h2/h2 a/.b_caption p 各 10/10；需装 dsh-browser-cdp；价格：免费", noteEn: "Free: yes; no key; a CONTINUATION tier - it only kicks in automatically when the plain-HTTP bing path returns a degraded SERP (10 unrelated rows, e.g. an exit-code query yielding dictionary pages), re-running the same query in the JS+cookie browser; it is NOT in the auto chain or the default fallback chain (so it never opens a window unprompted); real-machine capture: 10/10 rows, h2/h2 a/.b_caption p each 10/10; needs dsh-browser-cdp; price: free" },
  { id: "so360_browser", label: "360 搜索 · 浏览器档", badge: "FREE", link: "https://www.so.com", price: "免费", noteZh: "免费可用：是；无需 key；360 HTTP 直连已稳定免 key，本项属冗余通道——**仅显式点名时运行**（不进自动回退链，避免多花一次真浏览器加载）；价格：免费", noteEn: "Free: yes; no key; 360 already works keyless over plain HTTP, so this is a redundant channel - explicit selection only (kept out of the auto chain to avoid an extra real-browser load); price: free" },
  { id: "sogou_browser", label: "搜狗 · 浏览器档", badge: "FREE", link: "https://www.sogou.com", price: "免费", noteZh: "免费可用：是；无需 key；⚠️ **真机 4/4 次触发图片点选验证码**，需先在浏览器里人工过一次（之后 cookie 可复用 2-3 次）；**仅显式点名时运行**，自动调用只会制造失败；价格：免费", noteEn: "Free: yes; no key; WARNING: triggered an image point-select CAPTCHA in 4/4 real-machine runs - solve it once in the browser first (the cookie then holds for 2-3 searches); explicit selection only, auto-calling it just produces failures; price: free" },
  // 0.23.0 rc.5/rc.8/rc.9/rc.11 新增的外网浏览器档（host ALL_ENGINES 早已注册，客户端表补齐）。
  { id: "google_browser", label: "Google · 浏览器档", badge: "FREE", link: "https://www.google.com", price: "免费", noteZh: "免费可用：是；无需 key；外网档，走 udm=14 Web 结果页（最轻、验证码率最低）；默认**无头**（撞墙报错不弹窗），需要人眼过验证码时在代理面板把窗口形态切成有头；**仅显式点名时运行**；需装 dsh-browser-cdp ≥1.22.0；价格：免费", noteEn: "Free: yes; no key; offshore tier using udm=14 web results (lightest, lowest captcha rate); **headless by default** (reports bot-wall instead of popping a window) - switch window mode to headed in the proxy panel when you need to solve a captcha; explicit selection only; needs dsh-browser-cdp >=1.22.0; price: free" },
  { id: "google_hk_browser", label: "Google HK · 浏览器档", badge: "FREE", link: "https://www.google.com.hk", price: "免费", noteZh: "免费可用：是；无需 key；外网档，走 udm=14 Web 结果页；与 Google（.com）的区别是**明确要 HK 落点**——不预热时 .com 会被 302 到 .com.hk，两者其实同源，本引擎是「就要 HK」的显式意图；默认无头（撞墙报错不弹窗），需要人眼过验证码时在代理面板切成有头；**仅显式点名时运行**；需装 dsh-browser-cdp ≥1.22.0；价格：免费", noteEn: "Free: yes; no key; offshore tier using udm=14 web results; differs from Google(.com) by explicitly targeting the HK landing - without warmup .com gets 302d to .com.hk so they overlap; this engine is the explicit give-me-HK intent; headless by default (reports bot-wall instead of popping a window) - switch to headed in the proxy panel to solve a captcha; explicit selection only; needs dsh-browser-cdp >=1.22.0; price: free" },
  { id: "yandex_browser", label: "Yandex · 浏览器档", badge: "FREE", link: "https://yandex.com", price: "免费", noteZh: "免费可用：是；无需 key；外网档，**有头 + 代理**（无头必撞 SmartCaptcha）；**仅显式点名时运行**；需装 dsh-browser-cdp ≥1.15.0；价格：免费", noteEn: "Free: yes; no key; offshore tier - headed + proxy required (headless hits SmartCaptcha); explicit selection only; needs dsh-browser-cdp >=1.15.0; price: free" },
  { id: "mojeek_browser", label: "Mojeek · 浏览器档", badge: "FREE", link: "https://www.mojeek.com", price: "免费", noteZh: "免费可用：是；无需 key；外网档，**有头 + 代理**；真机 10/10（人工过一次验证码后）；**仅显式点名时运行**；需装 dsh-browser-cdp ≥1.15.0；价格：免费", noteEn: "Free: yes; no key; offshore tier - headed + proxy; real-machine 10/10 after solving one CAPTCHA manually; explicit selection only; needs dsh-browser-cdp >=1.15.0; price: free" },
  { id: "ecosia_browser", label: "Ecosia · 浏览器档", badge: "FREE", link: "https://www.ecosia.org", price: "免费", noteZh: "免费可用：是；无需 key；外网档，**有头 + 代理**；真机 10/10（人工过一次验证码后）；**仅显式点名时运行**；需装 dsh-browser-cdp ≥1.15.0；价格：免费", noteEn: "Free: yes; no key; offshore tier - headed + proxy; real-machine 10/10 after solving one CAPTCHA manually; explicit selection only; needs dsh-browser-cdp >=1.15.0; price: free" },
  { id: "brave_browser", label: "Brave Search · 浏览器档", badge: "FREE", link: "https://search.brave.com", price: "免费", noteZh: "免费可用：是；无需 key；外网档，**有头 + 代理**；⚠️ 主结果 href 是 /go/v1 跟踪壳，仅 result-cluster 卡带真链；**仅显式点名时运行**；需装 dsh-browser-cdp ≥1.15.0；价格：免费", noteEn: "Free: yes; no key; offshore tier - headed + proxy; WARNING: main result hrefs are /go/v1 redirect shells, only result-cluster cards carry real links; explicit selection only; needs dsh-browser-cdp >=1.15.0; price: free" },
  { id: "exa", label: "Exa", badge: "FREE", link: "https://dashboard.exa.ai/api-keys", price: "免key·$10/月", noteZh: "免费可用：是；无 key：MCP 匿名免费；配 key：约 $10/月额度（~1400 次）；价格：超额按量", noteEn: "Free: yes; no-key: anonymous MCP; with-key: ~$10/mo (~1,400 searches); price: pay-as-you-go beyond" },
  { id: "tavily", label: "Tavily", badge: "FREE", link: "https://app.tavily.com/home", price: "免key·1k/月", noteZh: "免费可用：是；无 key：keyless 匿名免费；配 key：约 1000 credits/月；价格：超额按量", noteEn: "Free: yes; no-key: keyless anonymous; with-key: ~1,000 credits/mo; price: pay-as-you-go beyond" },
  { id: "keenable", label: "Keenable", badge: "FREE", link: "https://keenable.ai/login", price: "免key", noteZh: "免费可用：是；无 key：公开 MCP 匿名；配 key：更高额度、按组织限流；价格：免费额度", noteEn: "Free: yes; no-key: public MCP anonymous; with-key: higher quota; price: free tier" },
  { id: "firecrawl", label: "Firecrawl", badge: "FREE", link: "https://www.firecrawl.dev", price: "免key·1k/月", noteZh: "免费可用：是；无 key：官方免 key 约 1000/月；配 key：提升限额；价格：超额按量", noteEn: "Free: yes; no-key: official keyless ~1,000/mo; with-key: higher limits; price: pay-as-you-go beyond" },
  { id: "parallel", label: "Parallel", badge: "FREE", link: "https://platform.parallel.ai", price: "免key", noteZh: "免费可用：是；无 key：官方 MCP 匿名额度；配 key：精确时间过滤+提额；价格：超额按量", noteEn: "Free: yes; no-key: official MCP anonymous; with-key: precise time filter + quota; price: pay-as-you-go beyond" },
  { id: "perplexity", label: "Perplexity", badge: "API KEY", link: "https://www.perplexity.ai/settings/api", price: "按量", noteZh: "免费可用：否；无 key：不可用；配 key：必需 PERPLEXITY_API_KEY；价格：按 token 计费", noteEn: "Free: no; no-key: unavailable; with-key: PERPLEXITY_API_KEY required; price: token-billed" },
  { id: "serpbase", label: "SerpBase · Google", badge: "API KEY", link: "https://serpbase.dev", price: "送100次", noteZh: "免费可用：注册送；无 key：不可用；配 key：注册送 100 次；价格：超额按量", noteEn: "Free: signup 100; no-key: unavailable; with-key: 100 free calls; price: pay-as-you-go beyond" },
  { id: "serply", label: "Serply · Google", badge: "API KEY", link: "https://serply.io", price: "2500/月", noteZh: "免费可用：新账户送；无 key：不可用；配 key：30 天内 2500 次免费；价格：超额按量", noteEn: "Free: new-account 2,500/30d; no-key: unavailable; with-key: 2,500 free in 30 days; price: beyond that" },
  { id: "deepseek-tools", label: "DeepSeek Tools · 直连", badge: "API KEY", link: "https://platform.deepseek.com/api_keys", price: "≈5厘/次", noteZh: "免费可用：否；无 key：不可用；配 key：与 DeepSeek Official 共用 DEEPSEEK_API_KEY；价格：按次计费 ≈5厘/次；直连 /v1/tools/search 无模型轮次，同 query 实测 ~0.3s（official 约 5-6s）", noteEn: "Free: no; no-key: unavailable; with-key: shares DEEPSEEK_API_KEY with DeepSeek Official; price: per-call ≈¥0.005; hits /v1/tools/search directly with no model turns — ~0.3s vs ~5-6s for official on the same query" },
  { id: "deepseek-image", label: "DeepSeek Image · 直连", badge: "API KEY", link: "https://platform.deepseek.com/api_keys", price: "≈5厘/次", noteZh: "免费可用：否；无 key：不可用；配 key：DEEPSEEK_API_KEY（与 DeepSeek Tools/Official 共用）；价格：按次计费 ≈5厘/次（$0.75/1000 次成功请求）；**显式专用**：不进自动回退与默认图槽；支持文搜图 text_to_image 与图搜图 image_to_image（URL/base64 + 可选 query/region）；返回的图片链为 7 天临时链接", noteEn: "Free: no; no-key: unavailable; with-key: DEEPSEEK_API_KEY (shared with DeepSeek Tools/Official); price: per-call ≈¥0.005 ($0.75 per 1,000 successful requests); explicit selection only (not in auto fallback or the default image slot); supports text_to_image and image_to_image (URL/base64 + optional query/region); returned image URLs are temporary links valid for 7 days" },
  { id: "deepseek-official", label: "DeepSeek Official", badge: "API KEY", link: "https://platform.deepseek.com/api_keys", price: "≈5厘/次", noteZh: "免费可用：否；无 key：不可用；配 key：必需 DEEPSEEK_API_KEY；价格（2026-10 官方）：Search $0.75/千次成功请求 ≈ 单次 5 厘；经 DSH 宿主的服务端工具调用 2026-11-01 前免费", noteEn: "Free: no; no-key: unavailable; with-key: DEEPSEEK_API_KEY; price (2026-10 official): Search $0.75 per 1,000 successful requests ≈ ¥0.005 per request; server-side tool calls via the DSH harness are free until 2026-11-01" },
  { id: "you", label: "You.com", badge: "API KEY", link: "https://you.com/platform/api-keys", price: "注册送额", noteZh: "免费可用：注册送；无 key：不可用；配 key：注册即送免费额度；价格：超额按量", noteEn: "Free: signup quota; no-key: unavailable; with-key: free on signup; price: pay-as-you-go beyond" },
  { id: "baidu", label: "Baidu · 百度千帆", badge: "API KEY", link: "https://console.bce.baidu.com/qianfan", price: "50次/日", noteZh: "免费可用：每日赠；无 key：不可用；配 key：每日赠 50 次；价格：超额后付费", noteEn: "Free: 50/day; no-key: unavailable; with-key: 50 free/day; price: post-pay beyond" },
  { id: "kimi", label: "Kimi · Moonshot", badge: "API KEY", link: "https://platform.moonshot.cn", price: "~¥0.01/次", noteZh: "免费可用：否；无 key：不可用；配 key：必需 MOONSHOT_API_KEY；价格：basic 约 ¥0.01/次", noteEn: "Free: no; no-key: unavailable; with-key: MOONSHOT_API_KEY; price: ~¥0.01/query" },
  { id: "aliyun", label: "Aliyun · 百炼", badge: "API KEY", link: "https://bailian.console.aliyun.com", price: "~¥0.03/次", noteZh: "免费可用：新用户送；无 key：不可用；配 key：新用户 200 次免费包；价格：约 ¥0.03/次", noteEn: "Free: 200 for new users; no-key: unavailable; with-key: DASHSCOPE_API_KEY; price: ~¥0.03/query" },
  { id: "doubao", label: "Doubao · 豆包搜索", badge: "API KEY", link: "https://console.volcengine.com/search-infinity/web-search", price: "500次/月", noteZh: "免费可用：每月送；无 key：不可用；配 key：每月 500 次免费；价格：超出按量", noteEn: "Free: 500/mo; no-key: unavailable; with-key: 500 free/month; price: pay-as-you-go beyond" },
  { id: "zhihu_global", label: "Zhihu · 知乎全网", badge: "API KEY", link: "https://developer.zhihu.com", price: "按量", noteZh: "免费可用：否；无 key：不可用；配 key：必需 ZHIHU_API_KEY（开放平台）；价格：按量，支持时间过滤", noteEn: "Free: no; no-key: unavailable; with-key: ZHIHU_API_KEY; price: per-use, supports time filter" },
  { id: "zhihu_site", label: "Zhihu · 知乎站内", badge: "API KEY", link: "https://developer.zhihu.com", price: "按量", noteZh: "免费可用：否；无 key：不可用；配 key：必需 ZHIHU_API_KEY；价格：按量，不支持时间过滤", noteEn: "Free: no; no-key: unavailable; with-key: ZHIHU_API_KEY; price: per-use, no time filter" },
  { id: "zhipu", label: "Zhipu · 智谱", badge: "API KEY", link: "https://bigmodel.cn/usercenter/proj-mgmt/apikeys", price: "¥0.03/次", noteZh: "免费可用：否；无 key：不可用；配 key：普通平台 ZHIPU_API_KEY（非 Coding Plan）；价格：search_pro 约 0.03 元/次（std 0.01 / sogou·quark 0.05）", noteEn: "Free: no; no-key: unavailable; with-key: platform ZHIPU_API_KEY (not Coding Plan); price: search_pro ~¥0.03 (std 0.01 / sogou·quark 0.05)" },
  { id: "bocha", label: "Bocha · 博查", badge: "API KEY", link: "https://open.bochaai.com", price: "¥0.036/次", noteZh: "免费可用：注册送；无 key：不可用；配 key：BOCHA_API_KEY，注册送额度；价格：约 0.036 元/次（DeepSeek 官方供应方，中文强）", noteEn: "Free: signup quota; no-key: unavailable; with-key: BOCHA_API_KEY; price: ~¥0.036/search (DeepSeek's official vendor, strong Chinese)" },
  { id: "metaso", label: "Metaso · 秘塔", badge: "API KEY", link: "https://metaso.cn", price: "¥0.03/次", noteZh: "免费可用：注册送；无 key：不可用；配 key：METASO_API_KEY(mk-)，注册送 5000 点；价格：约 0.03 元/query；支持网页/学术/文库多模态", noteEn: "Free: 5,000 on signup; no-key: unavailable; with-key: METASO_API_KEY(mk-); price: ~¥0.03/query; web/academic/docs" },
  { id: "openai", label: "OpenAI · 内置搜索", badge: "API KEY", link: "https://platform.openai.com/api-keys", price: "按次", noteZh: "免费可用：否；无 key：不可用；配 key：OPENAI_API_KEY；价格：模型内置 web_search 按次计费，仅显式选用", noteEn: "Free: no; no-key: unavailable; with-key: OPENAI_API_KEY; price: built-in web_search per-call, explicit use only" },
  { id: "gemini", label: "Gemini · 内置搜索", badge: "API KEY", link: "https://aistudio.google.com/apikey", price: "按次", noteZh: "免费可用：否；无 key：不可用；配 key：GEMINI_API_KEY / GOOGLE_API_KEY；价格：Google Search grounding 按次计费，仅显式选用", noteEn: "Free: no; no-key: unavailable; with-key: GEMINI/GOOGLE_API_KEY; price: Google Search grounding per-call, explicit use only" },
  { id: "claude", label: "Claude · 内置搜索", badge: "API KEY", link: "https://console.anthropic.com/settings/keys", price: "按次", noteZh: "免费可用：否；无 key：不可用；配 key：ANTHROPIC_API_KEY；价格：服务端 web_search 按次计费，仅显式选用", noteEn: "Free: no; no-key: unavailable; with-key: ANTHROPIC_API_KEY; price: server-side web_search per-call, explicit use only" },
  { id: "grok", label: "Grok · X 搜索", badge: "API KEY", link: "https://console.x.ai", price: "按次", noteZh: "免费可用：否；无 key：不可用；配 key：XAI_API_KEY；价格：xAI Responses API + x_search，按 token+工具次数计费，仅显式选用（X/Twitter）", noteEn: "Free: no; no-key: unavailable; with-key: XAI_API_KEY; price: xAI Responses + x_search, token+tool billed, explicit use only (X/Twitter)" },
  // 0.25.0-0.38.0 阶梯：14 个新引擎（客户端表必须与 host ALL_ENGINES 集合相等）
  { id: "degoog", label: "Degoog · 自建聚合", badge: "FREE", link: "https://github.com/degoog-org/degoog", price: "自建", noteZh: "免费可用：自建实例后可用；无 key：不需要（自带实例池）；配 key：无；价格：自建服务器成本", noteEn: "Free: self-hosted; no-key: yes (instance pool); with-key: N/A; price: your own server" },
  { id: "brave_api", label: "Brave Search · API", badge: "API KEY", link: "https://api.search.brave.com", price: "$5/千次", noteZh: "免费可用：freemium；无 key：不可用；配 key：BRAVE_API_KEY（$5/1000 次）；价格：按量", noteEn: "Free: freemium; no-key: unavailable; with-key: BRAVE_API_KEY ($5/1,000 calls); price: pay-as-you-go" },
  { id: "serper", label: "Serper · Google", badge: "API KEY", link: "https://serper.dev", price: "送额度", noteZh: "免费可用：注册送；无 key：不可用；配 key：SERPER_API_KEY；价格：超额按量", noteEn: "Free: signup quota; no-key: unavailable; with-key: SERPER_API_KEY; price: beyond quota" },
  { id: "outcrawl", label: "Outcrawl", badge: "API KEY", link: "https://outcrawl.ai", price: "按量", noteZh: "免费可用：否；无 key：不可用；配 key：OUTCRAWL_API_KEY；价格：按量（无时间过滤）", noteEn: "Free: no; no-key: unavailable; with-key: OUTCRAWL_API_KEY; price: pay-as-you-go (no time filter)" },
  { id: "google", label: "Google · CSE", badge: "API KEY", link: "https://console.cloud.google.com/apis/credentials", price: "100次/日", noteZh: "免费可用：100 次/日；无 key：不可用；配 key：GOOGLE_CSE_API_KEY + googleCseId（cx）；价格：$5/1000 次", noteEn: "Free: 100/day; no-key: unavailable; with-key: GOOGLE_CSE_API_KEY + googleCseId (cx); price: $5/1,000 calls" },
  { id: "yandex_api", label: "Yandex · Search API", badge: "API KEY", link: "https://cloud.yandex.com", price: "按量", noteZh: "免费可用：否；无 key：不可用；配 key：YANDEX_API_KEY + yandexFolderId；**仅显式点名时运行**；价格：按量", noteEn: "Free: no; no-key: unavailable; with-key: YANDEX_API_KEY + yandexFolderId; explicit selection only; price: pay-as-you-go" },
  { id: "yuanbao", label: "腾讯元宝 · WSA", badge: "API KEY", link: "https://cloud.tencent.com/product/wsa", price: "按量", noteZh: "免费可用：否；无 key：不可用；配 key：YUANBAO_API_KEY；国内直连（不走代理）；**仅显式点名时运行**", noteEn: "Free: no; no-key: unavailable; with-key: YUANBAO_API_KEY; CN direct egress; explicit selection only" },
  { id: "specstream", label: "Specstream", badge: "API KEY", link: "https://specstream.ai", price: "按量", noteZh: "免费可用：否；无 key：不可用；配 key：SPECSTREAM_API_KEY；**仅显式点名时运行**；无时间过滤", noteEn: "Free: no; no-key: unavailable; with-key: SPECSTREAM_API_KEY; explicit selection only; no time filter" },
  { id: "tapline", label: "Tapline · Brave", badge: "API KEY", link: "https://tapline.sh", price: "按量", noteZh: "免费可用：否；无 key：不可用；配 key：TAPLINE_API_KEY；**仅显式点名时运行**；时间用 freshness", noteEn: "Free: no; no-key: unavailable; with-key: TAPLINE_API_KEY; explicit selection only; freshness time filter" },
  { id: "tinyfish", label: "TinyFish", badge: "API KEY", link: "https://tinyfish.ai", price: "按量", noteZh: "免费可用：否；无 key：不可用；配 key：TINYFISH_API_KEY；时间用 after_date", noteEn: "Free: no; no-key: unavailable; with-key: TINYFISH_API_KEY; after_date time filter" },
  { id: "jina", label: "Jina · Reader", badge: "API KEY", link: "https://jina.ai/reader", price: "freemium", noteZh: "免费可用：有免费额度；无 key：不可用；配 key：JINA_API_KEY；无时间过滤", noteEn: "Free: free tier; no-key: unavailable; with-key: JINA_API_KEY; no time filter" },
  { id: "wechat", label: "微信 · 搜狗", badge: "FREE", link: "https://weixin.sogou.com", price: "免费", noteZh: "免费可用：是；无需 key；国内直连；⚠️ /link 签名链单次有效、偶发验证码；**默认关闭**，需手动启用", noteEn: "Free: yes; no key; CN direct; /link signatures are single-use and CAPTCHAs are common; **disabled by default**" },
  { id: "toutiao", label: "头条 · 搜索", badge: "FREE", link: "https://so.toutiao.com", price: "免费", noteZh: "免费可用：是；无需 key；国内直连；JSON island 抽取；**默认关闭**，需手动启用", noteEn: "Free: yes; no key; CN direct; JSON-island extraction; **disabled by default**" },
  { id: "agy", label: "agy · 反重力 CLI", badge: "CLI", link: null, price: "本地", noteZh: "免费可用：是（本机 CLI）；无 key：不需要；配 key：暂无 API key 通道；**不进自动链**，未装 CLI 时自动跳过", noteEn: "Free: yes (local CLI); no-key: yes; with-key: no API-key channel yet; not in the auto chain; skipped when the CLI is missing" },
  // 0.40.0 · 外源对齐 8 档（free-search-mcp engines-serp）
  { id: "yahoo", label: "Yahoo · Search", badge: "FREE", link: "https://search.yahoo.com", price: "免费", noteZh: "免费可用：是；无需 key；外网档（默认走代理）；结果链接是 /RU= 跳转壳，已解析成真链；**仅显式点名**", noteEn: "Free: yes; no key; global egress (proxy by default); /RU= redirect shells are resolved to real links; explicit selection only" },
  { id: "yahoojp", label: "Yahoo! JAPAN", badge: "FREE", link: "https://search.yahoo.co.jp", price: "免费", noteZh: "免费可用：是；无需 key；外网档；Google 索引的日本前台；时间档 vd=d|w|m1|y；**仅显式点名**", noteEn: "Free: yes; no key; global egress; Google index via Yahoo! JAPAN; time filter vd=d|w|m1|y; explicit selection only" },
  { id: "seznam", label: "Seznam · 捷克", badge: "FREE", link: "https://search.seznam.cz", price: "免费", noteZh: "免费可用：是；无需 key；外网档；结果在页面内嵌 JSON（renderer-state-data）；捷克语强、英语可用；**仅显式点名**", noteEn: "Free: yes; no key; global egress; hits live in the inlined renderer-state-data JSON; strong on Czech; explicit selection only" },
  { id: "naver", label: "Naver · 韩国", badge: "FREE", link: "https://search.naver.com", price: "免费", noteZh: "免费可用：是；无需 key；外网档；韩语首选，跳过 UGC/广告位；**仅显式点名**", noteEn: "Free: yes; no key; global egress; best for Korean, skips UGC/ads; explicit selection only" },
  { id: "daum", label: "Daum · 韩国", badge: "FREE", link: "https://search.daum.net", price: "免费", noteZh: "免费可用：是；无需 key；外网档；cubic 卡片抽取 + 经典列表兜底；**仅显式点名**", noteEn: "Free: yes; no key; global egress; cubic-card extraction with classic-list fallback; explicit selection only" },
  { id: "bilibili", label: "哔哩哔哩 · 视频", badge: "FREE", link: "https://www.bilibili.com", price: "免费", noteZh: "免费可用：是；无需 key；国内直连；只取视频结果组（标题/简介/发布日期）；**视频档**", noteEn: "Free: yes; no key; CN direct; video group only (title/description/date); video vertical" },
  { id: "googlenews", label: "Google News · RSS", badge: "FREE", link: "https://news.google.com", price: "免费", noteZh: "免费可用：是；无需 key；外网档；RSS，时间档拼进查询（when:）；**新闻档 · 仅显式点名**", noteEn: "Free: yes; no key; global egress; RSS, time filter via when:; news vertical, explicit selection only" },
  { id: "mwmbl", label: "Mwmbl · 小网站索引", badge: "FREE", link: "https://mwmbl.org", price: "免费", noteZh: "免费可用：是；无需 key；开源非营利小网站索引，rps 1.0；**不进自动链**", noteEn: "Free: yes; no key; open-source non-profit small-web index, rps 1.0; not in the auto chain" },
  // 0.40.0 · 垂直档
  { id: "sogou-video", label: "搜狗 · 视频", badge: "FREE", link: "https://v.sogou.com", price: "免费", noteZh: "免费可用：是；无需 key；国内直连；原始 HTML 即含视频卡，/vc/np 小写 base32 解出真链；**视频档 · 仅显式点名**", noteEn: "Free: yes; no key; CN direct; raw HTML carries the video cards, /vc/np lowercase base32 decodes to real links; video vertical, explicit selection only" },
  // 0.40.0 · Phase 3b：wiki/dev 槽
  { id: "wikipedia", label: "维基百科 · wiki", badge: "FREE", link: "https://zh.wikipedia.org", price: "免费", noteZh: "免费可用：是；无需 key；需代理（直连被境）；list=search API，自定义 UA；**wiki 槽 · 仅显式点名**", noteEn: "Free: yes; no key; needs proxy (direct blocked); list=search API with custom UA; wiki slot, explicit selection only" },
  { id: "stackoverflow", label: "Stack Overflow · 开发者", badge: "FREE", link: "https://stackoverflow.com", price: "免费", noteZh: "免费可用：是；无需 key；api.stackexchange 直连；配额在 body；与 platform_search 同 URL 去重；**dev 槽 · 仅显式点名**", noteEn: "Free: yes; no key; api.stackexchange direct; quota in body; deduped with platform_search by URL; dev slot, explicit selection only" },
  { id: "csdn", label: "CSDN · 开发者", badge: "FREE", link: "https://so.csdn.net", price: "免费", noteZh: "免费可用：是；无需 key；国内直连；走 JSON API（页面是 SPA 壳）；剥追踪参；**dev 槽 · 仅显式点名**", noteEn: "Free: yes; no key; CN direct; JSON API (page is an SPA shell); tracking params stripped; dev slot, explicit selection only" },
  { id: "so_51cto", label: "51CTO · 开发者", badge: "FREE", link: "https://so.51cto.com", price: "免费", noteZh: "仅登记（blocked）：so.51cto.com 反爬壳（_0x + EO_Bot_Ssid），不发请求；**dev 槽 · 仅显式点名**", noteEn: "Registered only (blocked): so.51cto.com anti-bot shell (_0x + EO_Bot_Ssid), no request; dev slot, explicit selection only" },
  // 0.41.85（2026-12-21 真机复验解锁）：国内浏览器垂直档（E1）。仅显式点名，走 dsh-browser-cdp 浏览器档。
  { id: "baidu_news_browser", label: "百度资讯 · 浏览器档", badge: "FREE", link: "https://www.baidu.com", price: "免费", noteZh: "免费可用：是；无需 key；百度资讯垂直（浏览器档）；2026-12-21 真机 10 卡、标题 h3、href 直链；**news 槽 · 仅显式点名**", noteEn: "Free: yes; no key; Baidu News vertical (browser tier); 2026-12-21 real capture: 10 cards, h3 titles, direct hrefs; news slot, explicit selection only" },
  { id: "baidu_baike_browser", label: "百度百科 · 浏览器档", badge: "FREE", link: "https://baike.baidu.com", price: "免费", noteZh: "免费可用：是；无需 key；百度百科词条搜索（浏览器档）；2026-12-21 真机 10 张词条卡（a.result-title + .result-content）；**baike 槽 · 仅显式点名**", noteEn: "Free: yes; no key; Baidu Baike entry search (browser tier); 2026-12-21 real capture: 10 lemma cards (a.result-title + .result-content); baike slot, explicit selection only" },
  { id: "baidu_image_browser", label: "百度图片 · 浏览器档", badge: "FREE", link: "https://image.baidu.com", price: "免费", noteZh: "免费可用：是；无需 key；百度图片（浏览器档）；2026-12-21 真机 30 cell / 20 图带 alt；url 取 detail href 的 fromurl（源页）→ objurl 兜底；**image 槽 · 仅显式点名**", noteEn: "Free: yes; no key; Baidu Images (browser tier); 2026-12-21 real capture: 30 cells / 20 with alt; url = fromurl (source page) from the detail href, objurl fallback; image slot, explicit selection only" },
  { id: "baidu_video_browser", label: "百度视频 · 浏览器档", badge: "FREE", link: "https://www.baidu.com", price: "免费", noteZh: "免费可用：是；无需 key；百度视频（浏览器档）；2026-12-21 真机 10 卡（div.video_list.video_short）；href 是 baidu.com/link 壳 → 逐条解析真链（默认 10 条）；**video 槽 · 仅显式点名**", noteEn: "Free: yes; no key; Baidu Video (browser tier); 2026-12-21 real capture: 10 cards (div.video_list.video_short); hrefs are baidu.com/link shells -> resolved one by one (default 10); video slot, explicit selection only" },
  { id: "sogou_news_browser", label: "搜狗资讯 · 浏览器档", badge: "FREE", link: "https://www.sogou.com", price: "免费", noteZh: "免费可用：是；无需 key；搜狗资讯 zixun 入口（浏览器档）；2026-12-21 ego-lite 真机 9 卡（li.result-card-wrap / .news-title）；⚠️ 新 Chrome profile 可能被 302 到 /captcha 需人工过验证；**news 槽 · 仅显式点名**", noteEn: "Free: yes; no key; Sogou News zixun entry (browser tier); 2026-12-21 ego-lite real capture: 9 cards (li.result-card-wrap / .news-title); a fresh Chrome profile may still 302 to /captcha and need a human pass; news slot, explicit selection only" },
  { id: "so360_video_browser", label: "360 视频 · 浏览器档", badge: "FREE", link: "https://tv.360kan.com", price: "免费", noteZh: "免费可用：是；无需 key；360 视频真入口 tv.360kan.com/s?q=（不是 so.com src=video）；2026-12-21 真机 20 张 a.v-item 视频卡（标题/时长/来源·日期）；**video 槽 · 仅显式点名**", noteEn: "Free: yes; no key; 360 Video real entry tv.360kan.com/s?q= (not so.com src=video); 2026-12-21 real capture: 20 a.v-item video cards (title/duration/source/date); video slot, explicit selection only" },
  // 0.41.88（task_4.11 · 2026-12-21 二轮 ego 代理出口实测）：谷歌视频 / 短视频垂直浏览器档（E1-ready）。仅显式点名或 slot+network 选择；需外部代理出口。
  { id: "google_video_browser", label: "谷歌视频 · 浏览器档", badge: "FREE", link: "https://www.google.com", price: "免费", noteZh: "免费可用：是；无需 key；谷歌视频 udm=vids（浏览器档）；2026-12-21 二轮 ego 代理出口实测 10 张 h3 卡，真链在卡片 data-curl/data-surl；⚠️ 需外部代理出口（network=global），直连常被判 /sorry；**video 槽 · 仅显式点名**", noteEn: "Free: yes; no key; Google Video udm=vids (browser tier); 2026-12-21 second-round ego proxy capture: 10 h3 cards with real links in card data-curl/data-surl; needs an external proxy egress (network=global); video slot, explicit selection only" },
  { id: "google_shorts_browser", label: "谷歌短视频 · 浏览器档", badge: "FREE", link: "https://www.google.com", price: "免费", noteZh: "免费可用：是；无需 key；谷歌短视频 udm=39（浏览器档）；2026-12-21 二轮 ego 代理出口实测 9 张 Shorts 卡 div.WVV5ke[data-vid]，真链 youtube.com/shorts/<vid>；⚠️ 需外部代理出口（network=global）；**shorts 槽 · 仅显式点名**", noteEn: "Free: yes; no key; Google Shorts udm=39 (browser tier); 2026-12-21 second-round ego proxy capture: 9 Shorts cards div.WVV5ke[data-vid], real links youtube.com/shorts/<vid>; needs an external proxy egress (network=global); shorts slot, explicit selection only" },
  // 0.41.89（2026-12-21 真机落盘 udm=2）：谷歌图片垂直浏览器档（E1）。仅显式点名或 slot+network 选择；需外部代理出口。
  { id: "google_image_browser", label: "谷歌图片 · 浏览器档", badge: "FREE", link: "https://www.google.com", price: "免费", noteZh: "免费可用：是；无需 key；谷歌图片 udm=2（浏览器档）；2026-12-21 真机落盘 100 张 div.vEWxFf，源页 = data-lpage（100/100 绝对 URL、0 个 google 域）、标题 img.HsbbGb[alt]；a[href] 是 /goto 壳不取；⚠️ 需外部代理出口（network=global），直连/频繁抓取会被判 /sorry；**image 槽 · 仅显式点名**", noteEn: "Free: yes; no key; Google Images udm=2 (browser tier); 2026-12-21 live capture: 100 div.vEWxFf cards; source page = data-lpage (100/100 absolute, 0 google hosts), title img.HsbbGb[alt]; a[href] is a /goto shell and is not used; needs a proxy egress (network=global): direct or repeated fetches hit /sorry; image slot, explicit selection only" },
  // 0.41.90（2026-12-21 真机落盘 tbm=nws）：谷歌资讯垂直浏览器档（E1）。仅显式点名或 slot+network 选择；需外部代理出口；真链靠 resolveLinks 跟随 /goto 壳。  { id: "google_news_browser", label: "谷歌资讯 · 浏览器档", badge: "FREE", link: "https://www.google.com", price: "免费", noteZh: "免费可用：是；无需 key；谷歌资讯 tbm=nws（浏览器档）；2026-12-21 真机落盘 10 张结果卡（div[data-news-cluster-id][data-news-doc-id] + a.aJWbwf），来源 div.MgUUmf、标题 div.n0jPhd、摘要 div.UqSP2b；href 是 /goto?url=… 不透明壳，真链由 resolveLinks 逐条跟随换真链（默认 5 条，解不出即丢、不交壳）；⚠️ 需外部代理出口（network=global）；**news 槽 · 仅显式点名**", noteEn: "Free: yes; no key; Google News tbm=nws (browser tier); 2026-12-21 live capture: 10 result cards (div[data-news-cluster-id][data-news-doc-id] + a.aJWbwf), source div.MgUUmf, title div.n0jPhd, excerpt div.UqSP2b; href is an opaque /goto?url= shell, real URLs come from resolveLinks (default 5, unresolved rows dropped, never the shell); needs a proxy egress (network=global); news slot, explicit selection only" },
];
export const ENGINE_IDS = ENGINES.filter((engine) => engine.id !== "auto" && engine.id !== "multi").map((engine) => engine.id);
export const DEFAULT_FALLBACK_ORDER = ["exa", "tavily", "keenable", "firecrawl", "parallel", "perplexity", "serpbase", "serply", "deepseek-tools", "deepseek-official", "you", "baidu", "kimi", "aliyun", "doubao", "zhipu", "bocha", "metaso", "zhihu_global", "zhihu_site", "bing", "anysearch", "ddg", "ddg-lite", "searxng"];
// SearXNG 公网池展示用(host 端 SEARXNG_INSTANCES 的镜像;探测 public 态时直接探这组)
export const SEARXNG_PUBLIC_POOL = ["https://opnxng.com", "https://priv.au", "https://searx.be", "https://searx.tiekoetter.com", "https://search.inetol.net", "https://paulgo.io"];
export const normalizeFallbackOrder = (value) => {
  const configured = Array.isArray(value) ? value.filter((id) => ENGINE_IDS.includes(id)) : [];
  return [...new Set([...configured, ...DEFAULT_FALLBACK_ORDER, ...ENGINE_IDS])];
};
// 桥响应安全解析：非 2xx 或响应体非 JSON（如宿主对未注册路由返回纯文本 "not found"）
// 时返回结构化 {ok:false, message}，而不是让 response.json() 抛 SyntaxError 把崩溃串直接暴露给用户。
async function bridgeJson(response, label) {
  const text = await response.text();
  let parsed = null;
  try { parsed = text ? JSON.parse(text) : null; } catch { parsed = null; }
  if (!response.ok) {
    const msg = parsed && parsed.message ? String(parsed.message) : (label + " HTTP " + response.status + (text ? ": " + text.slice(0, 80) : ""));
    return { ok: false, code: "bridge-http", message: msg };
  }
  if (parsed === null) return { ok: false, code: "bridge-bad-json", message: label + " 返回的不是 JSON（桥可能未挂载）" };
  return parsed;
}

export async function bridgeDescribe() {
  const response = await fetch(`${BRIDGE_PREFIX}/describe`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{}",
  });
  return bridgeJson(response, "describe");
}

export async function bridgeMutate(payload) {
  const response = await fetch(`${BRIDGE_PREFIX}/mutate`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  return response.json();
}

export async function bridgeRawSearch(payload) {
  const response = await fetch(`${BRIDGE_PREFIX}/raw-search`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  return response.json();
}

// 0.24.0-rc.2：dsh-browser-cdp 依赖四态（body.force = 免缓存重探）
export async function bridgeBrowserDep(payload) {
  const response = await fetch(`${BRIDGE_PREFIX}/browser-dep`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload ?? {}),
  });
  return bridgeJson(response, "browser-dep");
}

export async function bridgeSearxngProbe(urls) {
  const response = await fetch(`${BRIDGE_PREFIX}/searxng-probe`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ urls }),
  });
  return response.json();
}

// 全引擎测试:原 free_search_test 工具降级后的按钮入口(空 payload=测全部启用引擎)
export async function bridgeTestEngines(payload) {
  const response = await fetch(`${BRIDGE_PREFIX}/test-engines`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload ?? {}),
  });
  return response.json();
}

// 接管状态自检结果（0.16.0）：health 三态数据源，load 后异步刷新
export async function bridgeTakeoverStatus() {
  const response = await fetch(`${BRIDGE_PREFIX}/takeover-status`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{}",
  });
  return response.json();
}

// 代理出口探测（段 5 · task 5.4）：直连 + 代理各打一组探针，回四态 verdict。
export async function bridgeProxyProbe(payload) {
  const response = await fetch(`${BRIDGE_PREFIX}/proxy-probe`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload ?? {}),
  });
  return response.json();
}

// 代理跟随（0.24.8）：只读视图——cdp 的 proxyGroup 与降级原因。
export async function bridgeProxyFollow() {
  const response = await fetch(`${BRIDGE_PREFIX}/proxy-follow`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{}",
  });
  return response.json();
}

// 实例池（段 5 · task 5.2b/5.5）：读池状态 / 把某槽升为有头。
export async function bridgePoolStatus() {
  const response = await fetch(`${BRIDGE_PREFIX}/pool-status`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{}",
  });
  return response.json();
}

export async function bridgePoolHeaded(slotKey) {
  const response = await fetch(`${BRIDGE_PREFIX}/pool-headed`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ slotKey }),
  });
  return response.json();
}

export async function bridgeCheckUpdate() {
  const response = await fetch(`${BRIDGE_PREFIX}/check-update`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{}",
  });
  return response.json();
}

export async function bridgeCredentialsStatus() {
  const response = await fetch(`${BRIDGE_PREFIX}/credentials-status`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{}",
  });
  return response.json();
}

export async function bridgeCredentialsSet(key, value) {
  const response = await fetch(`${BRIDGE_PREFIX}/credentials-set`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ key, value }),
  });
  return response.json();
}

export async function bridgeCredentialsUnset(key) {
  const response = await fetch(`${BRIDGE_PREFIX}/credentials-unset`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ key }),
  });
  return response.json();
}

// 插件页行配置的摘要文案（bundle 页每行显示；不触发 bridge 读取）
export function summaryText() {
  const primary = typeof navigator === "undefined" ? "zh" : String((navigator.languages && navigator.languages[0]) || navigator.language || "zh").toLowerCase();
  return primary.startsWith("en")
    ? "13 engines · time filtering · platform search · web_fetch"
    : "13 个搜索引擎 · 时间筛选 · 平台搜索 · web_fetch";
}

//#region guide
// 统一引导件（内联版）：真源 = mine-dsh-plugins/_tools/guide-kit/guide.tsx。
// 本插件仓内没有 src/、没有构建步骤，lib/client.js 就是手维护的源，所以这里手抄等价逻辑，
// 而不是像其余八个插件那样铺一份 guide.tsx 副本（副本会被 sync 覆盖）。
// 三条不可丢的契约：Skip 任何一步都在；跳过后写 localStorage，再进来不再弹；重启入口清标记后就地重开。
// 外壳词表：与真源 GUIDE_COPY 逐条同构的十语（认不出的语言落 en）。
// 步骤正文目前只写 zh/en，guideSteps() 的回退链保证十语下都不留空白。
export const GUIDE_NS = "union-search";
export const GUIDE_BASE_LOCALES = ["zh", "en", "ja", "ko", "fr", "de", "it", "ru", "es", "pt"];
export const GUIDE_COPY = {
  zh: {
    title: "快速上手",
    skip: "跳过引导",
    next: "下一步",
    prev: "上一步",
    done: "开始使用",
    restart: "重新查看引导",
    stepOf: (current, total) => `第 ${current} / ${total} 步`,
  },
  en: {
    title: "Quick start",
    skip: "Skip guide",
    next: "Next",
    prev: "Back",
    done: "Get started",
    restart: "Show guide again",
    stepOf: (current, total) => `Step ${current} of ${total}`,
  },
  ja: {
    title: "クイックスタート",
    skip: "ガイドをスキップ",
    next: "次へ",
    prev: "戻る",
    done: "はじめる",
    restart: "ガイドをもう一度表示",
    stepOf: (current, total) => `ステップ ${current} / ${total}`,
  },
  ko: {
    title: "빠른 시작",
    skip: "가이드 건너뛰기",
    next: "다음",
    prev: "이전",
    done: "시작하기",
    restart: "가이드 다시 보기",
    stepOf: (current, total) => `${current} / ${total} 단계`,
  },
  fr: {
    title: "Démarrage rapide",
    skip: "Ignorer le guide",
    next: "Suivant",
    prev: "Retour",
    done: "Commencer",
    restart: "Revoir le guide",
    stepOf: (current, total) => `Étape ${current} sur ${total}`,
  },
  de: {
    title: "Schnellstart",
    skip: "Anleitung überspringen",
    next: "Weiter",
    prev: "Zurück",
    done: "Loslegen",
    restart: "Anleitung erneut anzeigen",
    stepOf: (current, total) => `Schritt ${current} von ${total}`,
  },
  it: {
    title: "Avvio rapido",
    skip: "Salta la guida",
    next: "Avanti",
    prev: "Indietro",
    done: "Inizia",
    restart: "Rivedi la guida",
    stepOf: (current, total) => `Passo ${current} di ${total}`,
  },
  ru: {
    title: "Быстрый старт",
    skip: "Пропустить руководство",
    next: "Далее",
    prev: "Назад",
    done: "Начать",
    restart: "Показать руководство снова",
    stepOf: (current, total) => `Шаг ${current} из ${total}`,
  },
  es: {
    title: "Inicio rápido",
    skip: "Omitir la guía",
    next: "Siguiente",
    prev: "Atrás",
    done: "Empezar",
    restart: "Ver la guía de nuevo",
    stepOf: (current, total) => `Paso ${current} de ${total}`,
  },
  pt: {
    title: "Início rápido",
    skip: "Ignorar o guia",
    next: "Próximo",
    prev: "Voltar",
    done: "Começar",
    restart: "Ver o guia novamente",
    stepOf: (current, total) => `Passo ${current} de ${total}`,
  },
};
// 语言标签 → 词表语言码：只认主标签，认不出返回空串（由调用方回退 en）
export function normalizeGuideLocale(tag) {
  const primary = String(tag || "").toLowerCase().trim().split(/[-_]/)[0];
  return GUIDE_BASE_LOCALES.includes(primary) ? primary : "";
}
export function currentGuideLocale() {
  try {
    const tag = typeof document === "undefined" ? "" : (document.documentElement && document.documentElement.lang) || "";
    return normalizeGuideLocale(tag) || "en";
  } catch {
    return "en";
  }
}
// pref = 卡片自己的语言开关（zh/en）；没给或认不出时按 <html lang> 取，再落 en
export function guideLocale(pref) {
  return normalizeGuideLocale(pref) || currentGuideLocale();
}
export function guideLabels(locale) {
  return GUIDE_COPY[locale] || GUIDE_COPY.en;
}
// 步骤取词回退链：本语 → en → zh → 表里第一个可用（十语补全前不能留空白）
export function guideSteps(map, locale) {
  if (!map) return [];
  const order = [locale, "en", "zh"];
  for (const key of order) {
    const hit = key ? map[key] : undefined;
    if (hit && hit.length > 0) return hit;
  }
  for (const key of Object.keys(map)) {
    if (map[key] && map[key].length > 0) return map[key];
  }
  return [];
}
export function guideStorageKey(ns) {
  return "dsh.guide." + ns + ".skipped";
}
// 存储不可用（隐私模式 / 存储被禁）按「未跳过」处理：宁可多教一次，不要静默不教
export function isGuideSkipped(ns) {
  try {
    return typeof localStorage !== "undefined" && localStorage.getItem(guideStorageKey(ns)) === "1";
  } catch {
    return false;
  }
}
export function skipGuide(ns) {
  try {
    localStorage.setItem(guideStorageKey(ns), "1");
  } catch {}
}
export function resetGuide(ns) {
  try {
    localStorage.removeItem(guideStorageKey(ns));
  } catch {}
}
export const GUIDE_CSS =
  ".sgGuide{border:1px solid rgba(127,127,127,.28);background:rgba(127,127,127,.06);border-radius:12px;padding:14px 16px;margin:0}" +
  ".sgGuideHead{display:flex;align-items:center;gap:8px;margin:0 0 10px}" +
  ".sgGuideTitle{font-size:14px;font-weight:600}" +
  ".sgGuideStep{font-size:12px;color:#6e6e73;margin-left:auto}" +
  "@media (prefers-color-scheme: dark){.sgGuideStep{color:#a1a1a6}}" +
  ".sgGuideBody{font-size:13px;line-height:1.6;min-height:52px}" +
  ".sgGuideBody b{font-weight:600}" +
  ".sgGuideDots{display:flex;gap:6px;margin:10px 0 0}" +
  ".sgGuideDot{width:6px;height:6px;border-radius:50%;background:rgba(127,127,127,.3)}" +
  ".sgGuideDot-on{background:#4d6bfe}" +
  ".sgGuideFoot{display:flex;align-items:center;gap:8px;margin:12px 0 0}" +
  ".sgGuideBtn{appearance:none;font:inherit;font-size:12px;padding:5px 12px;border-radius:8px;border:1px solid rgba(127,127,127,.3);background:transparent;color:inherit;cursor:pointer}" +
  ".sgGuideBtn-primary{background:#4d6bfe;border-color:transparent;color:#fff}" +
  ".sgGuideBtn-skip{margin-right:auto;color:#6e6e73;border-color:transparent;text-decoration:underline}" +
  ".sgGuideRestart{appearance:none;font:inherit;font-size:12px;padding:0;border:0;background:transparent;color:#4d6bfe;cursor:pointer;text-decoration:underline;align-self:flex-start}";
// 样式注入是纯装饰：残缺 DOM（测试替身）里任何缺失都安静跳过，绝不让引导炸掉卡面
export function injectGuideCss() {
  try {
    if (typeof document === "undefined") return;
    if (typeof document.querySelector !== "function") return;
    if (typeof document.createElement !== "function") return;
    if (!document.head) return;
    if (document.querySelector('style[data-plugin-css="union-search-guide"]') !== null) return;
    const tag = document.createElement("style");
    tag.dataset.pluginCss = "union-search-guide";
    tag.textContent = GUIDE_CSS;
    document.head.appendChild(tag);
  } catch {}
}
// 3 步以内的首用教学：Skip 恒定可见，Skip/Done 都走 onClose（Skip 另写标记）
export function GuidePanel(props) {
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
        children: [
          react_jsx_runtime.jsx("span", { className: "sgGuideTitle", children: labels.title }),
          react_jsx_runtime.jsx("span", { className: "sgGuideStep", children: labels.stepOf(index + 1, steps.length) }),
        ],
      }),
      react_jsx_runtime.jsx("div", {
        className: "sgGuideBody",
        children: [
          react_jsx_runtime.jsx("b", { children: current.title }),
          react_jsx_runtime.jsx("div", { children: current.body }),
        ],
      }),
      react_jsx_runtime.jsx("div", {
        className: "sgGuideDots",
        "aria-hidden": "true",
        children: steps.map((step, i) =>
          react_jsx_runtime.jsx("span", { className: "sgGuideDot" + (i === index ? " sgGuideDot-on" : "") }, "guide-dot-" + i)
        ),
      }),
      react_jsx_runtime.jsx("footer", {
        className: "sgGuideFoot",
        children: [
          react_jsx_runtime.jsx("button", {
            type: "button",
            className: "sgGuideBtn sgGuideBtn-skip",
            onClick: () => finish(true),
            children: labels.skip,
          }),
          index > 0
            ? react_jsx_runtime.jsx("button", {
                type: "button",
                className: "sgGuideBtn",
                onClick: () => setIndex(index - 1),
                children: labels.prev,
              })
            : null,
          last
            ? react_jsx_runtime.jsx("button", {
                type: "button",
                className: "sgGuideBtn sgGuideBtn-primary",
                onClick: () => finish(false),
                children: labels.done,
              })
            : react_jsx_runtime.jsx("button", {
                type: "button",
                className: "sgGuideBtn sgGuideBtn-primary",
                onClick: () => setIndex(index + 1),
                children: labels.next,
              }),
        ],
      }),
    ],
  });
}
// 重启入口：清标记 + 就地重开（跳过之后想再看一次，不用去清浏览器存储）
// 0.14.0 设置抽屉：标题栏 + 可折叠 body；开合态按 id 持久化 localStorage，
// 读失败（无痕/禁用）回落 defaultOpen，绝不抛。chevron 复用既有旋转样式。
export function Section(props) {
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
    try { localStorage.setItem(storageKey, o ? "0" : "1"); } catch {}
    return !o;
  });
  return react_jsx_runtime.jsx("div", {
    className: secOpen ? "dshfs-sec dshfs-secOpen" : "dshfs-sec",
    children: [
      react_jsx_runtime.jsx("button", {
        type: "button",
        className: "dshfs-secHead",
        "aria-expanded": secOpen,
        onClick: toggle,
        children: [
          react_jsx_runtime.jsx("span", { className: "dshfs-secTitle", children: props.title }),
          props.badge ? react_jsx_runtime.jsx("span", { className: "dshfs-secBadge", children: props.badge }) : null,
          react_jsx_runtime.jsx("span", { className: secOpen ? "dshfs-chevron dshfs-chevronOpen" : "dshfs-chevron", children: "\u25BE" }),
        ],
      }),
      secOpen ? react_jsx_runtime.jsx("div", { className: "dshfs-secBody", children: props.children }) : null,
    ],
  });
}
export function GuideRestartButton(props) {
  const labels = guideLabels(guideLocale(props.locale));
  return react_jsx_runtime.jsx("button", {
    type: "button",
    className: "sgGuideRestart",
    style: props.style,
    onClick: () => {
      resetGuide(props.ns);
      if (typeof props.onOpen === "function") props.onOpen();
    },
    children: labels.restart,
  });
}
// 步骤正文（zh + en 各 3 步）：讲怎么上手，事实取自 lib/index.js 的真实路由/回退语义。
// 术语对齐本插件字典：智能路由(auto)、并发合并(multi)、全局回退优先级、回退触发条件(fallbackOn)。
export const UNION_SEARCH_GUIDE_STEPS = {
  zh: [
    {
      title: "先用免费引擎",
      body: "Bing / DuckDuckGo / AnySearch / SearXNG 免 key 直接可用，Exa、Tavily、Keenable、Firecrawl、Parallel 不填 key 也能用。要更高额度或更专业的结果，再到下方「API 密钥」填付费引擎的 key；读取优先级：凭据中心 > 设置页 > 环境变量。",
    },
    {
      title: "auto 与 multi 怎么选",
      body: "auto 按查询语言和时间过滤自动优选单个引擎；multi 并发跑路由/优先级前 3 个已启用引擎并合并去重。要多源核对就用 multi_search 工具或把搜索引擎设为 multi；回退顺序在「全局回退优先级」里调整，被禁用的引擎会从所有链路里剔除。",
    },
    {
      title: "失败后去哪看",
      body: "搜索失败会按「回退触发条件」里勾选的失败类别换下一个引擎；取消某类勾选＝遇到该类错误就停下并报出原因（缺 key、被禁用、不支持时间过滤不算失败，始终换引擎）。排错先用底部「测试引擎 / 测试全部引擎」定位是哪个引擎挂了。",
    },
  ],
  en: [
    {
      title: "Start with the free engines",
      body: "Bing / DuckDuckGo / AnySearch / SearXNG work with no key, and Exa, Tavily, Keenable, Firecrawl and Parallel also run keyless. For higher quota or professional results, add a paid engine's key under \"API keys\" below; keys resolve in this order: credential center > settings page > environment variables.",
    },
    {
      title: "Pick auto or multi",
      body: "auto picks one engine from the query language and time filter; multi runs the top 3 enabled routed engines in parallel and merges duplicates. For cross-source checks use the multi_search tool or set the engine to multi; fallback order lives in \"Global fallback priority\", and disabled engines are excluded from every chain.",
    },
    {
      title: "Where failures show up",
      body: "A failed search moves to the next engine only for the failure classes ticked in \"Fallback triggers\"; unticking one stops the chain and reports the error (missing key, disabled and no-time-filter are not failures and always move on). Diagnose with the \"Test engine / Test all engines\" buttons at the bottom.",
    },
  ],
};
//#endregion

// 0.24.0 feature.2（task_2.2）：标签筛选条——4 轴各一行 chip（带计数），纯展示组件，
// 状态由父卡持有；沿用 react_jsx_runtime.jsx 手写形态（findings R6，不用 JSX 语法糖）。
function TagFilterBar(props: any) {
  const t = tt(props.lang);
  const axes = TAG_AXES;
  const filter = props.filter || {};
  const counts = props.counts || {};
  const active = axes.some((axis) => (filter[axis.id] || []).length > 0);
  const axisLabel = (axisId) => (t.tagAxisTitle && t.tagAxisTitle[axisId]) || axisId;
  const valueLabel = (key) => (t.tagValue && t.tagValue[key]) || key.replace(/^tag_/, "").replace(/_/g, "-");
  return react_jsx_runtime.jsx("div", {
    className: "dshfs-tagBar",
    children: [
      react_jsx_runtime.jsx("div", {
        className: "dshfs-tagBarHead",
        children: [
          react_jsx_runtime.jsx("span", { className: "dshfs-label", children: t.filterTitle }),
          active
            ? react_jsx_runtime.jsx("button", { type: "button", className: "dshfs-btn dshfs-tagClear", onClick: () => props.onFilterChange({}), children: t.filterClear })
            : react_jsx_runtime.jsx("span", { className: "dshfs-hint", children: t.filterAll }),
        ],
      }),
      axes.map((axis) =>
        react_jsx_runtime.jsx("div", {
          className: "dshfs-tagRow",
          children: [
            react_jsx_runtime.jsx("span", { className: "dshfs-tagAxisName", children: axisLabel(axis.id) }),
            ...axis.values.map((value) => {
              const key = "tag_" + axis.id + "_" + value.replace(/-/g, "_");
              const picked = (filter[axis.id] || []).includes(value);
              const total = (counts[axis.id] && counts[axis.id][value]) || 0;
              return react_jsx_runtime.jsx("button", {
                type: "button",
                className: "dshfs-tagChip" + (picked ? " dshfs-tagChipOn" : ""),
                disabled: total === 0 && !picked,
                onClick: () => {
                  const cur = filter[axis.id] || [];
                  const next = picked ? cur.filter((v) => v !== value) : [...cur, value];
                  const merged: any = { ...filter };
                  if (next.length) merged[axis.id] = next; else delete merged[axis.id];
                  props.onFilterChange(merged);
                },
                children: valueLabel(key) + " " + total,
              }, key);
            }),
          ],
        }, axis.id)
      ),
    ],
  });
}

export function UnionSearchCard(props) {
  // 0.41.4（native-select 深色跟进）：此处曾有一段「探测 body 背景亮度」的 useMemo 与一个
  // 内联的配色方案常量，把原生 <select>/<textarea> 的 color-scheme 钉死成首帧读到的值 ——
  // 用户在设置里切深浅后内联样式仍是旧值，原生下拉弹层与滚动条不跟随（正是
  // docs/native-control-color-scheme.md §3 的「写入即缺陷」）。删掉后浏览器按 color-scheme
  // 的继承与 prefers-color-scheme 自动跟随主题，无需探测。
  // 插件页（0.1.6-alpha.2+ 的 plugins.row.config）以 page 模式复用本卡片：
  // 页面自带标题/面包屑，卡片固定展开、表头不再可折叠。
  const pageMode = !!(props && props.page);
  const [open, setOpen] = react.useState(pageMode);
  // 引导开关：懒初始化，只读一次 localStorage——首屏首次自动出现，跳过后不再弹
  const [guideOpen, setGuideOpen] = react.useState(() => !isGuideSkipped(GUIDE_NS));
  const [state, setState] = react.useState<any>({ status: "loading" });
  const [provider, setProvider] = react.useState("bing");
  const [disabledEngines, setDisabledEngines] = react.useState([]);
  // 0.24.0 feature.2：引擎网格标签筛选（跨轴 AND / 轴内 OR）+ 批量操作提示
  const [tagFilter, setTagFilter] = react.useState<Record<string, string[]>>({});
  const [batchMsg, setBatchMsg] = react.useState("");
  // 0.24.0-rc.2（task_4.5/4.6）：浏览器档总开关 + dsh-browser-cdp 依赖四态
  const [browserTierEnabled, setBrowserTierEnabled] = react.useState(true);
  const [browserDep, setBrowserDep] = react.useState<any>(null);
  const [depBusy, setDepBusy] = react.useState(false);
  const [fallbackOrder, setFallbackOrder] = react.useState(DEFAULT_FALLBACK_ORDER);
  // 0.24.7：优先级拖动 —— priorityDrag = 正在拖的行 id（.dshfs-priDrag 半透明），
  // priorityDrop = 落点线状态 { id, before } 或跨区拒绝 { blocked: true }。
  // 业务值（engineId）放 ref，避免 Web 端 dataTransfer 跨 iframe 丢值。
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
  // 国产 REST 搜索 + Grok（zhihu 为之前只在后端、前端无输入行的补全）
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
  const [platforms, setPlatforms] = react.useState(["github", "v2ex", "bilibili", "reddit", "hn", "stackoverflow", "wikipedia", "npm", "youtube", "vimeo"]);
  const [cacheTtl, setCacheTtl] = react.useState(5);
  // 屏蔽系统自带搜索（blockSystemSearch）：强制接管 + 剔除出厂 deepseek-official
  const [blockSystemSearch, setBlockSystemSearch] = react.useState(false);
  const [autoRestoreOnDispose, setAutoRestoreOnDispose] = react.useState(true);
  const [takeoverStatus, setTakeoverStatus] = react.useState(null);
  const [fetchTakeover, setFetchTakeover] = react.useState(false);
  const [browserFetchTier, setBrowserFetchTier] = react.useState(false);
  const [browserFetchAllowHosts, setBrowserFetchAllowHosts] = react.useState("");
  const [deepseekToolsBaseUrl, setDeepseekToolsBaseUrl] = react.useState("");
  // 0.10.3：自有 advance_fetch 开关 / SearXNG 语言锁定档
  const [advanceFetchEnabled, setAdvanceFetchEnabled] = react.useState(true);
  const [advanceFetchAllowPrivate, setAdvanceFetchAllowPrivate] = react.useState(false);
  const [bridgeRestrictLoopback, setBridgeRestrictLoopback] = react.useState(false);
  // 段 5（Phase 5）：两层出口 + 逐引擎出口表。四个状态各自成对（HTTP/浏览器 × 代理串/表），
  // 合并不做——它们在宿主里是两个独立字段，合并只会让保存时写错字段。
  const [httpsProxy, setHttpsProxy] = react.useState("");
  const [browserProxy, setBrowserProxy] = react.useState("");
  const [engineEgress, setEngineEgress] = react.useState({});
  const [browserEgress, setBrowserEgress] = react.useState({});
  // 0.24.11：按引擎的窗口形态（空表 = 全按档位默认）
  const [browserWindowMode, setBrowserWindowMode] = react.useState({});
  // 0.41.85（R8 / task_8.5）：类型 × 地区默认顺序覆盖（空 = 默认 PREFERRED_SOURCES 顺序）。
  const [preferredSources, setPreferredSources] = react.useState({});
  // 实例池视图（rc.13）：`null` = 还没拿到；拿不到时是 { available:false, reason }
  // 而不是空池——「服务没提供」必须与「池里没槽」画成两句话。
  const [pool, setPool] = react.useState(null);
  const [poolBusy, setPoolBusy] = react.useState("");
  const [poolMsg, setPoolMsg] = react.useState("");
  // 探测结果（rc.15）：`null` = 没探测过；`{ error }` = 探测本身失败（与「两边都不通」不同）。
  const [probe, setProbe] = react.useState(null);
  const [follow, setFollow] = react.useState(null);
  const [probeBusy, setProbeBusy] = react.useState(false);
  const [searxngLang, setSearxngLang] = react.useState("auto");
  // SearXNG 实例三态(public/local/custom)+ 本地地址 + 自定义列表文本 + 探测结果
  const [searxngMode, setSearxngMode] = react.useState("public");
  const [searxngLocalUrl, setSearxngLocalUrl] = react.useState("http://localhost:8080");
  const [searxngInstancesText, setSearxngInstancesText] = react.useState("");
  const [searxngProbing, setSearxngProbing] = react.useState(false);
  const [searxngProbeResults, setSearxngProbeResults] = react.useState(null);
  // 端点切换判断层提示:当前引擎不适合自动切到 searxng 时给用户指路
  const [searxngPrimaryHint, setSearxngPrimaryHint] = react.useState("");
  // 全引擎测试(原 free_search_test 工具,现仅本卡按钮可用)
  const [testingAll, setTestingAll] = react.useState(false);
  const [testAllResults, setTestAllResults] = react.useState(null);
  // 建议式禁用勾选态:{ [engine]: boolean },测试完成时重置为失败项全勾选
  const [suggestSelection, setSuggestSelection] = react.useState({});
  const [keysConfigured, setKeysConfigured] = react.useState<any>({});
  // key 存储位置：credentials（凭据中心，默认）| settings（设置页，兼容旧行为）
  const [keyStorage, setKeyStorage] = react.useState("credentials");
  // 凭据中心里已配置的 key（describe 不返回，需单独查）
  const [credConfigured, setCredConfigured] = react.useState({});
  const [lang, setLang] = react.useState("zh");
  const [dirty, setDirty] = react.useState(false);
  const [saving, setSaving] = react.useState(false);
  const [failed, setFailed] = react.useState(false);
  // 保存失败明细（credentials-set / mutate 的 code+message），成功或改表单时清空
  const [saveError, setSaveError] = react.useState("");
  const [testing, setTesting] = react.useState(false);
  const [testResult, setTestResult] = react.useState(null);
  const [checkingUpdate, setCheckingUpdate] = react.useState(false);
  const [upgrading, setUpgrading] = react.useState(false);
  const [updateInfo, setUpdateInfo] = react.useState(null);

  // 代理跟随刷新（0.24.8）：纯只读，失败只把状态置空（面板显示「还没读到」），不影响保存流程。
  const refreshFollow = react.useCallback(async () => {
    try {
      const r = await bridgeProxyFollow();
      setFollow(r && r.ok && r.value ? r.value : null);
    } catch {
      setFollow(null);
    }
  }, []);

  // 实例池刷新：与保存/加载解耦（池是运行态，不是配置），失败也要能画出原因。
  const refreshPool = react.useCallback(async () => {
    try {
      const r = await bridgePoolStatus();
      setPool(r && r.ok && r.value ? r.value : { available: false, slots: [], reason: (r && r.message) || "pool-status failed" });
    } catch (e) {
      setPool({ available: false, slots: [], reason: e && e.message ? e.message : String(e) });
    }
  }, []);

  // ── G2（0.24.3）即改即存 + 乐观锁 ─────────────────────────────────────────────
  // 旧保存是一次性全量 ops：两个窗口各改一个字段时，后写方会把对方改过的字段一起写回
  // 旧值（覆盖丢失）。这里改成**按字段**排队提交：只有变化过的字段进队列，同字段后写覆盖
  // 先写；提交带 expectedRevision；冲突时重读 revision 再试一次，二次冲突回滚成远端值。
  // 水位线 autoBaseRef 存 JSON 串，load() 之后第一帧用水位线建基线（不把回填当改动）。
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
        const view = r && r.ok ? r.value.namespaces.find((n) => n.ns === NS) : undefined;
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
        // 二次冲突 = 真竞争：以远端为准重画（值回到远端），队列已由核心清空
        autoBaseRef.current = null;
        void load();
      },
    });
    return autoSaveRef.current;
  };
  react.useEffect(() => () => { if (autoSaveRef.current) autoSaveRef.current.dispose(); }, []);
  // 只收「可即改即存」的字段；密钥字段不在其列（凭据中心 / 设置页写入仍走全部同步，
  // 避免输入中途把半截 key 落盘）。
  const syncSnapshot = () => {
    const snapshot: Record<string, any> = {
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
      preferredSources: preferredSources ?? {},
    };
    if (searxngMode === "local") snapshot.searxngLocalUrl = (searxngLocalUrl || "").trim() || "http://localhost:8080";
    if (searxngMode === "custom") {
      snapshot.searxngInstances = [...new Set(searxngInstancesText.split(/\r?\n/).map((s) => s.trim()).filter(Boolean))];
    }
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
      try { value = JSON.parse(current[field]); } catch { value = current[field]; }
      if (field === "fallbackOn") {
        autoSave.push(field, [
          { op: "set", path: [field], value },
          { op: "set", path: ["fallbackOnVersion"], value: FALLBACK_ON_VERSION },
        ]);
      } else {
        autoSave.push(field, [{ op: "set", path: [field], value }]);
      }
    }
  });

  const load = react.useCallback(async () => {
    try {
      const result: any = await bridgeDescribe();
      if (result.ok) {
        const view = result.value.namespaces.find((n) => n.ns === NS);
        if (view) {
          const v = view.value ?? {};
          setProvider(v.provider ?? "ddg");
          setDisabledEngines(
            Array.isArray(v.disabledEngines)
              ? [...new Set(v.disabledEngines.filter((id) => ENGINES.some((engine) => engine.id === id && id !== "auto" && id !== "multi")))]
              : []
          );
          setFallbackOrder(normalizeFallbackOrder(v.fallbackOrder));
          setFallbackOn(migrateFallbackOn(v.fallbackOn, v.fallbackOnVersion));
          setSafeSearch(v.safeSearch === "strict" || v.safeSearch === "moderate" ? v.safeSearch : "off");
          setBingMarket(v.bingMarket === undefined ? "zh-CN" : v.bingMarket);
          // SearXNG 三态回填:显式 mode 优先;缺省时按旧字段推断(与 host 端 resolveSearxngInstances 同规则)
          setSearxngMode(v.searxngMode === "local" || v.searxngMode === "custom" ? v.searxngMode : Array.isArray(v.searxngInstances) && v.searxngInstances.length > 0 ? "custom" : "public");
          setSearxngLocalUrl(v.searxngLocalUrl === undefined || v.searxngLocalUrl === "" ? "http://localhost:8080" : v.searxngLocalUrl);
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
          setPlatforms(Array.isArray(v.platforms) && v.platforms.length > 0 ? v.platforms : ["github", "v2ex", "bilibili", "reddit", "hn", "stackoverflow", "wikipedia", "npm", "youtube", "vimeo"]);
          setCacheTtl(v.cacheTtl === undefined ? 5 : Math.min(Math.max(Number(v.cacheTtl) ?? 5, 0), 5));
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
          // secrets 字段标记哪些 key 已配置（值被脱敏，仅显示"已配置"）
          const configured: any = {};
          for (const secret of view.secrets ?? []) {
            if (secret.set) {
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
          }
          setKeysConfigured(configured);
          // key 存储位置（默认凭据中心）
          setKeyStorage(v.keyStorage === "settings" ? "settings" : "credentials");
          setState({ status: "ready", writable: result.value.writable });
          // G2：describe 的 revision 是乐观锁基线；重读后清空队列与水位线（远端为准）
          if (typeof view.revision === "number") setRevision(view.revision);
          const autoSaveNow = ensureAutoSave();
          autoSaveNow.setRevision(typeof view.revision === "number" ? view.revision : null);
          autoSaveNow.reset();
          autoBaseRef.current = null;
          // 查询凭据中心里各 key 的配置状态
          try {
            const cred = await bridgeCredentialsStatus();
            if (cred.ok) {
              const cc = {};
              const map = { anysearchApiKey: "anysearch", exaApiKey: "exa", tavilyApiKey: "tavily", keenableApiKey: "keenable", firecrawlApiKey: "firecrawl", parallelApiKey: "parallel", perplexityApiKey: "perplexity", deepseekApiKey: "deepseek", serpbaseApiKey: "serpbase", serplyApiKey: "serply", youcomApiKey: "youcom", baiduApiKey: "baidu", kimiApiKey: "kimi", aliyunApiKey: "aliyun", doubaoApiKey: "doubao", openaiApiKey: "openai", geminiApiKey: "gemini", claudeApiKey: "claude", zhihuApiKey: "zhihu", zhipuApiKey: "zhipu", bochaApiKey: "bocha", metasoApiKey: "metaso", grokApiKey: "grok" };
              for (const [k, v] of Object.entries(cred.value.configured ?? {})) {
                if (map[k]) cc[map[k]] = v;
              }
              setCredConfigured(cc);
            }
          } catch {}
          // 接管自检态（0.16.0）：失败静默（旧宿主无该 bridge 路由）
          try {
            const ts = await bridgeTakeoverStatus();
            if (ts && ts.ok && ts.value) setTakeoverStatus(ts.value);
          } catch {}
        } else {
          setState({ status: "unavailable" });
        }
      } else {
        setState({ status: "unavailable" });
      }
    } catch {
      setState({ status: "unavailable" });
    }
  }, []);

  react.useEffect(() => {
    load();
    refreshPool();
    void refreshFollow();
    void refreshDep(false);
  }, [load, refreshPool, refreshFollow]);

  // 依赖探测刷新（force=免缓存重探，write=顺带把这次判定落盘）；失败不阻塞面板，只把块置 unknown
  async function refreshDep(force) {
    setDepBusy(true);
    try {
      const r = await bridgeBrowserDep(force ? { force: true, write: true } : {});
      setBrowserDep(r && r.ok ? r.value : { state: "unknown", reason: String((r && r.message) || "bridge error") });
    } catch (e) {
      setBrowserDep({ state: "unknown", reason: e && e.message ? e.message : String(e) });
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

  // SearXNG 实例探测:按当前三态取实例集,host 端逐实例打最小 JSON 查询。
  // 探测失败不阻塞保存,只展示逐条结果(绿=延迟,红=原因+修复提示)。
  const runSearxngProbe = async () => {
    let urls;
    if (searxngMode === "local") {
      urls = [(searxngLocalUrl || "").trim() || "http://localhost:8080"];
    } else if (searxngMode === "custom") {
      urls = [...new Set(searxngInstancesText.split(/\r?\n/).map((s) => s.trim()).filter(Boolean))];
      if (urls.length === 0) {
        setSearxngProbeResults([{ url: "", ok: false, error: t.searxngProbeFailEmpty }]);
        return;
      }
    } else {
      urls = SEARXNG_PUBLIC_POOL;
    }
    setSearxngProbing(true);
    setSearxngProbeResults(null);
    try {
      const result = await bridgeSearxngProbe(urls);
      if (result && result.ok) {
        setSearxngProbeResults(result.value.results);
      } else {
        setSearxngProbeResults([{ url: "", ok: false, error: (result && result.message) || "probe failed" }]);
      }
    } catch (e) {
      setSearxngProbeResults([{ url: "", ok: false, error: e && e.message ? e.message : String(e) }]);
    } finally {
      setSearxngProbing(false);
    }
  };
  const searxngProbeLine = (r) =>
    (r.ok ? "✓ " : "✗ ") +
    (r.url ? r.url + " — " : "") +
    (r.ok ? `${r.latencyMs}ms · ${r.results}` : `${r.error ?? (r.status !== undefined ? `HTTP ${r.status}` : "failed")}${r.hint ? ` ${r.hint}` : ""}`);

  // 把探测健康的实例设为首选:custom 态置顶(host 端按列表顺序故障转移,首个即主实例);
  // local 态直接写入本地地址;public 态转为自定义列表并只留该实例。改完置 dirty,由保存落盘。
  // 端点列表只在引擎=searxng 时被用到,故对直连引擎顺带切换,见下方判断层。
  const useAsPrimary = (url) => {
    if (!url) return;
    if (searxngMode === "local") {
      setSearxngLocalUrl(url);
    } else if (searxngMode === "custom") {
      const rest = searxngInstancesText.split(/\r?\n/).map((s) => s.trim()).filter(Boolean).filter((s) => s !== url);
      setSearxngInstancesText([url, ...rest].join("\n"));
    } else {
      setSearxngMode("custom");
      setSearxngInstancesText(url);
      setSearxngProbeResults(null);
    }
  // 判断层:只在当前引擎为免key直连引擎时才顺带切到 searxng;
  // auto/multi 是组合模式、付费引擎是用户显式选择,都不越权改,只给指路提示。
    setSearxngPrimaryHint("");
    if (provider !== "searxng") {
      if (["bing", "ddg", "ddg-lite", "anysearch"].includes(provider)) {
        setProvider("searxng");
      } else {
        setSearxngPrimaryHint(t.searxngUsePrimaryKeptMode);
      }
    }
    setDirty(true);
    setFailed(false);
    setSaveError("");
  };

  // 全引擎测试:逐引擎跑一遍,结果在卡片底部列出(原 LLM 工具 free_search_test 降级而来)
  const runTestAllEngines = async () => {
    setTestingAll(true);
    setTestAllResults(null);
    setSuggestSelection({});
    try {
      const result = await bridgeTestEngines({});
      if (result && result.ok) {
        const rows = result.value.results ?? [];
        setTestAllResults(rows);
        // 建议式禁用:只提本次失败的实体引擎——auto/multi 是虚拟模式永不入列,占位行(—)排除
        const failed = rows
          .filter((r) => r.status === "fail" && r.engine && r.engine !== "auto" && r.engine !== "multi" && r.engine !== "—")
          .map((r) => r.engine);
        setSuggestSelection(Object.fromEntries(failed.map((engine) => [engine, true])));
      } else {
        setTestAllResults([{ engine: "—", status: "fail", error: (result && result.message) || "test failed" }]);
      }
    } catch (e) {
      setTestAllResults([{ engine: "—", status: "fail", error: e && e.message ? e.message : String(e) }]);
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
      // key 存储分流：凭据中心（默认）走 credentials-set；设置页走 settings mutate（兼容）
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
        ["jinaApiKey", jinaApiKey],
      ];
      if (keyStorage === "credentials") {
        for (const [field, value] of keyFields) {
          if (!value.trim()) continue;
          const r = await bridgeCredentialsSet(field, value.trim());
          if (!r || !r.ok) {
            const code = (r && r.code) || "error";
            const msg = (r && r.message) || "";
            errors.push(`credentials-set ${field}: ${code}${msg ? " — " + msg : ""}`);
          }
        }
      }
      const ops: any[] = [{ op: "set", path: ["provider"], value: provider }];
      ops.push({ op: "set", path: ["disabledEngines"], value: disabledEngines });
      ops.push({ op: "set", path: ["fallbackOrder"], value: normalizeFallbackOrder(fallbackOrder) });
      ops.push({ op: "set", path: ["fallbackOn"], value: normalizeFallbackOn(fallbackOn) });
      ops.push({ op: "set", path: ["fallbackOnVersion"], value: FALLBACK_ON_VERSION });
      ops.push({ op: "set", path: ["lang"], value: lang });
      ops.push({ op: "set", path: ["keyStorage"], value: keyStorage });
      ops.push({ op: "set", path: ["safeSearch"], value: safeSearch });
      ops.push({ op: "set", path: ["bingMarket"], value: bingMarket });
      // SearXNG 三态:mode 必写;localUrl 仅 local 态写;instances 仅 custom 态写
      // (其余态不覆写,保留旧值,host 端 resolve 按 mode 取用)
      ops.push({ op: "set", path: ["searxngMode"], value: searxngMode });
      if (searxngMode === "local") {
        ops.push({ op: "set", path: ["searxngLocalUrl"], value: (searxngLocalUrl || "").trim() || "http://localhost:8080" });
      }
      if (searxngMode === "custom") {
        const searxngList = [...new Set(searxngInstancesText.split(/\r?\n/).map((s) => s.trim()).filter(Boolean))];
        ops.push({ op: "set", path: ["searxngInstances"], value: searxngList });
      }
      if (keyStorage !== "credentials") {
        // settings 模式：key 写入当前 profile 的插件条目 config（cordis.patch.yml）
        for (const [field, value] of keyFields) {
          if (value.trim()) ops.push({ op: "set", path: [field], value: value.trim() });
        }
      }
      ops.push({ op: "set", path: ["platforms"], value: platforms });
      ops.push({ op: "set", path: ["cacheTtl"], value: Math.min(Math.max(Number(cacheTtl) ?? 5, 0), 5) });
      ops.push({ op: "set", path: ["blockSystemSearch"], value: blockSystemSearch });
      ops.push({ op: "set", path: ["browserTierEnabled"], value: browserTierEnabled });
      ops.push({ op: "set", path: ["autoRestoreOnDispose"], value: autoRestoreOnDispose });
      ops.push({ op: "set", path: ["fetchTakeover"], value: fetchTakeover });
      ops.push({ op: "set", path: ["browserFetchTier"], value: browserFetchTier });
      ops.push({ op: "set", path: ["browserFetchAllowHosts"], value: String(browserFetchAllowHosts).trim() });
      ops.push({ op: "set", path: ["deepseekToolsBaseUrl"], value: String(deepseekToolsBaseUrl).trim() });
      ops.push({ op: "set", path: ["advanceFetchEnabled"], value: advanceFetchEnabled });
      ops.push({ op: "set", path: ["advanceFetchAllowPrivate"], value: advanceFetchAllowPrivate });
      ops.push({ op: "set", path: ["bridgeRestrictLoopback"], value: bridgeRestrictLoopback });
      // 两层代理各自落字段（不互相覆盖）：httpsProxy 给本进程 fetch，browserProxy 给
      // Chrome 的 --proxy-server。空串 = 直连，宿主侧一律 trim 后再校验。
      ops.push({ op: "set", path: ["httpsProxy"], value: String(httpsProxy).trim() });
      ops.push({ op: "set", path: ["browserProxy"], value: String(browserProxy).trim() });
      ops.push({ op: "set", path: ["engineEgress"], value: engineEgress ?? {} });
      ops.push({ op: "set", path: ["browserEgress"], value: browserEgress ?? {} });
      ops.push({ op: "set", path: ["browserWindowMode"], value: browserWindowMode ?? {} });
      ops.push({ op: "set", path: ["preferredSources"], value: preferredSources ?? {} });
      ops.push({ op: "set", path: ["searxngLanguage"], value: searxngLang });
      const result = await bridgeMutate({ ns: NS, ops });
      if (!result || !result.ok) {
        const code = (result && result.code) || "error";
        const msg = (result && result.message) || "";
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
        engine: provider,
      });
      if (result.ok) {
        const sources = result.value.sources ?? [];
        setTestResult({
          ok: true,
          count: sources.length,
          engine: result.value.provider === "multi_search" ? "multi" : (result.value.provider ?? provider),
          content: result.value.content ?? "",
          sample: sources[0]?.title ?? "",
        });
      } else {
        setTestResult({ ok: false, error: result.message ?? "unknown error" });
      }
    } catch {
      setTestResult({ ok: false, error: "request failed" });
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
      if (result.ok) {
        setUpdateInfo({ ok: true, ...result.value });
      } else {
        setUpdateInfo({ ok: false });
      }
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
      const response = await fetch(`${BRIDGE_PREFIX}/update`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{}",
      });
      const result = await response.json();
      if (result.ok) {
        setUpdateInfo({ ok: true, hasUpdate: false, upgraded: true, message: result.value.message, latest: result.value.latest });
      } else {
        setUpdateInfo({ ok: false, upgradeFailed: result.message ?? "upgrade failed" });
      }
    } catch {
      setUpdateInfo({ ok: false, upgradeFailed: "request failed" });
    } finally {
      setUpgrading(false);
    }
  };

  if (state.status === "loading") return null;
  const ready = state.status === "ready";
  const t = tt(lang);

  // 「打开浏览器窗口」：把某个槽从无头升为有头（同一个 profile，不丢登录态）。
  // 失败不静默——面板要能说清是服务没提供、槽键非法，还是 Chrome 起不来。
  const runProbe = async () => {
    setProbeBusy(true);
    try {
      const r = await bridgeProxyProbe({});
      if (r && r.ok) setProbe(r.value ?? {});
      else setProbe({ error: (r && (r.message || r.code)) || "probe failed" });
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
        setPoolMsg((t as any).poolOpenDone);
        await refreshPool();
      } else {
        setPoolMsg((t as any).poolOpenFailed + "：" + ((r && (r.message || r.code)) || "error"));
      }
    } catch (e) {
      setPoolMsg((t as any).poolOpenFailed + "：" + (e && e.message ? e.message : String(e)));
    } finally {
      setPoolBusy("");
    }
  };
  const title = "Union Search";
  const description = t.description;
  const enabledEngineCount = ENGINES.filter((e) => e.id !== "auto" && e.id !== "multi" && !disabledEngines.includes(e.id)).length;
  // 0.24.0 feature.2（task_2.3/2.4）：筛选命中集与批量启用/禁用（只作用于筛选结果，
  // 护栏按「筛选结果里的启用项」逐个跳过唯一启用项，findings R4）
  const allEngineChoices = ENGINES.filter((engine) => engine.id !== "auto" && engine.id !== "multi");
  const visibleEngines = filterEnginesByTags(allEngineChoices, tagFilter);
  const hiddenByFilterCount = allEngineChoices.length - visibleEngines.length;
  const engineTagCounts = tagCounts(allEngineChoices);
  // 批量动作即时落盘（0.24.1）：只写 disabledEngines（+ 必要时 provider），
  // 不碰表单里其它未保存草稿，所以不再需要用户手动点「保存」。
  const persistBatchEngines = async (nextDisabled: string[], nextProvider: string | null, message: string) => {
    setSaving(true);
    setFailed(false);
    setSaveError("");
    try {
      const ops: any[] = [{ op: "set", path: ["disabledEngines"], value: nextDisabled }];
      if (nextProvider) ops.push({ op: "set", path: ["provider"], value: nextProvider });
      const result = await bridgeMutate({ ns: NS, ops });
      if (!result || !result.ok) {
        const code = (result && result.code) || "error";
        const msg = (result && result.message) || "";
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
  const toggleBatchEngines = (wantEnabled: boolean) => {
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
    void persistBatchEngines(nextDisabled, nextProvider, message);
  };
  const currentEngine = ENGINES.find((e) => e.id === provider) ?? ENGINES.find((e) => e.id === "bing") ?? ENGINES[0];
  const moveFallbackEngine = (engineId, delta) => {
    setFallbackOrder((prev) => {
      // 0.24.6：换位在「展示顺序」上做（启用组在前、禁用组沉底），跨组边界不动；
      // 落盘即写分区后的顺序，避免展示顺序与存储顺序两套真相。
      return moveInPriorityOrder(normalizeFallbackOrder(prev), engineId, delta, disabledEngines);
    });
    setDirty(true);
    setFailed(false);
    setSaveError("");
  };
  // 0.24.7：拖动落盘与 Alt+↑/↓ 走同一条写口 —— 复用 fallbackOrder + auto-save 字段队列，
  // 且顺序真的变了才置脏（拖到自己 / 相邻同位置不产生多余写请求）。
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
  // 同组才允许落点：跨「启用 / 禁用」分区一律拒绝（0.24.6 沉底不变量）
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
      // 业务值走 ref；dataTransfer 只做兜底（Web 端跨 iframe 会丢）
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", engineId);
    } catch (_) {}
  };
  const dragEngineOver = (engineId) => (e) => {
    const dragId = priorityDragRef.current;
    if (!dragId || dragId === engineId || !samePriorityGroup(dragId, engineId)) {
      // 不 preventDefault → 浏览器给禁止光标；提示条切成「不能跨区拖动」
      if (priorityDrop !== PRIORITY_DROP_BLOCKED) setPriorityDrop(PRIORITY_DROP_BLOCKED);
      return;
    }
    e.preventDefault();
    try { e.dataTransfer.dropEffect = "move"; } catch (_) {}
    const rect = e.currentTarget.getBoundingClientRect();
    const before = e.clientY < rect.top + rect.height / 2;
    if (!priorityDrop || priorityDrop === PRIORITY_DROP_BLOCKED || priorityDrop.id !== engineId || priorityDrop.before !== before) {
      setPriorityDrop({ id: engineId, before });
    }
  };
  const dragEngineLeave = (e) => {
    if (priorityDrop === PRIORITY_DROP_BLOCKED) return;
    if (priorityDrop) setPriorityDrop(null);
  };
  const dragEngineDrop = (engineId) => (e) => {
    const dragId = priorityDragRef.current || (e.dataTransfer && e.dataTransfer.getData("text/plain")) || "";
    if (!dragId || dragId === engineId || !samePriorityGroup(dragId, engineId)) return;
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    const before = e.clientY < rect.top + rect.height / 2;
    endPriorityDrag();
    applyPriorityOrder(
      reorderPriorityOrder(normalizeFallbackOrder(fallbackOrder), dragId, engineId, disabledEngines, before)
    );
  };
  const priorityKeyDown = (engineId) => (e) => {
    if (!e.altKey) return;
    const delta = e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0;
    if (!delta) return;
    e.preventDefault();
    applyPriorityOrder(moveInPriorityOrder(normalizeFallbackOrder(fallbackOrder), engineId, delta, disabledEngines));
  };
  const badgeClass =
    currentEngine.badge === "AUTO"
      ? "dshfs-badge dshfs-badgeAuto"
      : currentEngine.badge === "MULTI"
        ? "dshfs-badge dshfs-badgeMulti"
        : currentEngine.badge === "FREE"
          ? "dshfs-badge dshfs-badgeFree"
          : "dshfs-badge dshfs-badgeKey";
  // 报价小徽章（悬停显示免费次数/收费报价）：仅对有 price 的引擎渲染；原生 title 属性，零 JS/无新 hook
  const priceBadge = !currentEngine.price
    ? null
    : react_jsx_runtime.jsx("span", {
        className: "dshfs-badge dshfs-badgePrice",
        title: (lang === "zh" ? currentEngine.noteZh : currentEngine.noteEn) || currentEngine.price,
        children: currentEngine.price,
      });
  // 按引擎 id 取价格小徽章（用于每个 key 输入行上方）；悬停 title 显示完整四要素（免费/无key/有key/价格）
  const priceTag = (id) => {
    const e = ENGINES.find((x) => x.id === id);
    return !e || !e.price
      ? null
      : react_jsx_runtime.jsx("span", {
          className: "dshfs-badge dshfs-badgePrice",
          title: (lang === "zh" ? e.noteZh : e.noteEn) || e.price,
          children: e.price,
        });
  };

  const toggleLang = () => {
    setLang((prev) => (prev === "en" ? "zh" : "en"));
    setDirty(true);
    setFailed(false);
    setSaveError("");
  };

  // 0.24.6：回退优先级的展示顺序 —— 稳定分区，禁用的引擎自动沉底（编号也跟着沉底）。
  // 存储顺序不变（除了用户按 ↑↓ 时写回分区顺序），所以重新启用后按原相对位置回到启用组。
  const priorityView = partitionFallbackOrder(normalizeFallbackOrder(fallbackOrder), disabledEngines);
  const defaultPriorityView = partitionFallbackOrder(DEFAULT_FALLBACK_ORDER, disabledEngines);

  return react_jsx_runtime.jsx("li", {
    className: (open ? "dshfs-card dshfs-cardOpen" : "dshfs-card") + (pageMode ? " dshfs-pageMode" : ""),
    children: [
      react_jsx_runtime.jsx("button", {
        type: "button",
        className: "dshfs-header",
        "aria-expanded": pageMode ? void 0 : open,
        onClick: pageMode ? void 0 : () => setOpen(!open),
        children: [
                  react_jsx_runtime.jsx("span", { className: "dshfs-headText", children: [
              react_jsx_runtime.jsx("span", { className: "dshfs-name", children: title }),
              react_jsx_runtime.jsx("span", { className: "dshfs-description", children: description }),
            ] }),
            react_jsx_runtime.jsx("span", { className: badgeClass, children: currentEngine.badge }),
          priceBadge,
          // G2 同步态 pill：四态（待同步/同步中/已同步/冲突已刷新）+ 失败态；点它=手动重试
          react_jsx_runtime.jsx("button", {
            type: "button",
            className: "dshfs-syncPill dshfs-sync-" + syncPhase,
            title: syncNotice || t.syncHint,
            onClick: (e) => {
              e.stopPropagation();
              if (syncPhase === "conflict") { autoBaseRef.current = null; void load(); }
              else if (syncPhase === "error") void ensureAutoSave().retry();
            },
            children: t[SYNC_PHASE_KEYS[syncPhase]] ?? t.syncIdle,
          }),
          dirty ? react_jsx_runtime.jsx("span", { className: "dshfs-pending", children: t.unsaved }) : null,
          react_jsx_runtime.jsx("button", {
            type: "button",
            className: "dshfs-btn dshfs-langToggle",
            onClick: (e) => {
              e.stopPropagation();
              toggleLang();
            },
            children: t.toggleLang,
          }),
          react_jsx_runtime.jsx("span", {
            className: open ? "dshfs-chevron dshfs-chevronOpen" : "dshfs-chevron",
            children: "▾",
          }),
        ],
      }),
      open
        ? react_jsx_runtime.jsx("div", {
            className: "dshfs-body",
            children: [
              // 统一引导重启入口：放在设置面最上方，跳过之后一眼就能重开（清标记 + setGuideOpen(true)）
              react_jsx_runtime.jsx(GuideRestartButton, {
                key: "guide-restart",
                ns: GUIDE_NS,
                locale: lang,
                style: { marginBottom: 8 },
                onOpen: () => setGuideOpen(true),
              }),
              // 统一引导：设置面最上方，首屏首次自动出现（Skip 恒定可见）
              guideOpen
                ? react_jsx_runtime.jsx(GuidePanel, {
                    ns: GUIDE_NS,
                    locale: lang,
                    steps: guideSteps(UNION_SEARCH_GUIDE_STEPS, guideLocale(lang)),
                    onClose: () => setGuideOpen(false),
                  })
                : null,
// 卡尾 star 槽（单源 _tools/star-row）：本体挂在 .dshfs-body 末尾（抽屉外、卡片最底部），
// 这个 div 只是挂载触发器——放在抽屉外，抽屉收起也还在；重渲染按「有没有 star 节点」守。
react_jsx_runtime.jsx("div", {
  key: "star-slot",
  style: { display: "none" },
  ref: (n: HTMLElement | null) => {
    if (!n) return;
    const doc = n.ownerDocument ?? document;
    const body = n.closest(".dshfs-body");
    if (!body || body.querySelector(".dsh-star-foot, .dsh-star-foot-collapsed, .dsh-star-row")) return;
    const foot = doc.createElement("div");
    foot.className = "dshfs-starFoot";
    foot.appendChild(mountStarRow(doc));
    body.appendChild(foot);
  },
}),
react_jsx_runtime.jsx(Section, { id: "engines", title: t.sec_engines, defaultOpen: true, children: [
              // 0.24.0-rc.2（task_4.5）：browser-free 依赖块——四态徽标 + 动作指引 + 重新检测 + 总开关
              //（非 ready 锁定）；摆在 provider 选择器上方（spec §5）。
              (() => {
                const dep = browserDep || { state: "pending" };
                const stateKey = { ready: "depReady", "installed-disabled": "depInstalledDisabled", "installed-not-loaded": "depInstalledNotLoaded", "not-installed": "depNotInstalled", unknown: "depUnknown", pending: "depUnknown" }[dep.state] || "depUnknown";
                const actionKey = { ready: "depActionReady", "installed-disabled": "depActionInstalledDisabled", "installed-not-loaded": "depActionInstalledNotLoaded", "not-installed": "depActionNotInstalled", unknown: "depActionNotInstalled", pending: "" }[dep.state] || "";
                const locked = dep.state !== "ready";
                return react_jsx_runtime.jsx("div", {
                  className: "dshfs-field dshfs-depBlock",
                  children: [
                    react_jsx_runtime.jsx("div", {
                      className: "dshfs-label",
                      children: [
                        t.browserTierLabel,
                        react_jsx_runtime.jsx("span", { className: "dshfs-depBadge dshfs-depBadge-" + dep.state, children: t[stateKey] + (dep.version ? " · dsh-browser-cdp " + dep.version : "") }),
                      ],
                    }),
                    react_jsx_runtime.jsx("div", {
                      className: "dshfs-depRow",
                      children: [
                        react_jsx_runtime.jsx("label", {
                          className: "dshfs-platform",
                          children: [
                            react_jsx_runtime.jsx("input", {
                              type: "checkbox",
                              checked: browserTierEnabled === true,
                              disabled: !ready || saving || locked,
                              title: locked ? t.depLockedHint : "",
                              onChange: (e) => { setBrowserTierEnabled(e.target.checked); setDirty(true); setFailed(false); setSaveError(""); },
                            }),
                            react_jsx_runtime.jsx("span", { className: "dshfs-hint", children: t.browserTierDesc }),
                          ],
                        }),
                        react_jsx_runtime.jsx("button", {
                          type: "button",
                          className: "dshfs-btn",
                          disabled: !ready || depBusy,
                          onClick: () => void refreshDep(true),
                          children: t.depRecheck,
                        }),
                      ],
                    }),
                    dep.reason ? react_jsx_runtime.jsx("p", { className: "dshfs-hint", children: dep.reason }) : null,
                    // rc.4：判定证据行（来源/落盘时刻/inject 是否触发）——把「凭什么判成这样」摆到脸上
                    dep.serviceSource
                      ? react_jsx_runtime.jsx("p", {
                          className: "dshfs-hint",
                          children: t.depEvidence(
                            dep.serviceSource,
                            dep.reportAt ? new Date(dep.reportAt).toLocaleTimeString() : "-",
                            dep.injectFired === true,
                          ),
                        })
                      : null,
                    actionKey ? react_jsx_runtime.jsx("p", { className: locked ? "dshfs-depAction" : "dshfs-hint", children: t[actionKey] }) : null,
                    locked ? react_jsx_runtime.jsx("p", { className: "dshfs-depAction", children: t.depLockedHint }) : null,
                  ],
                });
              })(),
              react_jsx_runtime.jsx("div", {
                className: "dshfs-field",
                children: [
react_jsx_runtime.jsx("div", {
                    className: "dshfs-label",
                    children: [
                      t.searchEngine,
                      react_jsx_runtime.jsx("span", { className: badgeClass, children: currentEngine.badge }),
                      priceBadge,
                    ],
                  }),
                  react_jsx_runtime.jsx("select", {
                    className: "dshfs-select",
                    value: provider,
                    disabled: !ready || saving,
                    onChange: (e) => select(e.target.value),
                    children: ENGINES.map((engine) =>
                      react_jsx_runtime.jsx("option", {
                        value: engine.id,
                        disabled: engine.id !== "auto" && engine.id !== "multi" && disabledEngines.includes(engine.id),
                        children: `${engine.label} (${engine.badge})${engine.price ? " · " + engine.price : ""}${engine.id !== "auto" && engine.id !== "multi" && disabledEngines.includes(engine.id) ? " · DISABLED" : ""}`,
                      }, engine.id)
                    ),
                  }),
                  currentEngine.link
                    ? react_jsx_runtime.jsx("a", {
                        className: "dshfs-link",
                        href: currentEngine.link,
                        target: "_blank",
                        rel: "noopener noreferrer",
                        children:
                          currentEngine.badge === "FREE"
                            ? t.visit
                            : t.getKey,
                      })
                    : null,
                  react_jsx_runtime.jsx("p", {
                    className: "dshfs-hint",
                    children: t.engineHint,
                  }),
                ],
              }),
              react_jsx_runtime.jsx(TagFilterBar, {
                lang,
                filter: tagFilter,
                counts: engineTagCounts,
                onFilterChange: (next) => { setTagFilter(next); setBatchMsg(""); },
              }),
              react_jsx_runtime.jsx("div", {
                className: "dshfs-field",
                children: [
                  react_jsx_runtime.jsx("div", {
                    className: "dshfs-label",
                    children: t.engineEnable,
                  }),
                  react_jsx_runtime.jsx("div", {
                    className: "dshfs-platforms",
                    children: visibleEngines.map((engine) => {
                      const enabled = !disabledEngines.includes(engine.id);
                      const lastEnabled = enabled && enabledEngineCount <= 1;
                      const engTags = tagsForEngine(engine.id);
                      // task_4.6：依赖未就绪/总开关关 → browser-free 行勾选框锁定 + 原因提示
                      const depLocked = engTags.browser === "browser-free" && (browserTierEnabled === false || (browserDep && browserDep.state !== "ready"));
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
                                const next = nextEnabled
                                  ? prev.filter((id) => id !== engine.id)
                                  : [...new Set([...prev, engine.id])];
                                return next;
                              });
                              if (!nextEnabled && provider === engine.id) setProvider("auto");
                              setDirty(true);
                              setFailed(false);
                              setSaveError("");
                            },
                          }),
                          `${engine.label} (${engine.badge})${engine.price ? " · " + engine.price : ""}`,
                          // task_2.5 行内徽章：browser-free（蓝）/ paid（橙）/ captcha=high（橙 ⚠），仅对应值出现时渲染
                          engTags.browser === "browser-free"
                            ? react_jsx_runtime.jsx("span", { className: "dshfs-tagBadge dshfs-tagBadgeBrowser", title: t.badgeBrowserFree, children: "browser-free" })
                            : null,
                          engTags.billing === "paid"
                            ? react_jsx_runtime.jsx("span", { className: "dshfs-tagBadge dshfs-tagWarn", title: t.badgePaid, children: "paid" })
                            : null,
                          engTags.captcha === "high"
                            ? react_jsx_runtime.jsx("span", { className: "dshfs-tagBadge dshfs-tagWarn", title: t.badgeCaptchaHigh, children: "⚠" })
                            : null,
                          depLocked ? react_jsx_runtime.jsx("span", { className: "dshfs-depRowLockHint", title: t.depGridLockedRow, children: t.depGridLockedRow }) : null,
                        ],
                      }, engine.id);
                    }),
                  }),
                  react_jsx_runtime.jsx("div", {
                    className: "dshfs-batchRow",
                    children: [
                      react_jsx_runtime.jsx("button", {
                        type: "button",
                        className: "dshfs-btn",
                        disabled: !ready || saving || !visibleEngines.length,
                        onClick: () => toggleBatchEngines(true),
                        children: t.batchEnable,
                      }),
                      react_jsx_runtime.jsx("button", {
                        type: "button",
                        className: "dshfs-btn",
                        disabled: !ready || saving || !visibleEngines.length,
                        onClick: () => toggleBatchEngines(false),
                        children: t.batchDisable,
                      }),
                      react_jsx_runtime.jsx("span", {
                        className: "dshfs-hint",
                        children: hiddenByFilterCount > 0 ? t.filterHidden(hiddenByFilterCount) : t.batchHint,
                      }),
                      batchMsg ? react_jsx_runtime.jsx("span", { className: "dshfs-tagWarnText", children: batchMsg }) : null,
                    ],
                  }),
                  visibleEngines.length === 0
                    ? react_jsx_runtime.jsx("p", { className: "dshfs-hint", children: t.filterEmpty })
                    : null,
                  react_jsx_runtime.jsx("p", {
                    className: "dshfs-hint",
                    children: t.engineEnableHint,
                  }),
                ],
              }),
              react_jsx_runtime.jsx("div", {
                className: "dshfs-field",
                children: [
                  react_jsx_runtime.jsx("div", {
                    className: "dshfs-label",
                    children: t.fallbackPriority,
                  }),
                  react_jsx_runtime.jsx("div", {
                    className: "dshfs-priorityList",
                    children: priorityView.map((engineId, index) => {
                      const engine = ENGINES.find((item) => item.id === engineId);
                      if (!engine) return null;
                      const isDisabled = disabledEngines.includes(engineId);
                      // 0.24.7：拖起半透明 / 落点线（「线」而非整行高亮，不与 ↑↓ hover 抢视觉）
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
                          react_jsx_runtime.jsx("span", { className: "dshfs-priorityIndex", children: String(index + 1) }),
                          react_jsx_runtime.jsx("span", {
                            className: "dshfs-priorityName",
                            children: `${engine.label} (${engine.badge})${engine.price ? " · " + engine.price : ""}${isDisabled ? " · " + t.priorityDisabled : ""}`,
                          }),
                          react_jsx_runtime.jsx("span", {
                            className: "dshfs-priorityActions",
                            children: [
                              react_jsx_runtime.jsx("button", {
                                type: "button",
                                className: "dshfs-btn dshfs-priorityBtn",
                                disabled: !ready || saving || index === 0,
                                onClick: () => moveFallbackEngine(engineId, -1),
                                "aria-label": `${engine.label} ↑`,
                                title: "↑",
                                children: "↑",
                              }, "up"),
                              react_jsx_runtime.jsx("button", {
                                type: "button",
                                className: "dshfs-btn dshfs-priorityBtn",
                                disabled: !ready || saving || index === priorityView.length - 1,
                                onClick: () => moveFallbackEngine(engineId, 1),
                                "aria-label": `${engine.label} ↓`,
                                title: "↓",
                                children: "↓",
                              }, "down"),
                            ],
                          }),
                        ],
                      }, engineId);
                    }),
                  }),
                  // 0.24.7：拖动提示条 —— 跨分区悬停时切成拒绝原因，用户立刻看出「这里放不了」
                  react_jsx_runtime.jsx("p", {
                    className: "dshfs-hint",
                    children: priorityDrop === PRIORITY_DROP_BLOCKED ? t.priorityDragBlocked : t.priorityDragHint,
                  }),
                  react_jsx_runtime.jsx("div", {
                    children: react_jsx_runtime.jsx("button", {
                      type: "button",
                      className: "dshfs-btn",
                      disabled: !ready || saving || priorityView.join(",") === defaultPriorityView.join(","),
                      onClick: () => {
                        setFallbackOrder(defaultPriorityView.slice());
                        setDirty(true);
                        setFailed(false);
                        setSaveError("");
                      },
                      children: t.fallbackPriorityReset,
                    }),
                  }),
                  react_jsx_runtime.jsx("p", {
                    className: "dshfs-hint",
                    children: t.fallbackPriorityHint,
                  }),
                ],
              }),
              react_jsx_runtime.jsx("div", {
                className: "dshfs-field",
                children: [
                  react_jsx_runtime.jsx("div", {
                    className: "dshfs-label",
                    children: t.fallbackOnLabel,
                  }),
                  react_jsx_runtime.jsx("div", {
                    className: "dshfs-platforms",
                    children: FAILURE_CLASS_META.map((cls) => {
                      const checked = fallbackOn.includes(cls.id);
                      return react_jsx_runtime.jsx("label", {
                        className: "dshfs-platform",
                        children: [
                          react_jsx_runtime.jsx("input", {
                            type: "checkbox",
                            checked,
                            disabled: !ready || saving,
                            onChange: (e) => {
                              const on = e.target.checked;
                              setFallbackOn((prev) => (on ? [...new Set([...prev, cls.id])] : prev.filter((id) => id !== cls.id)));
                              setDirty(true);
                              setFailed(false);
                              setSaveError("");
                            },
                          }),
                          t[cls.labelKey],
                        ],
                      }, cls.id);
                    }),
                  }),
                  react_jsx_runtime.jsx("p", {
                    className: "dshfs-hint",
                    children: t.fallbackOnHint,
                  }),
                ],
              }),
         ] }),
react_jsx_runtime.jsx(Section, { id: "proxy", title: (t as any).sec_proxy, defaultOpen: true, children: proxySectionChildren({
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
                  setEngineEgress({ ...engineEgress, [id]: mode });
                  setDirty(true);
                  setFailed(false);
                  setSaveError("");
                },
                onChangeBrowserEgress: (id, mode) => {
                  setBrowserEgress({ ...browserEgress, [id]: mode });
                  setDirty(true);
                  setFailed(false);
                  setSaveError("");
                },
                browserWindowMode,
                onChangeBrowserWindowMode: (id, mode) => {
                  // 空串 = 清掉该项（跟随档位默认），不是写一个 "auto" 把默认值冻进配置。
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
                onProbe: () => { void runProbe(); },
                pool,
                poolBusySlot: poolBusy,
                poolMessage: poolMsg,
                follow,
                onFollowRefresh: () => { void refreshFollow(); },
                onPoolRefresh: () => { void refreshPool(); },
                onPoolHeaded: (slotKey) => { void escalateSlot(slotKey); },
              }) }),
react_jsx_runtime.jsx(Section, { id: "slotOrder", title: (t as any).sec_slotOrder, defaultOpen: false, children: slotOrderSectionChildren({
  t,
  disabled: !ready || saving,
  slotLabels: { web: t.tagValue.tag_slot_web, news: t.tagValue.tag_slot_news, baike: t.tagValue.tag_slot_baike, wiki: t.tagValue.tag_slot_wiki, image: t.tagValue.tag_slot_image, video: t.tagValue.tag_slot_video, shorts: t.tagValue.tag_slot_shorts, dev: t.tagValue.tag_slot_dev },
  engineLabel: (id) => {
    const hit = ENGINES.find((engine) => engine.id === id);
    return hit ? hit.label : id;
  },
  preferredSources,
  onMove: (slot, net, engine, delta) => {
    // 0.41.85（R8 / task_8.5）：相邻交换只重排该格候选池；顺序回到默认时自动删掉该格覆盖。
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
  },
}) }),
react_jsx_runtime.jsx(Section, { id: "behavior", title: t.sec_behavior, defaultOpen: false, children: [
              react_jsx_runtime.jsx("div", {
                className: "dshfs-field",
                children: [
                  react_jsx_runtime.jsx("div", {
                    className: "dshfs-label",
                    children: t.safeSearchLabel,
                  }),
                  react_jsx_runtime.jsx("select", {
                    className: "dshfs-select",
                    value: safeSearch,
                    disabled: !ready || saving,
                    onChange: (e) => setSafeSearch(e.target.value),
                    children: [
                      react_jsx_runtime.jsx("option", { value: "off", children: t.safeSearchOff }, "off"),
                      react_jsx_runtime.jsx("option", { value: "moderate", children: t.safeSearchModerate }, "moderate"),
                      react_jsx_runtime.jsx("option", { value: "strict", children: t.safeSearchStrict }, "strict"),
                    ],
                  }),
                  react_jsx_runtime.jsx("p", {
                    className: "dshfs-hint",
                    children: t.safeSearchHint,
                  }),
                ],
              }),
              react_jsx_runtime.jsx("div", {
                className: "dshfs-field",
                children: [
                  react_jsx_runtime.jsx("div", {
                    className: "dshfs-label",
                    children: t.bingMarketLabel,
                  }),
                  react_jsx_runtime.jsx("select", {
                    className: "dshfs-select",
                    value: bingMarket,
                    disabled: !ready || saving,
                    onChange: (e) => setBingMarket(e.target.value),
                    children: [
                      react_jsx_runtime.jsx("option", { value: "zh-CN", children: t.marketZhCN }, "zh-CN"),
                      react_jsx_runtime.jsx("option", { value: "zh-TW", children: t.marketZhTW }, "zh-TW"),
                      react_jsx_runtime.jsx("option", { value: "en-US", children: t.marketEnUS }, "en-US"),
                      react_jsx_runtime.jsx("option", { value: "en-GB", children: t.marketEnGB }, "en-GB"),
                      react_jsx_runtime.jsx("option", { value: "ru-RU", children: t.marketRuRU }, "ru-RU"),
                      react_jsx_runtime.jsx("option", { value: "ja-JP", children: t.marketJaJP }, "ja-JP"),
                      react_jsx_runtime.jsx("option", { value: "de-DE", children: t.marketDeDE }, "de-DE"),
                      react_jsx_runtime.jsx("option", { value: "fr-FR", children: t.marketFrFR }, "fr-FR"),
                      react_jsx_runtime.jsx("option", { value: "es-ES", children: t.marketEsES }, "es-ES"),
                      react_jsx_runtime.jsx("option", { value: "ko-KR", children: t.marketKoKR }, "ko-KR"),
                    ],
                  }),
                  react_jsx_runtime.jsx("p", {
                    className: "dshfs-hint",
                    children: t.bingMarketHint,
                  }),
                ],
              }),
              // SearXNG 实例三态区块:常驻显示——公网 SearXNG 在很多地区直连不可达,
              // 用户需要先配好本地/自定义实例再切引擎,不应要求先选中 searxng 才能配置。
              react_jsx_runtime.jsx(
                "div",
                {
                  className: "dshfs-field",
                      children: [
                        react_jsx_runtime.jsx("div", {
                          className: "dshfs-label",
                          children: t.searxngInstancesLabel,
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
                            react_jsx_runtime.jsx("option", { value: "public", children: t.searxngModePublic }, "public"),
                            react_jsx_runtime.jsx("option", { value: "local", children: t.searxngModeLocal }, "local"),
                            react_jsx_runtime.jsx("option", { value: "custom", children: t.searxngModeCustom }, "custom"),
                          ],
                        }),
                        react_jsx_runtime.jsx("p", {
                          className: "dshfs-hint",
                          children: t.searxngModeHint,
                        }),
                        react_jsx_runtime.jsx("div", {
                          className: "dshfs-label",
                          children: t.searxngLanguageLabel,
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
                          children: ["auto", "zh-CN", "zh-TW", "en", "ja", "ko", "ru", "de", "fr", "es", "all"].map((v) =>
                            react_jsx_runtime.jsx(
                              "option",
                              { value: v, children: v === "auto" ? t.searxngLanguageAuto : v },
                              v
                            )
                          ),
                        }),
                        react_jsx_runtime.jsx("p", {
                          className: "dshfs-hint",
                          children: t.searxngLanguageHint,
                        }),
                        searxngMode === "local"
                          ? react_jsx_runtime.jsx("input", {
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
                              },
                            })
                          : null,
                        searxngMode === "custom"
                          ? react_jsx_runtime.jsx("textarea", {
                              className: "dshfs-input",
                              rows: 4,
                              placeholder: t.searxngCustomPh,
                              value: searxngInstancesText,
                              disabled: !ready || saving,
                              style: { height: "auto", minHeight: "88px", paddingTop: "8px", paddingBottom: "8px", fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: "13px", resize: "vertical" },
                              onChange: (e) => {
                                setSearxngInstancesText(e.target.value);
                                setDirty(true);
                                setFailed(false);
                                setSaveError("");
                              },
                            })
                          : null,
                        searxngMode === "custom" && !searxngInstancesText.trim() && provider === "searxng"
                          ? react_jsx_runtime.jsx("p", {
                              className: "dshfs-hint",
                              style: { color: "#b26a00", whiteSpace: "normal" },
                              children: t.searxngCustomEmptyWarn,
                            }, "searxng-custom-empty-warn")
                          : null,
                        searxngMode === "local"
                          ? react_jsx_runtime.jsx("p", {
                              className: "dshfs-hint",
                              children: t.searxngLocalHint,
                            })
                          : null,
                        react_jsx_runtime.jsx("div", {
                          className: "dshfs-footer",
                          children: [
                            react_jsx_runtime.jsx("button", {
                              className: "dshfs-btn",
                              type: "button",
                              disabled: !ready || saving || searxngProbing,
                              onClick: () => {
                                void runSearxngProbe();
                              },
                              children: searxngProbing ? t.searxngProbing : t.searxngProbe,
                            }, "searxng-probe-btn"),
                            // 区内保存按钮:探测/改列表后不用滚到卡片底部找保存
                            react_jsx_runtime.jsx("button", {
                              className: "dshfs-btn",
                              type: "button",
                              disabled: !ready || saving || !dirty,
                              onClick: () => {
                                void save();
                              },
                              children: saving ? t.saving : t.save,
                            }, "searxng-save-btn"),
                          ],
                        }),
                        searxngProbeResults && searxngProbeResults.length > 0
                          ? react_jsx_runtime.jsx(
                              "div",
                              {
                                children: searxngProbeResults.map((r, i) =>
                                  react_jsx_runtime.jsx(
                                    "div",
                                    {
                                      style: { display: "flex", alignItems: "center", gap: 8 },
                                      children: [
                                        react_jsx_runtime.jsx(
                                          "p",
                                          {
                                            className: "dshfs-hint",
                                            style: { color: r.ok ? "#1a7f37" : "#c62828", whiteSpace: "normal", margin: 0, flex: "1 1 auto", minWidth: 0 },
                                            children: searxngProbeLine(r),
                                          },
                                          "searxng-probe-" + i
                                        ),
                                        // 健康实例行尾加「设为首选」:一点即切换端点,再保存生效
                                        r.ok && r.url
                                          ? react_jsx_runtime.jsx("button", {
                                              className: "dshfs-btn",
                                              type: "button",
                                              style: { height: 26, padding: "0 10px", fontSize: 12, flexShrink: 0 },
                                              disabled: !ready || saving,
                                              onClick: () => {
                                                useAsPrimary(r.url);
                                              },
                                              children: t.searxngUsePrimary,
                                            }, "searxng-probe-use-" + i)
                                          : null,
                                      ],
                                    },
                                    "searxng-probe-row-" + i
                                  )
                                ),
                              },
                              "searxng-probe-results"
                            )
                          : null,
                        searxngPrimaryHint
                          ? react_jsx_runtime.jsx("p", {
                              className: "dshfs-hint",
                              style: { color: "#b26a00", whiteSpace: "normal" },
                              children: searxngPrimaryHint,
                            }, "searxng-primary-hint")
                          : null,
                      ],
                    },
                    "searxng-field"
                  ),
              react_jsx_runtime.jsx("div", {
                className: "dshfs-field",
                children: [
                  react_jsx_runtime.jsx("div", {
                    className: "dshfs-label",
                    children: t.cacheTtl,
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
                    },
                  }),
                  react_jsx_runtime.jsx("p", {
                    className: "dshfs-hint",
                    children: t.cacheTtlHint,
                  }),
                ],
              }),
         ] }),
react_jsx_runtime.jsx(Section, { id: "keys", title: t.sec_keys, defaultOpen: true, children: [
              react_jsx_runtime.jsx("div", {
                className: "dshfs-field",
                children: [
                  react_jsx_runtime.jsx("div", {
                    className: "dshfs-label",
                    children: t.apiKeys,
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
                    },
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
                    },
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
                    },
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
                    },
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
                    },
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
                    },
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
                    },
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
                    },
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
                    },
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
                    },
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
                    },
                  }),
                  react_jsx_runtime.jsx("p", {
                    className: "dshfs-hint",
                    children: t.deepseekToolsBaseUrl,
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
                    },
                  }),
                  react_jsx_runtime.jsx("p", {
                    className: "dshfs-hint",
                    children: t.deepseekToolsBaseUrlHint,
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
                    },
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
                    },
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
                    },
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
                    },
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
                    },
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
                    },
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
                    },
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
                    },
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
                    },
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
                    },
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
                    },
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
                    },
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
                    },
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
                    },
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
                    },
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
                    },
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
                    },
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
                    },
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
                    },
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
                    },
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
                    },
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
                    },
                  }),
                  react_jsx_runtime.jsx("p", {
                    className: "dshfs-hint",
                    children: t.keysHint,
                  }),
                  react_jsx_runtime.jsx("div", {
                    className: "dshfs-fieldRow",
                    children: [
                      react_jsx_runtime.jsx("label", {
                        className: "dshfs-label",
                        children: t.keyStorage,
                      }),
                      react_jsx_runtime.jsx("select", {
                        className: "dshfs-select dshfs-keyStorage",
                        value: keyStorage,
                        disabled: !ready || saving,
                        onChange: (e) => {
                          setKeyStorage(e.target.value);
                          setDirty(true);
                          setFailed(false);
                          setSaveError("");
                        },
                        children: [
                          react_jsx_runtime.jsx("option", { value: "credentials", children: t.keyStorageCred }),
                          react_jsx_runtime.jsx("option", { value: "settings", children: t.keyStorageSettings }),
                        ],
                      }),
                    ],
                  }),
                  react_jsx_runtime.jsx("p", {
                    className: "dshfs-hint",
                    children: keyStorage === "credentials" ? t.keyStorageCredHint(credConfigured) : t.keyStorageSettingsHint,
                  }),
                ],
              }),
         ] }),
react_jsx_runtime.jsx(Section, { id: "platform", title: t.sec_platform, defaultOpen: false, children: [
              react_jsx_runtime.jsx("div", {
                className: "dshfs-field",
                children: [
                  react_jsx_runtime.jsx("div", {
                    className: "dshfs-label",
                    children: t.platformSearch,
                  }),
                  react_jsx_runtime.jsx("div", {
                    className: "dshfs-platforms",
                    children: [
                      ["github", "GitHub"], ["v2ex", "V2EX"], ["bilibili", "Bilibili"], ["reddit", "Reddit"],
                      ["hn", "Hacker News"], ["stackoverflow", "Stack Overflow"], ["wikipedia", "Wikipedia"], ["npm", "npm"],
                      ["youtube", "YouTube"], ["vimeo", "Vimeo"],
                    ].map(([id, label]) =>
                      react_jsx_runtime.jsx("label", {
                        className: "dshfs-platform",
                        children: [
                          react_jsx_runtime.jsx("input", {
                            type: "checkbox",
                            checked: platforms.includes(id),
                            disabled: !ready || saving,
                            onChange: (e) => {
                              setPlatforms((prev) =>
                                e.target.checked ? [...prev, id] : prev.filter((p) => p !== id)
                              );
                              setDirty(true);
                              setFailed(false);
                              setSaveError("");
                            },
                          }),
                          label,
                        ],
                      }, id)
                    ),
                  }),
                  react_jsx_runtime.jsx("p", {
                    className: "dshfs-hint",
                    children: t.platformHint,
                  }),
                ],
              }),
         ] }),
react_jsx_runtime.jsx(Section, { id: "block", title: t.sec_block, defaultOpen: false, children: [
              react_jsx_runtime.jsx("div", {
                className: "dshfs-field",
                children: [
                  react_jsx_runtime.jsx("label", {
                    className: "dshfs-platform",
                    children: [
                      react_jsx_runtime.jsx("input", {
                        type: "checkbox",
                        checked: blockSystemSearch,
                        disabled: !ready || saving,
                        onChange: (e) => {
                          setBlockSystemSearch(e.target.checked);
                          setDirty(true);
                          setFailed(false);
                          setSaveError("");
                        },
                      }),
                      t.blockSystemSearch,
                    ],
                  }),
                  react_jsx_runtime.jsx("p", {
                    className: "dshfs-hint",
                    children: t.blockSystemSearchHint,
                  }),
                ],
              }),
              react_jsx_runtime.jsx("div", {
                className: "dshfs-field",
                children: [
                  react_jsx_runtime.jsx("label", {
                    className: "dshfs-platform",
                    children: [
                      react_jsx_runtime.jsx("input", {
                        type: "checkbox",
                        checked: autoRestoreOnDispose,
                        disabled: !ready || saving,
                        onChange: (e) => {
                          setAutoRestoreOnDispose(e.target.checked);
                          setDirty(true);
                          setFailed(false);
                          setSaveError("");
                        },
                      }),
                      t.autoRestoreOnDispose,
                    ],
                  }),
                  react_jsx_runtime.jsx("p", {
                    className: "dshfs-hint",
                    children: t.autoRestoreOnDisposeHint,
                  }),
                  takeoverStatus && takeoverStatus.ran
                    ? react_jsx_runtime.jsx("p", {
                        className: "dshfs-hint" + (takeoverStatus.state === "dangling" ? " dshfs-danger" : ""),
                        children: (takeoverStatus.state === "dangling" ? t.takeoverDangling : takeoverStatus.state === "foreign" ? t.takeoverForeign : t.takeoverOk) +
                          ((takeoverStatus.search && takeoverStatus.search.value) || (takeoverStatus.fetch && takeoverStatus.fetch.value)
                            ? " — " + t.takeoverPinnedBy + ": " +
                              [takeoverStatus.search ? "searchProvider=" + (takeoverStatus.search.value || "-") + " (" + takeoverStatus.search.kind + ")" : "",
                               takeoverStatus.fetch ? "fetchProvider=" + (takeoverStatus.fetch.value || "-") + " (" + takeoverStatus.fetch.kind + ")" : ""]
                                .filter(Boolean).join(", ")
                            : ""),
                      })
                    : null,
                ],
              }),
         ] }),
react_jsx_runtime.jsx(Section, { id: "fetch", title: t.sec_fetch, defaultOpen: false, children: [
              react_jsx_runtime.jsx("div", {
                className: "dshfs-field",
                children: [
                  react_jsx_runtime.jsx("label", {
                    className: "dshfs-platform",
                    children: [
                      react_jsx_runtime.jsx("input", {
                        type: "checkbox",
                        checked: fetchTakeover,
                        disabled: !ready || saving,
                        onChange: (e) => {
                          setFetchTakeover(e.target.checked);
                          setDirty(true);
                          setFailed(false);
                          setSaveError("");
                        },
                      }),
                      t.fetchTakeover,
                    ],
                  }),
                  react_jsx_runtime.jsx("p", {
                    className: "dshfs-hint",
                    children: t.fetchTakeoverHint,
                  }),
                ],
              }),
              react_jsx_runtime.jsx("div", {
                className: "dshfs-field",
                children: [
                  react_jsx_runtime.jsx("label", {
                    className: "dshfs-platform",
                    children: [
                      react_jsx_runtime.jsx("input", {
                        type: "checkbox",
                        checked: browserFetchTier,
                        disabled: !ready || saving,
                        onChange: (e) => {
                          setBrowserFetchTier(e.target.checked);
                          setDirty(true);
                          setFailed(false);
                          setSaveError("");
                        },
                      }),
                      t.browserFetchTier,
                    ],
                  }),
                  react_jsx_runtime.jsx("p", {
                    className: "dshfs-hint",
                    children: t.browserFetchTierHint,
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
                    },
                  }),
                  react_jsx_runtime.jsx("p", {
                    className: "dshfs-hint",
                    children: t.browserFetchAllowHostsHint,
                  }),
                ],
              }),
              react_jsx_runtime.jsx("div", {
                className: "dshfs-field",
                children: [
                  react_jsx_runtime.jsx("label", {
                    className: "dshfs-platform",
                    children: [
                      react_jsx_runtime.jsx("input", {
                        type: "checkbox",
                        checked: advanceFetchEnabled,
                        disabled: !ready || saving,
                        onChange: (e) => {
                          setAdvanceFetchEnabled(e.target.checked);
                          setDirty(true);
                          setFailed(false);
                          setSaveError("");
                        },
                      }),
                      t.advanceFetchEnabled,
                    ],
                  }),
                  react_jsx_runtime.jsx("p", {
                    className: "dshfs-hint",
                    children: t.advanceFetchEnabledHint,
                  }),
                ],
              }),
              react_jsx_runtime.jsx("div", {
                className: "dshfs-field",
                children: [
                  react_jsx_runtime.jsx("label", {
                    className: "dshfs-platform",
                    children: [
                      react_jsx_runtime.jsx("input", {
                        type: "checkbox",
                        checked: advanceFetchAllowPrivate,
                        disabled: !ready || saving,
                        onChange: (e) => {
                          setAdvanceFetchAllowPrivate(e.target.checked);
                          setDirty(true);
                          setFailed(false);
                          setSaveError("");
                        },
                      }),
                      t.advanceFetchAllowPrivate,
                    ],
                  }),
                  react_jsx_runtime.jsx("p", {
                    className: "dshfs-hint",
                    children: t.advanceFetchAllowPrivateHint,
                  }),
                ],
              }),
              react_jsx_runtime.jsx("div", {
                className: "dshfs-field",
                children: [
                  react_jsx_runtime.jsx("label", {
                    className: "dshfs-platform",
                    children: [
                      react_jsx_runtime.jsx("input", {
                        type: "checkbox",
                        checked: bridgeRestrictLoopback,
                        disabled: !ready || saving,
                        onChange: (e) => {
                          setBridgeRestrictLoopback(e.target.checked);
                          setDirty(true);
                          setFailed(false);
                          setSaveError("");
                        },
                      }),
                      t.bridgeRestrictLoopback,
                    ],
                  }),
                  react_jsx_runtime.jsx("p", {
                    className: "dshfs-hint",
                    children: t.bridgeRestrictLoopbackHint,
                  }),
                ],
              }),
         ] }),
              react_jsx_runtime.jsx("div", {
                className: "dshfs-resultRow",
                children: [
                  failed
                    ? react_jsx_runtime.jsx("span", {
                        className: "dshfs-failed",
                        children: saveError ? t.saveFailedDetail(saveError) : t.saveFailed,
                      })
                    : null,
                  testResult
                    ? react_jsx_runtime.jsx("span", {
                        className: testResult.ok ? "dshfs-testOk" : "dshfs-failed",
                        children: testResult.ok
                          ? t.testOk(testResult)
                          : t.testFail(testResult.error),
                      })
                    : null,
                ],
              }),
              !ready
                ? react_jsx_runtime.jsx("p", {
                    className: "dshfs-hint",
                    children: t.unavailable,
                  })
                : null,
react_jsx_runtime.jsx(Section, { id: "update", title: t.sec_update, defaultOpen: false, children: [
              react_jsx_runtime.jsx("div", {
                className: "dshfs-footer",
                children: [
                  react_jsx_runtime.jsx("div", {
                    className: "dshfs-footerLeft",
                    children: [
                      react_jsx_runtime.jsx("span", { className: "dshfs-version", children: "v" + PLUGIN_VERSION }),
                      updateInfo && updateInfo.ok && updateInfo.hasUpdate && !updateInfo.installable
                        ? react_jsx_runtime.jsx("a", {
                            className: "dshfs-updatePill",
                            href: updateInfo.updateUrl,
                            target: "_blank",
                            rel: "noopener noreferrer",
                            title: t.updateAvailable(updateInfo.current, updateInfo.latest),
                            children: [
                              react_jsx_runtime.jsx("svg", {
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
                                  strokeLinejoin: "round",
                                }),
                              }),
                              t.hasUpdate,
                            ],
                          })
                        : react_jsx_runtime.jsx("button", {
                            className: "dshfs-updatePill",
                            type: "button",
                            title: updateInfo && updateInfo.ok && updateInfo.hasUpdate ? t.updateAvailable(updateInfo.current, updateInfo.latest) : undefined,
                            onClick: updateInfo && updateInfo.ok && updateInfo.hasUpdate ? runUpdate : runCheckUpdate,
                            disabled: upgrading || checkingUpdate || saving || !ready,
                            children: [
                              react_jsx_runtime.jsx("svg", {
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
                                  strokeLinejoin: "round",
                                }),
                              }),
                              upgrading
                                ? t.upgrading
                                : checkingUpdate
                                  ? t.checkingUpdate
                                  : updateInfo && updateInfo.ok && updateInfo.hasUpdate
                                    ? t.hasUpdate
                                    : t.checkUpdate,
                            ],
                          }),
                      updateInfo && updateInfo.ok
                        ? updateInfo.upgraded
                          ? react_jsx_runtime.jsx("span", {
                              className: "dshfs-updateOk",
                              children: t.upgradeDone(updateInfo.latest),
                            })
                          : updateInfo.hasUpdate
                            ? updateInfo.installable
                              ? null
                              : react_jsx_runtime.jsx("span", {
                                  className: "dshfs-version",
                                  children: t.upgradeLinkMode,
                                })
                            : react_jsx_runtime.jsx("span", {
                                className: "dshfs-updateOk",
                                children: t.updateLatest(updateInfo.current),
                              })
                        : updateInfo && !updateInfo.ok
                          ? react_jsx_runtime.jsx("span", {
                              className: "dshfs-failed",
                              children: updateInfo.upgradeFailed ? t.upgradeFailed(updateInfo.upgradeFailed) : t.updateCheckFailed,
                            })
                          : null,
                    ],
                  }),
                  react_jsx_runtime.jsx("div", {
                    className: "dshfs-footerRight",
                    children: [
                  react_jsx_runtime.jsx("button", {
                    className: "dshfs-btn",
                    type: "button",
                    onClick: runTest,
                    disabled: testing || testingAll || saving || !ready,
                    children: testing ? t.testing : t.testEngine,
                  }),
                  // 全引擎测试按钮:原 free_search_test 工具的用户自用入口
                  react_jsx_runtime.jsx("button", {
                    className: "dshfs-btn",
                    type: "button",
                    onClick: () => {
                      void runTestAllEngines();
                    },
                    disabled: testingAll || testing || saving || !ready,
                    children: testingAll ? t.testingAll : t.testAllEngines,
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
                    children: t.useBing,
                  }),
                  react_jsx_runtime.jsx("button", {
                    className: "dshfs-btn",
                    type: "button",
                    onClick: discard,
                    disabled: saving || !dirty,
                    children: t.discard,
                  }),
                  // G2：常规改动早就按字段落盘了，这颗按钮只剩两件事——
                  // 补写不参与即改即存的字段（密钥/凭据中心），以及失败后的手动重试。
                  syncPhase === "error" || syncPhase === "conflict"
                    ? react_jsx_runtime.jsx("button", {
                        className: "dshfs-btn dshfs-syncRetry",
                        type: "button",
                        onClick: () => {
                          if (syncPhase === "conflict") { autoBaseRef.current = null; void load(); }
                          else void ensureAutoSave().retry();
                        },
                        disabled: !ready,
                        title: syncNotice || void 0,
                        children: t.syncRetry,
                      })
                    : null,
                  react_jsx_runtime.jsx("button", {
                    className: "dshfs-btn dshfs-save",
                    type: "button",
                    onClick: save,
                    disabled: saving || !ready,
                    children: saving ? t.saving : t.allSync,
                  }),
                ],
              }),
              // 全引擎测试结果:逐行列出(✓绿/✗红/–灰)，占满整行宽度
              testAllResults && testAllResults.length > 0
                ? react_jsx_runtime.jsx("div", {
                    style: { width: "100%", display: "flex", flexDirection: "column", gap: 2 },
                    children: [
                      testAllResults.map((r, i) =>
                      react_jsx_runtime.jsx(
                        "p",
                        {
                          className: "dshfs-hint",
                          style: {
                            color: r.status === "ok" ? "#1a7f37" : r.status === "disabled" ? "#888" : "#c62828",
                            whiteSpace: "normal",
                            margin: 0,
                          },
                          children:
                            r.status === "ok"
                              ? `✓ ${r.engine}: ${r.results}${r.engineUsed && r.engineUsed !== r.engine ? ` via ${r.engineUsed}` : ""}${r.sampleTitle ? ` · "${String(r.sampleTitle).slice(0, 40)}"` : ""}`
                              : r.status === "disabled"
                                ? `– ${r.engine}: disabled`
                                : `✗ ${r.engine}: ${r.error ?? "fail"}`,
                        },
                        "test-all-" + i
                      )
                    ),
                    // 建议式禁用清单:本次失败的引擎默认勾选,「应用禁用」并入 disabledEngines 并置 dirty(由保存落盘)
                    Object.keys(suggestSelection).length > 0
                      ? react_jsx_runtime.jsx("div", {
                          style: { display: "flex", alignItems: "center", flexWrap: "wrap", gap: 10, marginTop: 6 },
                          children: [
                            react_jsx_runtime.jsx("p", {
                              className: "dshfs-hint",
                              style: { margin: 0, whiteSpace: "normal", width: "100%" },
                              children: t.disableSuggestHint,
                            }, "suggest-hint"),
                            ...Object.keys(suggestSelection).map((engine) =>
                              react_jsx_runtime.jsx("label", {
                                style: { display: "inline-flex", alignItems: "center", gap: 4, fontSize: 13, cursor: "pointer" },
                                children: [
                                  react_jsx_runtime.jsx("input", {
                                    type: "checkbox",
                                    checked: suggestSelection[engine] !== false,
                                    onChange: (e) => {
                                      setSuggestSelection({ ...suggestSelection, [engine]: e.target.checked });
                                    },
                                  }),
                                  engine,
                                ],
                              }, "suggest-" + engine)
                            ),
                            react_jsx_runtime.jsx("button", {
                              className: "dshfs-btn",
                              type: "button",
                              style: { height: 26, padding: "0 10px", fontSize: 12 },
                              disabled: saving || !ready,
                              onClick: () => {
                                const selected = Object.keys(suggestSelection).filter((engine) => suggestSelection[engine] !== false);
                                if (selected.length > 0) {
                                  setDisabledEngines([...new Set([...disabledEngines, ...selected])]);
                                  setDirty(true);
                                  setFailed(false);
                                  setSaveError("");
                                }
                                setSuggestSelection({});
                              },
                              children: t.applyDisable,
                            }, "suggest-apply"),
                          ],
                        }, "test-all-suggest")
                      : null,
                    ],
                  }, "test-all-results")
                : null,
              ],
            })
         ] }),
          ],
        })
      : null,
    ],
  });
}
