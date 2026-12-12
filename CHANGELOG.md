## 0.41.4 — 严格模式误判 + 相关性守卫双向失效 + bing 降级兜底

三处缺陷同源：`advanced_search` 报
`engine "bing" returned an invalid response (returned 0 results) — no fallback was attempted
because you named it explicitly`，而调用方**从未传过 `engine`**。拆开看是三条独立问题。

### 1. 设置里的首选引擎被当成「显式点名」（`src/index.ts`）

`preferred` 由 `request.engine` 与 `cfg.provider` 两个来源合并而成，**出处在此丢失**；严格分支
只判 `preferred !== "auto"`，于是设置里的 `provider: bing` 也走进严格模式 —— 失败后 chain 里
只有它自己，报错还说「你点名的」，与系统提示词「If the preferred engine fails, fallback uses: …」
自相矛盾。改为保留出处（`explicitEngine` / `preferredIsExplicit`）：**只有模型真传了 `engine`
才是严格请求**；配置来源失败后照常走回退链，链尾报错改为
`engine "<x>" (configured as your preferred engine) … ; fallback chain exhausted: a -> b -> c.`
并列出已试引擎。

⚠ **对外契约变化**：`test/strict-engine.test.mjs` 里锁死源码的
`const allowFallback = request\.allowFallback === true` 已升级为
`request.allowFallback === true || !preferredIsExplicit`。这是契约升级（出处判据），不是绕过。
显式传 `engine` 的路径行为逐字不变。

### 2. 相关性守卫双向失效（`src/util/relevance.ts`）

同一判据在长查询上过严、在降级 SERP 上过松，必须分两个方向加约束：

- **防误杀**：新增中文填充二元组停用表（是什/什么/么东/东西/怎么/如何/…），token 生成时剔除，
  剔空则回退原集；命中率门槛 `0.5 → 0.34`。修 `ntstatus 0xE0000008 是什么东西` 这类查询 ——
  旧判据 `matched(1)/usable(6)=0.17` 把 10 条真相关 NTSTATUS 页面判成 0 结果。
- **防放行**：新增标题强命中**比例**门 `titleMatched.size >= max(1, ceil(usable.length*0.25))`
  （`usable >= 4` 时）。降级 SERP 只命中首个 token 的形态（搜 `exit code …` 却返回 10 条
  「exit 词典」页）会因此被拦。

两组真机样本已入库为 fixture（`test/lib/bing-serp-relevant.json` / `-degraded.json`，各 10 条），
断言「回退任一方向即变红」。

> 与计划的一处实测偏离：原方案写「比例分支仅在 `usable >= 3` 时启用」。但填充词剔除后
> NTSTATUS 样本的 usable 只剩 2 个 token，命中 1 个过不了 `min(2, usable)`，而比例分支被
> 长度门挡在外面 —— 仍然误杀。故比例分支**不设长度门**（短查询由 `matched.size` 分支兜住）。

### 3. bing 降级识别 + 浏览器档接续

- **识别**（`src/engines/free/bing.ts`）：命中无关不再 `return { sources: [] }`，改
  `throw` 带 `low-relevance` 的错。此前它被记成 `returned 0 results` → 归到
  `invalid-response`，而该类的语义是「引擎/上游 schema 变了」，把排障方向带偏了
  （真实原因是服务端把 10 个 `b_algo` 换成了无关页）。
- **分类**（`src/engines/route.ts`）：新增失败类 `low-relevance`，`FAILURE_CLASSES` /
  `DEFAULT_FALLBACK_ON` / `FAILURE_CLASS_LABELS` 同步；识别串排在 `invalid-response` **之前**。
  **不设冷却**（降级是服务端临时态，锁死 bing 会让用户以为引擎坏了）。
- **接续档**（`bing_browser`）：`SERP_ENGINES.bing` 选择器经真机取证 ——
  `#b_results > li.b_algo` 命中 10 行，`h2` / `h2 a[href]` / `.b_caption p` 各 10/10，10 条真链。
  新增 `CONTINUATION_ONLY_ENGINES`：**既不在** auto 链（否则用户什么都没点就开窗）、
  **也不在** `EXPLICIT_ONLY_ENGINES`（否则接续路径会被自己拦住）。只在
  `low-relevance && engine === "bing" && 档就绪 && 未禁用` 时定向 `splice` 到 `qi+1`，一次性。
  浏览器档未就绪则照常走回退链，Note 里明示降级原因。
- **出口**：`bing_browser` 落 `cn.bing.com`（国内直连可达），加进
  `NEVER_PROXY_BROWSER_ENGINES` 硬闸 —— 经海外代理反而更容易拿到降级页。

回归：`test/strict-config-preferred.test.mjs`（四种来源组合）、`test/failure-class.test.mjs`（7 例）、
`test/bing-browser-continuation.test.mjs`（10 例）、`test/relevance.test.mjs`（+4 例，旧 9 例不动）、
`test/strict-engine.test.mjs`（+2 例）。全量 `npm test`：**648 pass / 0 fail**
（改动前基线 621 pass / 0 fail）。

## 0.41.3 — Bocha 引擎恒失败：成功码 200 被当错误，错误文本取错字段

`bocha` 在有效 key、上游正常的情况下**每一次**都失败，点名时报
`Bocha API error 200: `。两处都在 `src/engines/keyed/domestic.ts` 的 `searchBocha`：

- **成功码判反**：博查 `/v1/web-search` 成功返回 `{"code":200,...}`，而代码写的是
  `data.code !== 0` 即抛错 —— 于是**每一个成功响应都被判成失败**，引擎恒不可用；
  点名时（strict 语义）还不许回退，调用方只能看到这条错。改为 `code !== 0 && code !== 200`
  判错（`0` 与 `200` 都是成功位，下游有的网关会把 200 归一成 0）。
- **错误文本取错字段**：API 的错误信息在 `msg`，代码读的是 `data.message` ——
  所以报告人看到的错误尾巴是空的。改为 `data.msg ?? data.message ?? ""`。

回归：`test/bocha-envelope.test.mjs` 三例走真实搜索路径（挂载插件 → `advanced_search.execute`
→ `provider.search` → `searchBocha`，`fetch` 桩），断言 200 成功信封解析出两条结果、
`code=0` 同样按成功处理、403 的 `msg` 文本必须透出。回滚该修复后前两例转红。

## 0.41.2 — 撤销 0.41.1 的浏览器档排除（依赖态不该参与可用性隐藏）

0.41.1 把「缺 `dsh-browser-cdp`」并入 `ENGINE_KEY_REQUIREMENTS`，让九家浏览器档在依赖未就位时
从提示词与手册里整体消失。方向错了，本版原地撤销。

- **为什么错**：`disabledEngines` / 无 key 是**用户可控的资格**（填个 key 就能用），
  而 `dsh-browser-cdp` 是**环境态**（装个依赖就能用）。把后者当资格隐藏，结果是
  九个**完全免 key** 的引擎在依赖未装时全部消失 —— 用户反而看不到「装个依赖就能用」的入口。
  依赖未就位时的正确行为是**照常列出**：点名后 `provider.search` 抛 `gateClosedReason`
  （"browser tier is on but dsh-browser-cdp is not-installed"），那句报错本身就是可执行指引。
- **撤销范围**：删 `EngineKeyRequirement.requiresBrowserTier` 字段、删 `for (e of BROWSER_TIER_ENGINES)`
  的注册循环、删 `browserTierOpenNow()`（连同它每次刷新一次 `force: true` 依赖探测的开销）、
  删 `refreshKeyPresence` 里的 `browserOpen` 计算与早退分支；`import` 去掉 `BROWSER_TIER_ENGINES`
  （re-export 保留，审计用例仍要跨表比对）。
- **保留**：`missingEnginePrereq` 只判「缺 key / 缺第二凭据 / 缺实例池 / 缺本机 CLI」四类 ——
  即 0.41.0 划定的范围。浏览器档从此**不在**这张表里，依赖装没装都照常出现在提示词与手册。
- **文案**：`Explicit-selection-only engines (...) run only when named explicitly ... (some of them bill per search)`
  这句保留 —— 它对浏览器档是中性描述，不再暗示「九个都要收费」。
- **回归反转**：`test/manual-engines-scope.test.mjs` 的 0.41.1 两例改名为 0.41.2 并反转断言 ——
  「依赖未就位 → 仍然点名」「依赖就位 → 同样在列表」；新增第三例「无 key 时浏览器档照列，
  同时对照付费档仍被隐藏」，把「两类前置不可混为一谈」钉死在测试里。
- **计数**：`pnpm test` → 618 tests / 618 pass / 0 fail（较 0.41.1 增 1 例）；`lib/index.js` 464.95 kB
  （比 0.41.1 的 465.55 kB 小 0.6 kB，即被删掉的那段依赖探测与注册逻辑）。

> 版本三处同源（`package.json` / `provider-update.ts` / `client/ui.ts` / `star-row-copy.ts`）
> 由 `test/version-sync.test.mjs` 钉死为 0.41.2。


## 0.41.0 — 翻页（page）· 条数上限 20 · 提示词按 key/勾选动态裁剪

计划：`.agents/plans/union-search-pagination-engine-visibility`（spec/findings/checklist/tasks 四件套）。
四条需求来自同一轮对话：翻页增强、`maxResults` 抬到 20、无 key 引擎从提示词隐去、未勾选引擎也不得进提示词。

- **翻页（`page`）**：`advanced_search` 新增 `page`（1 起）。**九家浏览器档**与 **so360** 真生效
  （`serp.ts` 的 `buildUrl(q, page)` 早已实现 `pn`/`start`/`offset`，本次只补接线：
  `searchBrowserProvider` 末位加 `page`、`index.ts` 派发点补实参、`searchSo360` 末位加 `page` 并把 URL 拼装抽成纯函数
  `so360SearchUrl`）。`page=1`/缺省时**不写进请求体**，与旧行为逐字段一致。
- **缓存键补 page**：`buildCacheKey` 增加第 7 维。否则 `page=2` 会命中 `page=1` 的缓存并原样返回同一批结果，
  表现为「翻页没生效」，而真实原因是缓存键缺维度 —— 这是本版最容易踩的坑。
- **bing 明确不做翻页**：四组真机实测（`count=10/20/30/50` 均只回 10 条 `li.b_algo`；`first=1/11/21/31/41`
  无 cookie 时结果集完全相同；`first=11&FORM=PERE` 带 cookie 仍 10/10 重合；`first=11&FPIG=<sb_pagN 令牌>&FORM=PORE`
  带 Referer 依旧重合；`format=rss&first=11` 全程只有 1 个 `<item>`）。结论写进 `bing.ts` 顶部注释防止日后重做。
  ddg / ddg-lite / sogou 本机不可达、无证据，按证据门禁不写 live 路径。
- **`maxResults` 上限 10 → 20**：`rawSearch` 与 `advanced_search` 两处夹值同步放开，schema 描述改为
  `"default 5, max 20; most engines cap a page at 10"`。`platform_search` / `video_search` 仍夹 10（平台 API 决定条数，不在本次范围）。
- **请求 N 实得 M 的如实回报**：成功路径追加 note（追加而非覆写，保留 fallback Note 与各引擎自带 content）。
  不自动抓多页凑数 —— 浏览器档单页实测 28–30 s，两页会吃穿 45 s 抓取预算。
  **收口修正（同日）**：初版对所有引擎都写 `pass a higher page to fetch more`，这对 `bing` 是**假指引**
  （它的四条通道实测全无效，见上），模型照做只会反复要 page=3/4 并拿到同一批 URL。
  更严重的是初版还会对**没有真翻页**的引擎写 `from page 2` —— 那是替引擎撒谎。
  现抽出纯函数 `buildPaginationNote`，先判「这个引擎到底认不认 page」，再决定怎么说：
  ① 只有支持翻页的引擎（九家浏览器档 + `so360`）才写 `from page N` 并给「换更高 page」的建议；
  ② 无视 `page` 的引擎（`bing`/`ddg`/`ddg-lite`/`sogou`/`sogou-video`）→ 写 `page=N was ignored because
  this engine does not support pagination`，**条数拿满时也会说**（否则模型以为翻页成功，这正是
  「看起来翻了但内容重复」的根因）；
  ③ 其余未接 `page` 的引擎（付费 API / 垂直档）→ 写 `page=N was ignored because this engine has no
  pagination support`，既不说 `from page N` 也不给翻页建议。
  新增 `test/pagination-note.test.mjs`（9 例）离线钉死三种分支，含一条**自证防回归**：
  任何引擎的 note 都不得同时出现「真翻页」与「被忽略」两种矛盾断言。
  导出面新增 `buildPaginationNote` 一项，基线同步。
- **提示词按 key 动态裁剪**：新增 `ENGINE_KEY_REQUIREMENTS`（29 个引擎 → 必需环境变量）与异步探测
  `refreshKeyPresence`（**三源判定**：本条目 config 字段（`baiduApiKey` 等，覆盖设置页直存 / legacy 迁移 / patch 写死）
  OR `process.env` OR 凭据中心 `credentials.resolve`，任一有值即视为可用）。
  **只收录「无 key 必失败」的引擎**：exa/tavily/keenable/firecrawl/parallel 自带 keyless 额度、anysearch 有匿名额度，
  一律不进表（藏了反而是错）；degoog（实例池）与 agy（本机 CLI）虽不看 key 但同样「缺前置必失败」，
  用 `configArray` / `requiresCli` 纳入同一张表（见下方补包）。探测结果存同步快照，`refreshPrompt` 据此把无 key 引擎从
  `Enabled engines` 隐去，隐藏段**只报数量不点 id**：`N more enabled engine(s) need an API key or prerequisite
  before they can run - ask the user before naming one.`；缺 `baidu` 时另加一句
  `For Baidu results use baidu_browser (keyless).`
  ⚠️ 早期实现写的是 `Hidden until an API key is configured (do not name them): <21 个 id>` —— 一边要求
  「不要点名」一边把全部死 id 逐字列出，自相矛盾且白占上下文（真机审计发现，本版已改）。同理
  `Model-based search engines (…)` 那一行原先取 `enabledAll` 里的显式专用档、**不过 key 闸**，
  导致 `yandex_api / yuanbao / specstream / tapline / agy` 这些无 key 必失败的 id 换个位置继续被点名；
  现改为 `explicitOnlyAvailable`（同过 `missingEnginePrereq`）。
  审计后口径：**无 key 引擎在提示词与手册的全文里零点名**，由 `test/manual-engines-scope.test.mjs`
  的两条「全文零点名」用例钉死（按独立 token 匹配，`so360` 不会误伤 `so360-baike`）。
  **只改展示面**：`disabledEngines` 持久配置、回退链、引擎测试一概不动；快照未就绪时不过滤（宁可多列一个，
  也不要在冷启动瞬间清空列表）。挂载时经 `sctx.effect` 异步补探一次，设置变更回调里再探一次。
- **手册 `engines` 主题遵守勾选**（需求 4）：旧版把 `FREE_ENGINES` / `ALL_ENGINES` 两个**静态常量**直接倒给模型 ——
  用户取消勾选 N 个引擎后，模型调一次 `search_fetch_tool_manual(topic:"engines")` 就能拿回全部 69 个 id。
  现在 `Free keyless` 按 `enabledAll` 过滤、`Every known id` 整句删除改成 `Enabled ids (pass as engine):`；
  `blockSystemSearch` / `browserTierEnabled=false` 的联动自动生效（`enabledAll` 已过 `effectiveDisabledEngines`）。
  **失败路径保留全量**：`engine:` 拼错时的 `unknown-engine` 报错仍列全部已知 id —— 那是一次性诊断输出，用户需要正确拼写。
- **工具面预算**：新增 `page` 参数 + 拉长 `maxResults` 描述后，`test/tool-face.test.mjs` 一度报 2371 > 2300；
  同步压缩 `advanced_search` 的 `timeRange` / `engine` / `allowFallback` 三条描述（细节本来就已在 `HELP_TOPICS`
  的 `time-filters` 主题里），最终 **2262** 字符（基线 2181，预算 2300）。
- **可用性判据补包（同日补）**：初版的 `ENGINE_KEY_REQUIREMENTS` 只判「有没有 key」，漏了三类同样「没配置就必然失败」的引擎，
  并漏了手册主题那一路的过滤。补齐如下：
  - **手册 `engines` 主题也过 key 判据**：初版该主题只过滤「设置页勾选」，模型调一次 `search_fetch_tool_manual(topic:"engines")`
    仍能把 `baidu` 这类必然失败的 id 捡回去，与系统提示词的隐藏自相矛盾。现在两处共用 `missingEnginePrereq`
    （提到 `apply` 闭包层，杜绝各写一份而漂移）；隐藏项**只报数量不列 id**，否则等于又把死 id 塞回上下文。
  - **第二凭据**：`google` 要 key + `googleCseId`(cx)、`yandex_api` 要 key + `yandexFolderId` —— 只有 key 没有第二凭据时
    必然报错，初版会把它们误当可用。表项新增 `alsoRequires`。
  - **非 key 前置**：`degoog`（`degoogInstances` 为空即不可用）、`agy`（本机无 CLI 即不可用）——初版把它们排除在表外，
    结果是提示词里天天挂着一个调不通的选项。表项新增 `configArray` / `requiresCli`。
  - **`KEY_REF_MAP` 补齐 14 个 key**：0.25.0–0.38.0 阶梯新增的 `braveApiKey`/`serperApiKey`/`outcrawlApiKey`/`googleCseApiKey`/
    `yandexApiKey`/`yuanbaoApiKey`/`specstreamApiKey`/`taplineApiKey`/`tinyfishApiKey`/`jinaApiKey`/`zhipuApiKey`/`bochaApiKey`/
    `metasoApiKey`/`grokApiKey` 一直不在白名单里，`credentialsStatus` 只报 19 家 → 设置页对这些引擎无法显示「已配置」，
    用户分不清「没填」与「填了没生效」。现 **33/33 与 `Config` 的 `*.role("secret")` 字段一一对应**（已用脚本对账）。
  - `ENGINE_KEY_REQUIREMENTS` 加显式 `EngineKeyRequirement` 类型标注（四种形态共存时 TS 会做字面量联合推断，
    否则 `requirement.env` 报「属性不存在」）；顺手修掉一处 `missingKey` 与 `enabledAvailable` 挤在同一行的排版。
- **测试**：新增 `test/manual-engines-scope.test.mjs`（13 例：勾选过滤 / 不再倒全量 / Free keyless 过滤 /
  `blockSystemSearch` 与 `browserTierEnabled` 联动 / 无 key 隐藏 + 百度指引句 / env 有 key 时恢复 /
  **config 字段有 key 时也恢复**（三源判定不能只做 env）/ keyless 引擎永不因缺 key 被隐藏 /
  手册主题同套隐藏 + 隐藏项不列 id / 手册面 keyless 不误藏 / 第二凭据缺失仍算不可用 / degoog 实例池与 agy CLI）；
  `test/so360.test.mjs` 增 1 例钉住 `so360SearchUrl` 的 `pn` 时机与非法值归一。
  全量 **611** 例全绿（新增 23 例：manual-engines-scope 13 + so360 1 + pagination-note 9）。
- **导出面**：新增 `so360SearchUrl` 与 `buildPaginationNote`（`test/fixtures/exports-baseline.txt` 同步 +2）——
  翻页是「参数有没有拼对」的问题、note 是「模型据此决定要不要继续翻」的唯一依据，
  都抽纯函数才能离线钉住，不必真网络。

> 版本三处同源（`package.json` / `provider-update.ts` / `client/ui.ts` / `star-row-copy.ts`）由
> `test/version-sync.test.mjs` 钉死为 0.41.0。

- **发布状态**：已 `npm publish --registry=https://registry.npmjs.org`（本机 `npm whoami` = `drscrewdriver`），
  `dist-tags.latest` = 0.41.0，shasum `6e40de23de834d0fe9efe3ede52b67ed2aa1f3ab`。
  desktop profile 已精确钉版 `0.41.0`（`package.json` 与 `pnpm-lock.yaml` 同步，非 `^` 区间），
  `bin/verify-install.mjs` 三项对账 PASS（pin == repo == installed，`lib/index.js` 字节一致），
  `bin/deploy-lib.mjs --dry-run` 钉版闸放行。**重启宿主后生效**。
  注：`npmmirror` 当时尚未同步 0.41.0，安装走官方源 `--registry` 逃生门；镜像滞后不影响已装产物。
- **已知偏离**：包门禁 V1（`package.json` 与 `dsh.plugin.json` 版本一致）在本仓**长期不适用**——
  本仓自始无 `dsh.plugin.json`，已发布的 0.40.0 tgz 内同样没有，且自有 29 仓中另有 11 仓同样缺该清单。
  V2/V3/V4/V6a/V6b 全绿；V1 为既有生态状态，非本版引入。

## 0.40.0 — 槽模型与垂直档矩阵（kind→slot 改名 · 8 外源 SERP 档 · 4 wiki/dev HTTP 档 · sogou-video 真链 · 浏览器槽矩阵骨架）

计划：`.agents/plans/union-search-verticals`（Phase 0–6，spec/checklist/tasks/findings 四件套）。本版按 **R7 证据门禁**（spec §6）实现：仅 E1 格可写选择器并接线主线；E2 格只写 `buildUrl` 骨架、标 `pending-evidence` 不入主线；E3 格只登记 `blocked` 文案、不发请求。

- **槽（slot）模型（Phase 2）**：引擎标签第四轴 `kind` → `slot`，八值闭集 `web,news,baike,wiki,image,video,shorts,dev`（缺省 `web`，轴末位）；`tags.ts` 导出 `Slot`/`SLOT_ORDER`/`SLOT_DEFAULT`/`SLOT_LABELS`/`slotOf`/`filterEnginesBySlot`/`slotCounts`，host+client 共用；`client/ui.ts` 双语 `tagAxisTitle.slot` + `tag_slot_*` 八值。新增 `test/slots.test.mjs`（闭集/缺省/每槽计数/wiki≠baike）。
- **8 个外源免 key SERP 档（Phase 1）**：`yahoo`/`yahoojp`/`seznam`/`naver`/`daum`/`bilibili`/`googlenews`/`mwmbl`（对齐 free-search-mcp engines-serp），各带抽取器 + 离线 fixture；`test/more-serp.test.mjs` 注册与抽取双断言。
- **sogou-video 真链 HTTP 档（Phase 3a）**：`/vc/np` 小写 RFC4648 base32 解出真链（本机探针 20/20 全解），降级方案（站内 URL）不再需要；DDG 反爬启发式收敛到 `engine ∈ {ddg, ddg-lite}`（`fetchHtml` 第 5 参），`csdn` 经 `fetchRawWithRetry` 天然不触发风控。
- **4 个 wiki/dev 槽 HTTP 档（Phase 3b）**：`wikipedia`（复用 `platform.ts`，wiki 槽，默认 proxy）、`stackoverflow`（dev 槽，uniqueSources 去重）、`csdn`（`so.csdn.net/api/v3/search` JSON，剥 `ops_request_misc`/`utm_*`/`request_id`/`spm` 追踪参）、`so_51cto`（dev 槽，反爬壳 `blocked`，只登记不发请求）。七点接线逐字一致（route/common+proxy-panel/tags/index 两处 dispatch/ui/exports-baseline/test）；`minRows` 基线 news5/baike3/wiki3/image8/video8/dev5。
- **浏览器槽矩阵骨架（Phase 4）**：`serp.ts` 导出 `SERP_SLOTS`/`SlotSerpSpec`/`SLOT_SERP`（四家 × 十二格声明式矩阵）/`buildSlotUrl`/`listSlotSerp`/`slotSerpMayHaveSelectors`；无 E1 格**不注册进 `ALL_ENGINES`**（避免幽灵引擎），blocked 格只给 `status`/`evidence`/`blockedReason`/`wallMarkers`，E2 格给 `buildUrl` 不给选择器；`test/browser-slot-matrix.test.mjs` 六断言（闭集/门禁非 E1 无选择器/矩阵完备/covered-by-http/buildSlotUrl/谷歌 udm 不串档）。
- **摸底探针（Phase 5）**：新增 `bin/probe-verticals.mjs`（读 `lib/index.js`，真实网络跑 HTTP 垂直档 + 遍历 `SLOT_SERP` 元数据，出 ok/degraded/blocked 三态 Markdown），报告落 `docs/verticals-probe.md`；探针走 `pnpm run probe:verticals`，**不进离线 `pnpm test` 门禁**（依赖外网）。实测：so360 全线 + csdn 稳定出真链；global 档（wikipedia/googlenews）在本机无代理下 blocked 属环境性，非代码缺陷。
- **计数与门禁**：`ALL_ENGINES` 65 → 69，`FREE_ENGINES` 32，`BROWSER_TIER_ENGINES` 9；`exports-baseline.txt` 随 Phase 1–5 逐名同步；`engine-tags` §1/§6=69、§8 slot 闭集含 dev/wiki；`proxy.test` `PROXY_ENGINES` 加 `wikipedia`；`proxy-panel-audit` 客户端 `EGRESS_HTTP_DEFAULT_PROXY`/`EGRESS_HTTP_HARD_GATE` 与 host 表逐字对齐。

> 版本三处同源（`package.json` / `provider-update.ts` / `client/ui.ts` / `star-row-copy.ts`）由 `test/version-sync.test.mjs` 钉死为 0.40.0。

## 0.39.0 — 浏览器档硬化收口（google_hk / 落点 / 兜底 / 语言 / 文案 / AI 摘要 / 出口分层）

计划：`.agents/plans/browser-search-hardening`（Phase A–H，rc.0 → rc.5 阶梯收口）。
本版只改本仓，**未碰 `dsh-browser-cdp`**。

- **`google_hk_browser`（rc.0）**：HK 域显式落点，与 `google_browser` 同档（外网 / 有头 / 代理），
  只差落点；同步进 `BROWSER_TIER_ENGINES` / `EXPLICIT_ONLY` / `EGRESS` 三处与客户端列表。
- **`SerpEngine.warmup`（rc.0）**：引擎可以先「预热」再搜（google 走 `https://www.google.com/ncr`，
  先拿 `SEARCH_SAMESITE` cookie 再打 `/search`，否则无头必撞 `/sorry/`）。预热失败不阻断搜索，
  只记 note。
- **`empty-serp` 带落点（rc.1）**：报错消息追加 `(landed on <finalUrl>)`，只在落点真的变了时拼，
  省掉「明明有结果却报空」的瞎猜。
- **`humanCheck` 假阴性兜底（rc.2）**：新增 `detectBaiduVerifyWall()`（`ds_svcp.html` /
  `bioc-static` / `wappass` / `verify.baidu.com` + 三段文案），并把判定改成
  `detected === false` 时跑**全引擎** fallback（`detectAll`）——探针说「不是墙」但页面明确是墙时，
  以页面为准。`detected === true` 的优先级不变。
- **yandex 语言（rc.2）**：`yandexLang()` 按 `DSH_LANG` / `DSH_LOCALE` → `browserSearchLang` → `en`
  解析，归一化成两字母；URL 拼 `lang=` 且不挤掉 `&p=` 分页。
- **bot-wall 文案（rc.3）**：说清「滑块得**人工**拖」和「过完**同一个 profile** 直接重试即可」。
- **百度 AI 摘要（rc.4，默认关）**：`RowKind` 增 `"ai"`；`aiWaitMs`（默认 `0` = 完全跳过）用
  **一次有界重渲染**近似等待（transport 没有 `waitForSelector`，且本计划禁止改 cdp），
  硬上限 8s；AI 文本只进 `notes`（`百度 AI 摘要（未经核实）：…`）**绝不进 `sources`**。
- **代理需求三分层（rc.5）**：`MUST_PROXY` / `MUST_DIRECT` / `PREFER_DIRECT` 三张表 +
  `browserEgressTier()`（零行为变化）；`browserEgressVerdict()` 在派发前给
  `proxy-required` / `proxy-forbidden` / `proxy-suggested` 三种诊断（**不再静默直连**）；
  面板侧对「硬闸引擎被显式写成 proxy」给黄色警告（共享纯模块 `src/egress-tiers.ts`）。

导出面 182 → 188 项（`MUST_*_BROWSER_ENGINES` ×3、`browserEgressTier`、`browserEgressVerdict`、
`egressConflictWarnings`），`test/fixtures/exports-baseline.txt` 已同步。

测试 **548/548**（基线 532 → 548：+2 落点、+3 百度验证、+2 yandex、+1 bot-wall 文案、
+5 百度 AI、+10 出口分层；另含计数型断言随表同步）。`tsc` host/client 双份无输出。

> 备注：rc 编号与计划表差一档（计划把 G 记作 rc.5、H 记作 rc.6，实际 G=rc.4、H=rc.5），
> 因为 rc.2 一档合并了 B+C 两个 Phase。详见 `findings-G.md` / `findings-H.md`。

## 0.39.0-rc.5 — 代理需求三分层 + 出口诊断（Phase H）

计划：`.agents/plans/browser-search-hardening` Phase H（task_H.1–H.3）。

- **三分层写进代码（H.1，零行为变化）**：新增 `MUST_PROXY_BROWSER_ENGINES` /
  `MUST_DIRECT_BROWSER_ENGINES` / `PREFER_DIRECT_BROWSER_ENGINES` 与纯函数
  `browserEgressTier()`。三张表与既有表**同源**（外网档 / 国内硬闸），互斥、并集正好覆盖
  `BROWSER_TIER_ENGINES` 全量——单测同时守「不漏」与「不出现幽灵 id」。
  `PREFER_DIRECT` **当前是空集**：yandex 实测直连可用，但默认出口仍是 proxy，把它迁进来
  会改变默认行为，留给 0.40（表已就位，迁移只需改一张表）。执行闸仍是
  `resolveBrowserEgress`（硬闸 > 显式 > 默认表 > 直连），本 rc 不动它。
- **出口诊断（H.2）**：新增 `browserEgressVerdict()`，在浏览器档派发前跑一次。
  - `must-proxy` 且没有代理 → `proxy-required`：**不再静默直连**（DNS 被污染时「加载失败」
    会把人引向查网络而不是查配置），回退链照常继续，提示语带引擎名与原因。
  - `must-direct` 却被显式写成 `proxy` → `proxy-forbidden`：硬闸本来就会忽略它，但
    「配了不生效」必须说出来，否则用户只会觉得「这引擎怎么突然不行了」。
  - `prefer-direct` 且本次失败 → `proxy-suggested`（只是提示，不拦请求）。
  设置页「测试引擎」同样先过这道诊断，返回原因而不是干跑一次。
- **面板冲突告警（H.3）**：新增共享纯模块 `src/egress-tiers.ts` 的
  `egressConflictWarnings()`（宿主与 client 共用同一份实现，避免第三份清单漂移）；
  面板在「有生效代理候选」且「硬闸引擎被显式配成 proxy」时显示一条黄色警告。无候选、
  或没写 proxy 时不渲染——宁可不报，也不要每次打开面板都弹一句废话。
- 导出面 **+6**（`MUST_*_BROWSER_ENGINES` ×3、`browserEgressTier`、`browserEgressVerdict`、
  `egressConflictWarnings`），`test/fixtures/exports-baseline.txt` 已同步（182 → 188 项，
  增量全部是本次新增；逐名相等门禁见 `test/export-surface.test.mjs`）。

单测 10 条（`test/browser-egress-tier.test.mjs`）：三表同源 / 互斥且覆盖全量 / 分类与归一化 /
`proxy-required` / 有代理放行 / `proxy-forbidden` / 无矛盾不打扰 / `proxy-suggested` 不拦 /
冲突告警命中 / 四种无冲突零告警。全量 **548/548 绿**。

> 计划台的 rc 编号与实际发布差一档（计划把 G 记作 rc.5、H 记作 rc.6，实际 G 发在 rc.4）：
> 原因是 rc.2 一档合并了 B+C 两个 Phase。以 CHANGELOG 与 tag 为准。

## 0.39.0-rc.4 — 百度 AI 摘要（假异步，默认关）

计划：`.agents/plans/browser-search-hardening` Phase G（task_G.1–G.3）。

- **`RowKind` 增 `"ai"`**：百度 AI 摘要块与普通结果卡共用 `.c-container`、但没有可点真链，
  靠类名（`ai-summary` / `aianswer` / `deepsearch-ai` 等）单独归类。`"ai"` **不进**默认
  `includeKinds=["web"]`，所以默认行为零变化；带真链的 AI 卡（引用来源卡）会被正确标成
  `ai` 而不是 `web`/`aggregate`。
- **`aiWaitMs`（默认 `0` = 完全跳过）**：AI 摘要是「假异步」——首屏 HTML 里没有它，几秒后
  才由页面 JS 插入。transport 只有 `fetchRenderedHtml`/`resolveUrl`、**没有 `waitForSelector`**
  （本计划明令不碰 `dsh-browser-cdp`），所以「等待」用**一次有界重渲染**近似：睡 `aiWaitMs`
  后整页再取一次，只捡 AI 文本。硬上限 `Math.min(aiWaitMs, 8000)`；失败/超时只记 note，
  不影响已有结果；`signal` 中断时等待立刻返回。
- **AI 文本只进 `notes`，绝不进 `sources`**：格式 `百度 AI 摘要（未经核实）：<截断 300 字>`。
  无 AI 块时不产生任何 note（不留噪音）。
- 主抓取请求体抽成 `mainReq` 供重渲染复用，保证两次请求的出口/窗口形态/头逐字段一致。

单测 5 条（`test/browser-serp.test.mjs`）：AI 卡判 `ai` 且默认不进 sources / `aiWaitMs=0`
零额外请求零 note / 首屏无 AI 时重渲染一次取到文本 / 重渲染仍无 AI 只记一句 / 重渲染失败
不抛错。全量 **537/537 绿**。

## 0.39.0-rc.3 (2026-12-04)
**撞墙文案补「怎么过、过完怎么办」（缺口 D）。**

旧文案只**指路**（「去 ego-LITE 那个窗口过一下」），没说两步关键动作，于是用户过完
验证码仍然不知道下一步该干什么：

- **滑块得用手拖**：程序模拟的拖拽轨迹过不去（百度/Google 都看轨迹与时间分布）。这是
  事实说明，不是能力声明——本插件不做、也不打算做程序化过验证码。
- **过完之后什么都不用重配**：同一 profile（同一槽位的 Chrome）会被复用，cookie 已落地，
  直接重试这次搜索即可。

单测断言 message 同时含 `slider` / `by hand` / `reused` / `retry` 四个关键词——
只写「能过了」而不写「然后呢」等于没写。

> 客户端文案：计划 D.1 要求同步 `src/client/ui.ts` 与 locale。**实做范围缩小并说明原因**：
> 客户端的 bot-wall 只是一张失败分类表里的标签（`classBotWall`，用于筛选），它**从不渲染
> 这条 message**；在那里加一条 locale 键会是**没人读的死文案**（还要在九份 locale 里同步
> 维护）。所以本条只落 host 侧 message，客户端零改动——locale 键集合因此天然保持一致。

门禁：`tsc -p tsconfig.host.json` 无输出；浏览器档 + bot-wall 两套件 49/49。

## 0.39.0-rc.2 (2026-12-04)
**humanCheck 假阴性兜底 + yandex 语言参数（缺口 B、C）。**

> ⚠ 阶梯合并说明：计划里 B 是 rc.2、C 是 rc.3。两者落在同一片代码（`serp.ts` 的
> 判定段与 yandex 的 `buildUrl`）和同一个测试文件里，机械拆成两个提交会让其中一个
> 提交自身跑不过测试，**二分价值为零**。所以合并为 rc.2，后续 rc 顺延（rc.3 = D、
> rc.4 = G、rc.5 = H，收口仍是 0.39.0）。这是对计划的显式偏离，不是漏做。

### B. humanCheck 假阴性兜底

**根因（不是猜测，是时序）**：百度是**导航到 `ds_svcp.html` 之后**才渲染滑块 UI，而
transport 的探针在 t≈0ms 就跑——那一刻 DOM 里没有任何验证特征，`detected:false` 是
必然结果。旧代码在 `detected === false` 时**只给 google** 跑 fallback，于是百度滑块页
一路落进 `empty-serp`，被报成「选择器 0 命中」，排查方向直接跑偏。

- 新增 `detectBaiduVerifyWall(finalUrl, html)`，紧邻 `detectGoogleWall`：
  认落点 `ds_svcp.html` / `bioc-static.cdn.bcebos.com` / `wappass.baidu.com` /
  `verify.baidu.com`，文本兜底「百度安全验证」「拖动滑块匹配曲线」「校验失败，请再试一次」。
  落点判定不依赖 DOM，所以能补上探针的假阴性。
- `wall` 判定抽成 `detectAll()`（google → baidu → 国内关键词）：
  `detected === true` 时仍直接采信 `hc.kind`（页面内判定最准，优先级不变），
  `detected === false` 与「humanCheck 缺席」都跑全部 fallback。
- 单测 5 条：滑块页命中、正常 SERP 不误伤、裸 URL 不命中（仍是 empty-serp）、
  google `/sorry/` 在 `detected:false` 下仍被识别、`detected:true` 时采信探针不跑 fallback。

### C. yandex 语言

- 新增 `yandexLang(env, override)`：优先级 `DSH_LANG` → `DSH_LOCALE` → `cfg.browserSearchLang`
  → 兜底 `"en"`。兜底不选 `"ru"`：yandex 默认就是俄文，兜成 ru 等于没改。
- 归一化只取前 2–3 个字母并小写（`zh-CN` → `zh`）：yandex 的 `lang` 认两字母码，
  传 `zh-CN` 它不认、会静默退回默认。
- yandex 的 `buildUrl` 拼 `lang=`，原有 `&p=` 分页逻辑保持不变。
- 新配置 `browserSearchLang`（`z.string().default("").volatile()`，空 = 按 env 推断），
  在两条 dispatch 路径（主搜索 + 设置页「测试引擎」）注入 `setBrowserSearchLang`。
- ⚠ 导出面：`yandexLang` 进 `lib/index.js` 具名导出（纯函数，要能单测），
  已同步 `test/fixtures/exports-baseline.txt`；按导出面门禁的约定这是「新增导出须说明」，
  此处即说明。
- 单测 3 条：优先级四档、归一化三种写法、URL 带 `lang=zh` 且第二页 `&p=1` 未被挤掉。

门禁：`tsc` 双 tsconfig 无输出；`npm test` 全部通过（浏览器档/导出面/版本同源三套件均已复跑）。

## 0.39.0-rc.1 (2026-12-04)
**`empty-serp` 报错带上落点（缺口 A，真 bug）。** 抽取 0 命中最常见的原因是页面被重定向
（地区页 / 免责页 / 验证页 / 首页），但旧文案只说「the browser landed on a non-result page」，
一个字都不给实际落点——排查于是照着「选择器改版了」一路空转。

- `serp.ts` 的 `empty-serp` 分支拼上 `(landed on <finalUrl>)`，复用同函数内 `bot-wall` 分支
  已算好的 `landed` 变量（`finalUrl ?? url`），零额外请求。
- 只在 `landed !== "" && landed !== url` 时拼接：落点等于请求地址时不加后缀，
  否则每条空结果都拖一串「落点=自己」的噪音。
- 单测两条（落点不同 → 含落点；落点相同 → 不含）。第二条的断言用 `\(landed on ` 而不是
  `landed on`——基础文案里本来就有 "the browser landed on a non-result page"，松正则会把
  基础文案误判成后缀（第一版就踩了，跑出来红）。
- 门禁：`tsc` 双 tsconfig 无输出；`npm test` 534/534（基线 532 + 新 2 条）。

## 0.39.0-rc.0 (2026-12-04)
**在途改动收口：`google_hk_browser` + `warmup` 预热机制。** 这两件事 2026-12-04 已实装并用真机验过，
但一直躺在工作区未提交（13 文件 / 6594 行 diff），版本停在 0.38.0。先收口再开新 phase，
否则后面的改动会和它混在同一批 diff 里，出问题无法二分。

- 新引擎 `google_hk_browser`（SERP 键 `google_hk`）：显式走 `www.google.com.hk` 的 udm=14 Web 档。
  单开一个引擎而不是给 google 加参数——`.com` 与 `.com.hk` 是**两个不同的落点**，不是同一件事的两个名字：
  代理出口在 HK/SG 时 `.com` 会被服务端 302 到 `.com.hk`，所以「要 .com 结果」和「要 HK 本地结果」是两种意图。
  真机（有头 + socks5）：`.com.hk` 直搜 20 rows，无需预热。显式点名才跑，不进自动回退链。
- 新字段 `SerpEngine.warmup`：搜索前先在同一 transport 会话里导航一趟预热 URL。
  为什么是独立字段而不是拼进 `buildUrl`——Google 的 No-Country-Redirect 是**状态建立**动作，不是 URL 参数：
  实测 `.com/search?…&ncr=1` 照旧 302 到 `.com.hk`；先导航 `.com/ncr` 再搜才真留在 `www.google.com`。
  `google_browser` 已配 `warmup: "https://www.google.com/ncr"`。
- 预热失败**不阻断**搜索：落点可能被重定向但结果仍可能有效，改为在 `notes` 里记一句
  「会话预热失败（…）：… —— 落点可能被服务端重定向，结果按实际落点为准」。
- 注册面同步（六张表 + 客户端列表）：`BROWSER_PROVIDER_IDS` / `BROWSER_TIER_ENGINES` /
  `EXPLICIT_ONLY_ENGINES` / `OFFSHORE_BROWSER_ENGINES` / `DEFAULT_BROWSER_EGRESS` / `ENGINE_TAGS` /
  `FREE_ENGINES` / `ALL_ENGINES` / 客户端 `ENGINES` / `EGRESS_BROWSER_DEFAULT_PROXY`。
  计数型断言跟着改：引擎矩阵 55→56，浏览器档 8→9（外网档 5→6）。
- 门禁：`tsdown` 构建通过；`npm test` **532/532** 通过；`tsc -p tsconfig.host.json` 与
  `tsc -p tsconfig.client.json` 均无输出。
- 顺手清掉一处假变更：这 13 个文件曾被整文件改成 CRLF（6594 行 diff 里 6431 行是换行差），
  已把只差换行的行还原成 HEAD 形态，真实内容 diff 收敛为 **196 增 / 33 删**，可逐行 review。
- **发布状态**：`npm publish --tag rc` 本次执行（本机 `npm whoami` 对 registry.npmjs.org = `drscrewdriver`）。
## 0.38.0 (2026-12-03)
**14 引擎阶梯收口（0.25.0 → 0.38.0，一引擎一 minor）。** 逐个落地的引擎与门禁：

- 0.25.0 `degoog`（自建实例池，仿 searxng 冷却语义；无实例=不可用）、0.26.0 `brave_api`、
  0.27.0 `serper`、0.28.0 `outcrawl`、0.29.0 `google`（CSE，key+cx 双凭据）、
  0.30.0 `yandex_api`、0.31.0 `yuanbao`、0.32.0 `specstream`、0.33.0 `tapline`、
  0.34.0 `tinyfish`、0.35.0 `jina`、0.36.0 `wechat`、0.37.0 `toutiao`、0.38.0 `agy`。
- 命名避让：Brave/Yandex 官方 API 用 `brave_api`/`yandex_api`——`brave`/`yandex` 在
  `REQUIRES_BROWSER_ENGINES`（egress 拒发表）里，同名会被 HTTP 路径直接拒发。
- 注册面（每档同一批）：`ALL_ENGINES` 41→55、`FREE_ENGINES`（免 key 四档）、`TIME_ENGINES`（8 档）、
  `EXPLICIT_ONLY_ENGINES`（7 档：yandex_api/yuanbao/specstream/tapline/agy/wechat/toutiao）、
  `NEVER_PROXY_ENGINES`（yuanbao/wechat/toutiao 国内直连硬闸）、`ENGINE_TAGS` 四轴矩阵、
  `settings.ts` 字段、`KEY_REF_MAP`、两处 dispatch（主搜索 + `runEngineTest`）、客户端 `ENGINES` 表。
- `DEFAULT_FALLBACK_ORDER` 只收 `degoog`（免费、无 key）；付费档留在 `ALL_ENGINES` 尾部，
  避免自动链把按量计费引擎排到前面——这是 checklist S1 要求写明的判定，不是沉默。
- 门禁：`pnpm typecheck` 双 tsconfig 全绿；`pnpm test` 529 例通过（基线 454 + 新增 14 档 75 例）；
  `engine-tags` §1/§6 计数 41→55；`export-surface` 零漂移（新引擎函数不进 `src/index.ts` 导出面，
  因此单测走「公共表 + 源码接线」双面断言，详见 `HANDOFF.md`）。
- **发布状态**：npm `publish` 未执行（本机 `npm whoami` = ENEEDAUTH，无机上凭据），
  git tag 阶梯 `v0.25.0-rc.1` … `v0.38.0` 已全部打好；补一次 `npm login` 后
  `npm publish --tag rc` / `npm publish` 即可补齐发布面。

## 0.24.11-rc.1 (2026-12-03)
**按引擎钉窗口形态（`browserWindowMode`）。** 0.24.9 只是把三态**透传**下去，用谁的值由档位一刀切；
这一版给用户按引擎选择的落点。

- 新配置 `browserWindowMode: Record<engineId, "auto"|"headless"|"headed">`（`z.dict`，空表 = 全按档位默认）。
  优先级：`browserWindowMode[engine]` > 档位默认（外网 headed / 国内 auto）。
- 键与值都归一化（`" YANDEX_BROWSER ": " Headless "` 也认）；空串不覆盖；认不出的值不推翻默认，
  但**必须留 note**——静默忽略会让面板显示"已设置"而行为没变。
- 面板新增「本引擎窗口形态」逐引擎下拉（auto/headless/headed + 空=默认）。选空 = 从配置里删掉该项，
  不是把当前默认值冻进配置。附 Google 的 reCAPTCHA 指引（撞墙改 headed、过一次再重试）。
- **回退了一个错误判断**：原计划要在这一版做「外网引擎独占槽 `engine:<id>`」，复核 cdp 池语义后否决——
  同槽键 = 同实例同 profile，**共享槽正是 cookie 跨引擎复用的载体**；按引擎拆槽等于每个引擎各背一份 profile，
  内存翻倍且每份都要重新登录。槽键继续只由出口（direct/proxy）决定。
- 门禁：browser-egress 增 4 例（显式压过默认 / 空与非法值 / 键值归一化 / 槽键不受形态影响）；460/460 通过。

## 0.24.10-rc.1 (2026-12-03)
**新增 `google_browser`（Google，udm=14 Web 档）。** 这是本插件第一个「上网必须走代理 + 自带验证码墙判据」的浏览器引擎。

- **udm=14 而不是普通 /search**：Web-only 结果页 DOM 更小、JS 依赖更少，无头下 reCAPTCHA 命中率最低；
  代价是拿不到图片/视频/知识面板卡（搜索场景只用 web 结果）。URL 带 `num=10` 与 `start=` 翻页偏移。
- **显式点名才跑**：进 `BROWSER_PROVIDER_IDS` / `ALL_ENGINES` / `FREE_ENGINES` / `BROWSER_TIER_ENGINES`，
  但同时进 `BROWSER_EXPLICIT_ONLY` 与 `EXPLICIT_ONLY_ENGINES`，**不进** `BROWSER_FALLBACK_ENGINES`——
  自动回退链里跑外网浏览器等于「用户什么都没点就开窗」。
- **验证码墙单独判**：`detectGoogleWall` 认三种形态（落点 `/sorry/`、落点 `consent.google.com`、
  DOM 里的 `g-recaptcha`/unusual traffic），命中报 `bot-wall` 而不是 `empty-serp`。
  这一步很重要：报成空数组会把「被 Google 拦了」误诊成「选择器失效」。
- **外网档位**：进 `OFFSHORE_BROWSER_ENGINES` 与 `DEFAULT_BROWSER_EGRESS`（默认走代理），
  窗口形态先沿用档位默认（外网 = headed）；按引擎的形态开关在 0.24.11 落地。
- 面板：引擎列表加 Google · 浏览器档条目（含「默认无头、需要人眼过验证码时切有头」的说明）；
  代理表把它列进「默认 proxy」那一组。
- 门禁：browser-serp 增 4 例（注册/显式点名、udm=14 URL 与三卡抽取、/sorry/ → bot-wall、
  consent → bot-wall）；browser-provider / browser-tier-audit / browser-egress / engine-tags 的
  档位与矩阵期望值 7 → 8。⚠️ 选择器尚未在真机校准（本机直连 Google 超时、profile 无可用代理）。

## 0.24.9-rc.1 (2026-12-02)
**浏览器档的窗口形态跟随 dsh-browser-cdp 1.22.0 的三态：`headless` 从布尔扩成 `auto | headless | headed`（可选，缺省 `auto`），布尔写法继续兼容。**

- 跨插件契约（`BrowserFetchService.quickSearchOptions.headless`）：`boolean | BrowserWindowMode`。
  本插件只**透传**，判定在 transport —— 但透传本身以前是错的：只认 `=== false`，于是
  `'headless'`（钉死无头、撞墙也不弹窗）会被**静默丢掉**，上层以为配了不弹窗，实际撞墙照样弹窗。
- 整条链一起改，绝不留一半：主抓取（`browserSearch`）、brave 真链解析（`resolveTrackingRows`）、
  provider 出口（`searchBrowserProvider` 的 `egress`）、`resolveUrl` 契约，四处同一套归一化。
- 档位映射更新：外网档 `false` → `"headed"`；国内/未知档 `true` → `"auto"`（语义不变：
  无头起步、撞墙可升级，但不再与「钉死无头」共用一个布尔的两端）。
- legacy 布尔在**透传前**归一化成字符串，两个插件之间只跑一种语义。
- 门禁：`test/browser-egress.test.mjs` 增「三态整条透传」用例；`test/browser-tier-audit.test.mjs`
  的矩阵/§9/§11 期望值改为三态。全量 452 passed。

## 0.24.8-rc.1 (2026-12-02)
**代理跟随 dsh-browser-cdp + 原生支持 socks/socks5 代理。** HTTP 抓取层不再只管本插件自己的 `httpsProxy`。

- **只读跟随**：`src/proxy-follow.ts` 用宿主 `settings.describe({redactSecrets:true})` 按**字段形状**
  （`proxyGroup` 数组 + `proxyMode` 字符串）认出 dsh-browser-cdp 的命名空间，**零写入**、不碰
  `cordis.patch.yml`；命名空间名字只作 tie-break（换包名不会静默失效）。
- **协议识别**：`http/https/socks/sock/socks5/socksh/socks5h` 全部收敛（socks=socks5；
  socks5h 与 socks5 同实现——域名交给代理解析）。带 `user:pass@` 的写法解析并**遮蔽**
  （`maskProxyUrl` → `user:***@host:port`，面板/日志/错误串逐字断言）。
- **socks5 真隧道**：`httpsViaSocks` 交给 undici 的 `Socks5ProxyAgent`（自建 socket 塞 connect
  选项对**明文 http 目标不生效**，实测握手成功后请求永远挂起）；顶层 "fetch failed" 会挖 `cause`
  拼成 `socks5 (host:port): 原因`，不让 socks 错误伪装成「目标站挂了」。
- **按序回退**：`withProxyFallback` 按 cdp `proxyGroup` 的顺序逐条尝试，**只有连接类失败才换**；
  HTTP 响应一到（含 4xx/5xx）就停。连续失败 3 次的条目本轮跳过（进程内，不落盘）；全失败回直连再试一次。
- **三态可见**：shared（跟随 cdp）/ local（cdp 读不到，用本插件后备值）/ none（直连），面板逐项写明原因；
  新增只读桥路由 `GET /api/dsh-union-search-settings/proxy-follow`（沿用既有闸门与 POST 方法闸）。
- **浏览器档**：`resolveBrowserEgress` 优先取 cdp 首条候选（剥掉 userinfo——Chromium 不吃），
  本插件 `browserProxy` 退为后备；**不写** cdp 的 `proxyMode`。
- **硬闸不动**：`NEVER_PROXY_ENGINES`（baidu/so360 系）任何情况下直连。
- 门禁：`test/proxy-follow.test.mjs`（19 例：协议家族/凭据遮蔽/形状选 ns/三态降级/候选顺序/回退环）+
  `test/egress-fallback.test.mjs`（7 例：本地最小 SOCKS5 服务端 + 真 HTTP 目标，含用户名密码认证、
  拒绝原因码、第 1 条死第 2 条活的端到端）；桥路由计数 18 → 19。

## 0.24.7 (2026-12-02)
**正式版 = 0.24.7-rc.1 同一构建**（仅版本号 rc→正式，无源码改动）。回退优先级列表支持拖动排序。

## 0.24.7-rc.1 (2026-12-02)
**回退优先级列表支持拖动排序（任意距离），跨「启用/禁用」分区仍拒绝。** 纯 client 层，协议/存储结构不变。

- 任意一行可拖到同组内任意位置（大段上/下移）：`dragstart` 记 id 到组件 ref（`dataTransfer`
  只做 text/plain 兜底，Web 端跨 iframe 会丢），`dragover` 按鼠标在中线上下给
  `.dshfs-priDropBefore` / `.dshfs-priDropAfter` 落点线，`drop` 走 `reorderPriorityOrder`。
- **跨分区不给落点**：只用 `preventDefault` 放行同组行，跨组悬停时浏览器给禁止光标、提示条切成
  「不能跨「启用 / 禁用」拖动」——静默夹边会被当成 bug，也会顶掉 0.24.6 的沉底不变量。
- 键盘等价：行 `tabIndex=0`，聚焦后 **Alt+↑/↓** 走同一条写口；↑↓ 按钮原样保留。
- **只有一条保存路径**：拖动 / Alt+↑↓ / ↑↓ 全部经 `applyPriorityOrder` 落到 `fallbackOrder` +
  既有 auto-save 字段队列（乐观锁通道），顺序没真变化就不置脏（拖到自己 / 相邻同位不产生写请求）。
- 纯函数 `reorderPriorityOrder(order, engineId, targetId, disabled, before)` 落在
  `src/client/priority-order.ts`，同步 `tools/priority-order.mjs` 给单测；门禁
  `test/priority-drag.test.mjs`（12 例：大段上下移 / 跨区拒绝 / 拖自己 / before-after 落点 /
  落盘=展示=已分区 / Alt 等价 / 接线锚 + CSS 与 zh-en 文案成对）。
- CSS：`.dshfs-priDrag`（拖起半透明）、落点线用 inset box-shadow（深色模式换色），不与 ↑↓ hover 抢视觉。

## 0.24.6 (2026-12-02)
**正式版 = 0.24.6-rc.1 同一构建**（仅版本号 rc→正式，无源码改动）。回退优先级列表里未启用的引擎沉底。

## 0.24.6-rc.1 (2026-12-02)
**回退优先级列表：未启用的引擎自动沉底。** 纯展示层分区，协议/存储结构不变。

- 现场（用户截图）：优先级列表里「Screenshot Base (API KEY) · 已禁用」这类项夹在可用引擎中间，
  而它们其实早已被 `disabledEngines` 剔出所有链路（web_search 回退 / Auto / advanced_search /
  multi_search / 引擎测试）——列表仍按存储顺序排前排，看起来像还能用。
- 现在按**稳定分区**渲染：启用组在上、禁用组沉底，序号跟着沉底；同组内相对顺序完全保留，
  用户手调过的顺序不丢。
- ↑↓ 只在本组内换位，**跨组边界不动**（禁用项不能被顶上启用组，启用项也不会被压下去）；
  保存写的是分区后的顺序，展示顺序与落盘顺序同源。重新启用后按原相对位置回到启用组。
- 逻辑抽到 `src/client/priority-order.ts`（纯函数、无 React/DOM），另出 `tools/priority-order.mjs`
  给单测消费——client bundle 与单测同一份源码；门禁 `test/priority-order.test.mjs`（8 例，
  含接线回归锚）。

## 0.24.5 (2026-12-02)
**正式版 = 0.24.5-rc.1 同一构建**（仅版本号 rc→正式，无源码改动）。star 行在卡片最底部、抽屉间距 14px、左缩进 14px。

## 0.24.5-rc.1 (2026-12-02)
**star 行挪出抽屉、抽屉节奏收紧。** 纯展示层修正，无协议/存储变更。

- star 行（去 GitHub 点 Star / 我已支持 / 反馈 issue）从「版本与更新」抽屉里**挪到卡片最底部**：
  抽屉收起时也在，且不再把抽屉内容顶得高低不一。挂载靠抽屉外的隐藏锚点把节点挂到
  `.dshfs-body` 末尾（`dshfs-starFoot`），重渲染按「有没有 star 节点」守，不重复挂。
- 抽屉（`.dshfs-sec`）纵向节奏收紧：去掉自身 `margin:8px 0`，相邻抽屉 `-6px`，
  实际间距 20+(-6)=14px（原来 20+8+8=36px）。
- 左缩进加大：抽屉标题/内容左右内距 12px → 14px，卡尾 star 槽同距 14px，与抽屉内容左边线对齐。

## 0.24.4 (2026-12-02)
**正式版 = 0.24.4-rc.1 同一构建**（仅版本号 rc→正式，无源码改动）。本版即 G3 star 可见性 + G4 v4 收口的最终形态。

## 0.24.4-rc.1 (2026-12-02)
**G3 + G4 · star 行：先证伪「DOM 自身坏了」，再把 v4 收口的可达性钉成契约。**

> 计划差异（已记入 findings §九）：G3 的判定前提是「G1 之后目检 star 行」——一旦 G1 把
> 桥修好，star 行本来就是**桥挂掉的连带症状**（设置卡整段不渲染 → 卡尾的挂载点根本不存在），
> G3 只剩「证据 + 回归护栏」。G3 与 G4 改的是同一份 DOM/CSS，分开发只会多一次重启窗口，
> 因此**合并为一版**：护栏与收口同批交付，Must Pass 逐条照验。

### G3 · 归因与护栏
- **归因（代码链，无需重启即可复核）**：star 行由 `ui.ts` 卡尾 `div` 的 ref 回调挂载，
  该 `div` 在 `open && ready` 的卡体里；桥挂掉时卡体只画「设置不可用」提示，挂载点不存在
  → star 行必然缺失。与 G1 的「桥路由消失」是同一条因果链，不是独立的 ref/裁剪/样式问题。
- **取证入口**：页脚根节点新增 `data-dsh-star-row="1"`，目检/取证直接
  `document.querySelector('[data-dsh-star-row]')` + `getBoundingClientRect()`；
  原有 `.dsh-star-foot` / `#dsh-star-foot-style` 不变。
- **重挂载守卫**：ref 判断从 `!n.firstChild` 改为「有没有 star 节点」（`querySelector` 三类
  根类名），React 重渲染清空自挂子树后能补挂，不会重复挂。

### G4 · v4 收口
- **10 语键集**（zh/en/ja/ko/fr/de/it/ru/es/pt）在`STAR_FOOT_COPY` 对齐，`starLang()` 按
  `documentElement.lang` 前缀回退、未知语回 `en`。
- **可达性**：三个动作胶囊全部带**随语 aria-label 且不含 emoji**（读屏不再念「⭐」乱码）；
  「我已支持」保持 `type=button`；新增 `:focus-visible` 外环（Tab 走到才显形）。
- **窄容器**：胶囊加 `max-width:100% / overflow:hidden / text-overflow:ellipsis`，
  行容器既有 `min-width:0` + `flex-wrap`，380px 不溢出。
- **门禁** `test/star-row.test.mjs` 7 例：10 语键集对齐、`starLang` 12 组回退、
  挂载结构（两行 / 三动作 / 样式只注入一次 / 稳定标记）、aria-label 随语且无 emoji、
  收敛态可逆（点「我已支持」→ 折叠 / 写 `v4.supported` / 再挂载仍收敛）、样式门禁
  （截断 + focus 环）、接线回归锚（bundle 含 `.dsh-star-foot`/`data-dsh-star-row`，
  ui.ts 用 star 节点守卫而非 `firstChild`）。
- 新增 `tools/star-row.mjs`（tsdown 独立出口，仅供仓内测试 import，不进 npm 包）。

## 0.24.3-rc.1 (2026-12-02)
**G2 · 即改即存 + 乐观锁：改完不用点保存，两个窗口也不会互相覆盖。**

### 为什么是这一代
旧保存是「一把梭」全量 ops：点一次保存就把整张表单写一遍。两个窗口各改一个字段时，
后写方会把对方改过的字段一起写回**自己内存里的旧值** —— 覆盖丢失，而且现场看不出来。
改完还得记得点保存，忘了就白改。

### 本轮改动
- **`src/client/auto-save.ts`（新，纯逻辑无 React/DOM）**：字段级队列 —— 同字段后写覆盖先写、
  不同字段并存；去抖（默认 700ms）；提交带 `expectedRevision`；命中 `settings-conflict`
  先 `describe` 取新 revision **重试一次**，二次冲突**回滚**并清空队列；非冲突失败按
  `800ms → 2× → 4×` 指数退避，超过 `maxRetries` 转 `error` 并保留队列等手动重试。
  计时器可注入（`setTimer/clearTimer`），单测用假时钟。
- **设置卡接入**：`load()` 存 describe 的 revision 并建水位线；每次渲染按字段比对水位线，
  **只有变化过的字段进队列**（回填不算改动、另一窗口改的字段不会被写回）；
  卡片头新增同步态 pill（待同步 / 同步中… / 已同步 / 冲突已刷新 / 同步失败，点它=手动重试）；
  底部主按钮由「保存」改为「**全部同步**」——常规改动早就落盘了，它只剩「补写密钥/凭据中心字段」
  与「失败后重试」两件事。
- **密钥字段不进即改即存**：凭据中心（默认）与设置页写入仍走全部同步，避免把半截 key 落盘。
- **门禁**：`test/auto-save.test.mjs` 10 例（字段合并 / 去抖 / revision 透传 / 冲突重试一次 /
  二次冲突回滚 / 退避 / 超限转 error + 手动重试 / 撤销字段 / dispose / 结构与接线锚）
  + `test/mutate-revision.test.mjs` 3 例（宿主半：当前 revision → ok 且回新 revision；
  过期 revision → `settings-conflict` 且不落盘；不带 revision → last-write-wins 零回归）。
  **破坏自证**：删掉 `payload.expectedRevision = revision` → 用例 3/4 双红；还原 → 10/10 绿。
- 新增 `tools/auto-save.mjs`（tsdown 独立出口，仅供仓内测试 import，不进 npm 包）。

## 0.24.2-rc.1 (2026-12-02)
**G1 · timer 不再复发：门禁 + 加载链去耦 + 装机三向核验（判据升级为「桥可达」）。**

### 为什么是这一代
现场链（findings §二·补）：profile 钉版回退 → rc.2 的 `apply` 尾部 `ctx.setTimeout` 抛
`cannot get property "timer" without inject` → Cordis 撤销插件上下文 → apply 期注册的
`ctx.inject(["webServer","settings"])` 桥路由一并消失 → 设置卡「桥接未暴露」、star 行不渲染、
dep 探测拿到纯文本 `not found`。**timer 不是旁支噪声，它就是桥消失的扳机**；
而「修了还反复」是因为修好的构建根本没被加载（宿按 profile 钉版对账回退）。

### 本轮改动
- **注入型定时器门禁** `test/no-injected-timer.test.mjs`：剥注释与字符串后扫
  `src/**/*.ts`、`lib/index.js`、`lib/client.js` 的 `ctx.setTimeout|setInterval|setImmediate`，
  白名单为空。**破坏自证**：往 apply 头部加回一行 → src 与产物两条用例双红；移除 → 双绿。
- **桥可达门禁** `test/apply-bridge.test.mjs`：桩 ctx 与真机同形（**没有** `ctx.setTimeout`），
  钉 `apply()` 不抛、`webServer.register` 收到全部 18 条桥路由、describe 回 revision、
  `expectedRevision` 透传、冲突按 `error.name` / `error.code` 两分支判定、普通错误不吞成冲突。
  破坏自证：在 apply 头直接调 `ctx.setTimeout(...)` → 本文件 7 条用例全红。
- **去掉 `@deepseek-ai/dsh-settings` 静态 import**：冲突判定改 `isSettingsConflict(error)`
  （name/code 两分支）。静态 import 是加载期硬依赖，依赖树一变 host 半就在 import 期整体
  失败，apply 连跑的机会都没有——这是「桥 404」的第二条独立成因。
- **`bin/verify-install.mjs`**：三行核验 `pin / repo+sha / installed+sha` + 结论行；
  不一致时非 0 退出并打印可复制的修复命令（改 pin → 关宿主 → `pnpm install --prefer-offline`）。
- **`bin/deploy-lib.mjs` 加钉版闸**：pin != 仓库版本时**在复制之前** FAIL，
  不再把「复制成功」当「部署生效」（findings §一 · L3）。
- **版本同源门禁** `test/version-sync.test.mjs`：卡头 `PLUGIN_VERSION` 停在 0.24.0-rc.4 的
  漂移被当场钉死，四处版本统一等于 `package.json`。

### 门禁
`tsc host` / `tsc client` 干净；`node --test test/*.mjs` → **378 / 378**；
`tsdown` 构建通过；`pnpm pack` 冒烟通过。

## 0.24.1 (2026-12-02)
**批量启用/禁用即时落盘 + 真机回归：`cannot get property "timer" without inject`。**

### 批量启用/禁用即时保存（本轮新增）
起因：「批量禁用没有保存」——批量动作原来只改本地草稿并置 `dirty`，必须再点一次
「保存」才落盘；用户期望点了批量就生效。

- 新增 host/client 同源纯计算 `src/engines/batch-engines.ts` 的 `computeBatchToggle()`：
  命中集、`disabledEngines`、全局引擎表进，`{nextDisabled, skipped, changed}` 出；
  「至少保留一个启用」的护栏从 React updater 里搬出来，可单测。
- 客户端批量按钮改成**算完即写**：`persistBatchEngines()` 只 mutate
  `disabledEngines`（必要时带 `provider`），不触碰表单里其它未保存草稿；
  成功提示「已保存」，失败提示「批量写入失败，可点保存重试」并保留 `dirty`。
- 无变更（目标态已达成）不写盘，仍提示「无变更」，避免空写设置节。
- 测试：`test/batch-engines.test.mjs` 6 例（含护栏/顺序/输入不可变）；
  `client-smoke` 加结构锚，确认 bundle 里批量走 `/mutate` 且写 `nextDisabled`；
  导出面基线 171 → 172（新增 `computeBatchToggle`，对外语义只增不改）。

### 判定链 timer 回归

起因：0.24.0 部署后重启宿主，`apply` 尾部抛
`cannot get property "timer" without inject`，整段判定链被 try/catch 吞成一行 warn，
九档递增重试一次都没跑，判定件停在首判。

根因：`ctx.setTimeout` 是 Cordis 的**注入型能力**（`inject: ['timer']`），而本插件的
`inject` 只有 `['web']`；在根 ctx 上访问该属性即抛错。测试桩当年给了假的
`ctx.setTimeout`，把「桩比真机宽松」这层差异整段抹平了。

修复与防线：
1. **判定链改用全局 `setTimeout`**（`gateTimers` 集合 + dispose 统一 `clearTimeout`），
   不再向宿主索取 `timer` 服务；dispose 后不再有后台档位跑来 trip。
2. **测试桩改成「真机形态」**：`browser-gate.test.mjs` / `browser-dep-watch.test.mjs` 的
   ctx 不再提供 `setTimeout`，改为 spy 全局定时器驱动；新增两条守护——
   「桩 ctx 不得有 setTimeout」与「挂载日志不得出现 browser-dep watch failed」，
   外加 dispose 清理用例。任何一天再把 `ctx.setTimeout` 写回来，测试即刻红。
3. 全量门禁：`node --test test/*.mjs` → **354 / 354**；`tsc host` + `tsc client` 干净；
   `tsdown` 构建通过。

## 0.24.0-rc.4 (2026-12-02)
**判定从「猜时序」改成「读证据」：`browser-free` 激活判定只看运行时服务面，并把这次 boot 的结论落盘；固定 1.5s 猜测删除。**
`.agents/plans/union-search-browser-free-tags` Phase 4c（spec v2 §4.1–4.3）：
1. **判定硬化**（`src/browser-dep.ts`）
   - `profileRoot` 不再用 `process.cwd()`（宿主 cwd ≠ profile，v1 的 R4）：改为显式解析
     `DSH_PROFILE_DIR` → `import.meta.url` 反推 → `DSH_PROFILE` → 扫描 `<dshHome>/profiles` →
     历史 `detectInstallMode()`；全落空时 `reason` 以 `profile-unresolved` 开头，盘面不信。
   - 新增 `serviceSource`（`reflect` / `event` / `none`）——归因树靠它区分「服务总线读不到」
     与「事件没跨兄弟」。
2. **push + 轮询兜底**（`watchBrowserDep`）：订阅前先跑一次 reflect 首判（事件早于订阅的兜底），
   之后 `ctx.on("internal/service", h, { global: true })` 翻转（不带 `global` 会被提供方 ctx
   的 filter 挡掉）；返回 disposer，回调抛错一律吞掉，判定链不得把挂载拖下水。
3. **落盘件**（`writeProbeReport`）：`<dshHome>/union-search/browser-dep.json`，tmp+rename 原子写，
   失败只 warn。字段：`schema/at/pid/hostVersion/state/serviceReady/serviceSource/installed/version/
   enabled/profileDir/profileResolved/gateOpen/browserTierEnabled/trip/attemptMs/injectFired/mountAt/reason`。
4. **判定节奏重写**（`src/index.ts` apply 直写，**不进 inject 回调**——rc.3 的 404 已证明回调内抛错
   会让整段 effect 不执行）：`mountAt` → watch 首判 → `0/100/250/500/1000/2000/3000/4000/5000ms`
   递增重试，首个 ready 即停，**九次全败才 trip**；每次判定写盘。inject 回调只置 `injectFired`
   并写盘；`/browser-dep` 桥响应追加 `reportAt/serviceSource/reportPath/injectFired`，
   `{write:true}`（设置页「重新检测」）顺带落盘。
5. **两枚脚本**
   - `bin/probe-browser-dep.mjs`：读三件（判定件 / cdp 激活件 / 部署回执）+ 独立复算盘面 +
     `--expect` + `--json`；退出码 `0 ready / 3 not-loaded / 4 disabled / 5 not-installed /
     6 部署不一致或断言不符 / 2 无判定件`。
   - `bin/deploy-lib.mjs`：备份 → 复制 → sha256/版本串/标记串三向核对 → 回执 → 失败自动回滚。
     union-search 核对「不含 `BEFORE-BRIDGE-INJECT`、含 `inject(["webServer", "settings"]`」；
     cdp 核对「含 `activation.json`」。
6. **门禁** `tsdown` → **352 / 352**（v1 基线 333 + 本版新增 19：watch 6 / probe 9 / deploy 4）；`tsc host` + `tsc client` 干净；host exports 167 → 171
   （`browserDepReportPath` / `resolveProfileDir` / `watchBrowserDep` / `writeProbeReport`）。

## 0.24.0-rc.3 (2026-12-02)
**修复：设置桥在打包桌面宿主 0.2.2-rc.5 上全量 404（`describe` / `browser-dep` / `takeover-status` 等所有桥路由未挂载）。**
`.agents/plans/union-search-browser-free-tags` Phase 5 装机冒烟暴露：
1. **根因** 设置桥的注册体包在 `ctx.inject(["webServer", "settings"])` 里；打包宿主上同一
   inject 多声明一个服务时回调可能因依赖到达顺序**静默不触发**（同 `dsh-context-compression-improved`
   已记录的同型陷阱：多要一个服务 → 路由根本不注册 → 落宿主 404）。此问题先于本计划的标签/门控
   改动存在，命中所有桥路由（含未改动的 `describe` / `takeover-status`），非本计划回归。
2. **修法** 桥挂载只依赖 `ctx.inject(["webServer"])`；`settings` 改经 `readService(ctx,"settings")`
   在每次请求时延迟取用（`describe` 缺服务回空数组、`mutate` 缺服务显式 reject，绝不静默崩溃），
   与挂载解耦。宿主半接线以外的逻辑/门控/UI 均未改（符合 Phase 6「不改架构」精神：仅收窄 inject 依赖）。
3. **回归门禁** `tsdown` → **333 / 333** → `tsc host` + `tsc client` 干净，host exports 167 不变。

## 0.24.0-rc.2 (2026-12-02)
**⚠️ 浏览器档总开关行为变化（本计划唯一改配置落盘面的一条）：新增 `browserTierEnabled`（默认 true），apply 末尾一次性 trip；依赖恢复后不自动复活，必须手动重开。**
`.agents/plans/union-search-browser-free-tags` Phase 4：
1. **新配置字段** `browserTierEnabled: boolean`（volatile，热生效）：缺省 true，升级不静默降级
   （baidu_browser 仍在默认回退链）；但启动 1.5s 后探测到 dsh-browser-cdp 未就绪 → 写回 false
   并 warn（只写一次；settings 服务不可用时降级为仅内存态 + 日志，不阻塞挂载）。
2. **门控接入引擎链**：开关为 false 时 `effectiveDisabledEngines` 并入整族 `BROWSER_TIER_ENGINES`
   ——auto 链/回退链/提示词同时失效；点名浏览器档直接报
   `browser tier is off: dsh-browser-cdp is <state> ...`（不静默换引擎）；「测试全部引擎」
   对浏览器档返回 skipped 不真跑。
3. **设置页 browser-free 依赖块**（provider 选择器上方）：四态徽标 + 逐态动作指引（去装 /
   去插件页启用 / 重启宿主）+「重新检测」（force 免缓存）+ 总开关（非 ready 锁定）；
   `/browser-dep` 响应补 `gateOpen` 字段。依赖未就绪时网格内 browser-free 行勾选框锁定并带原因。
4. **审计** `test/browser-gate.test.mjs` 6 条（ctx stub 真跑 apply）：门控链/点名报错/trip 只写
   一次/不自动复活/ready 不 trip。回归门禁：`tsdown` → **333 / 333** → `tsc host` + `tsc client` 干净。

## 0.24.0-rc.1 (2026-12-02)
**dsh-browser-cdp 依赖探测：双通道四态（ready / installed-disabled / installed-not-loaded / not-installed）+ 设置桥 `/browser-dep` 路由。**
`.agents/plans/union-search-browser-free-tags` Phase 3：
1. **`src/browser-dep.ts`**：服务面 `readService(ctx,"browser-fetch")` + 落盘面
   （`node_modules/dsh-browser-cdp/package.json` 版本，BOM 剥离；`cordis.patch.yml` 行级
   `disabled: true`，按真实 profile 的节符列 0/属性缩进 2 形态解析，`disabledClips`/
   `disabledEngines` 干扰键不误判）；30s 进程内缓存，`force` 免缓存重探。
2. **新路由** `POST /api/dsh-union-search-settings/browser-dep`（复用同一道闸门），形态照抄
   `pool-status`：永远 `ok:true`，把「没装/禁用/未加载」返成人话；桥路由数 17 → 18。
3. **导出面 +3**：`probeBrowserDep / readDepVersion / readPatchDisabledFlag`（基线 164 → 167）。
4. **审计** `test/browser-dep.test.mjs` 6 条：四态各一例 + 缓存/force + patch 解析边界。
本机真实 desktop profile 实证磁盘通道：`{version:"1.21.4", patchDisabled:false}`。
回归门禁：`tsdown` → **326 / 326** → `tsc host` + `tsc client` 干净。

## 0.24.0-feature.2 (2026-12-02)
**设置页标签筛选与批量分组：引擎启用网格支持四轴 chip 筛选（跨轴 AND / 轴内 OR）与一键批量启用/禁用。**
`.agents/plans/union-search-browser-free-tags` Phase 2：
1. **筛选条**（`TagFilterBar`）：4 轴各一行 chip 带计数，零计数值置灰；清空恢复全量；
   「隐藏 N 个未命中」计数提示与空结果态文案。
2. **批量按钮**：「启用/禁用筛选结果」只作用于当前命中集；唯一启用项逐个跳过并提示
   （不整体拒绝）；禁用命中当前 `provider` 时回落 `auto`。
3. **行内徽章**：`browser-free`（蓝）、`billing=paid`（橙）、`captcha=high`（橙 ⚠），悬停 title 给解释。
4. **样式**：`.dshfs-tagChip*` / `.dshfs-batchRow` / `.dshfs-tagBadge*` 浅色 + 暗色 +
   `@container (max-width:520px)` 窄容器三套；I18N zh/en 新增键成对（含函数值与子表）。
客户端 bundle 结构面锚定：`test/client-smoke` 新增一条字符串级用例。回归门禁：
`tsdown` → **320 / 320** → `tsc host` + `tsc client` 干净。

## 0.24.0-feature.1 (2026-12-02)
**引擎标签数据层：四轴闭集矩阵 `src/engines/tags.ts` 落地，客户端引擎表补齐 4 个外网浏览器档。**
`.agents/plans/union-search-browser-free-tags` Phase 1：
1. **标签矩阵**：`ENGINE_TAGS` 覆盖全部 40 个引擎 × 4 轴（browser / billing / network /
   captcha），每条带 `evidence` 判定依据短串；纯数据零依赖，host/client 单一真源。
2. **导出面 +5**：`TAG_AXES / ENGINE_TAGS / tagsForEngine / filterEnginesByTags / tagCounts`
   进入 `lib/index.js`（基线 159 → 164，`export-surface` 同 commit 更新）。
3. **客户端表补齐**：`ui.ts` ENGINES 补 yandex / mojeek / ecosia / brave 四个浏览器档
   （0.23.0 rc.5/8/9/11 host 已注册但设置页一直没列，F1 漂移消除）；`PLUGIN_VERSION`
   两处常量同步为真实版本（此前滞留 0.9.28/0.10.19，只影响显示与更新提示基准）。
4. **审计测试** `test/engine-tags.test.mjs` 7 条：覆盖闭合 / 枚举闭集 / browser-free 集合
   逐字等于 `BROWSER_TIER_ENGINES` / `network=cn ⊇ NEVER_PROXY*` / `FREE_ENGINES ⊆ billing=free`
   / 客户端 40 = host 40 / 纯函数行为。注：宿主 `FREE_ENGINES` 缺 so360-baike/image/news
   三个免 key 子档（0.23.0 既存缺口，改表碰 egress 语义红线），本计划只记录不改。
回归门禁：`tsdown` → **319 / 319** → `tsc host` + `tsc client` 干净（client tsconfig 改为
允许跨目录 import `src/engines/tags.ts`）。

## 0.23.0 (2026-12-01)

**浏览器代理与实例池收口：外网浏览器档走代理 + 恒有头，国内硬闸直连；设置页第一次把两层出口和池讲清楚。**

本版是 `.agents/plans/browser-proxy-egress` 的收口（共 15 个 rc）。用户可见的三块：

1. **外网浏览器档可用**：yandex / mojeek / ecosia / brave 四家转正，缺省走 `proxy` 槽且
   **恒有头**（无头下它们是超时/挑战，人看不到窗口就过不去）。brave 的 `/go/v1#<密文>`
   跟踪壳靠 `resolveUrl` 逐条跟随解成真链（实测 5/5）。
2. **硬闸守住国内引擎**：`baidu`/`so360*`/`baidu_browser`/`so360_browser`/`sogou_browser`
   永远直连（经代理实测 ECONNRESET），面板上只读显示「已硬闸直连」。
3. **设置页「代理与浏览器」区块（rc.12–rc.15）**：两层代理分列（HTTP 层热生效 / 浏览器层
   冷启动生效）+ 两张 egress 表 + 实例池（pid/端口/proxy/三态 + 一键打开浏览器窗口过验证码）
   + 探测四态（都通 / 只直连 / 只代理 / 都不通）。

rc 明细见下方各条与 `findings.md` §6.10–§6.14。回归门禁：`tsdown` → **312 / 312** →
`tsc host` + `tsc client` 干净。

## 0.23.0-rc.15 (2026-12-01)

**task_5.4：探测按钮接 `/proxy-probe`，把四态画出来 —— 面板第一次能回答「代理到底通不通」。**

路由（`proxy-probe`）与判定（`proxyEgressVerdict`：`both`/`direct-only`/`proxy-only`/`none`）
早在 0.20.x 就存在，缺的一直是**看得见的地方**：用户改完代理只能靠「搜一次试不出来」猜。

- 按钮 → `POST /api/dsh-union-search-settings/proxy-probe`（空体 = 用默认探针组），
  同时从直连和代理各打一遍，逐端点回报可达性。
- 四态各一句人话：都通 / 只直连通（代理没出去，最常见是没起或端口写错）/ 只代理通
  （墙内正常形态）/ 两边都不通（先查网络）。
- **探测失败与「两边都不通」分开报**（`probeError`）：把「探针自己挂了」画成「网络不通」
  会把用户支去改代理配置，而真正该做的是看日志。
- 没配代理时额外提示「只测了直连」，避免把 `direct-only` 误读成「代理坏了」。

验证：`npx tsdown` + `tsc host/client` 干净；全量 312/312。

## 0.23.0-rc.14 (2026-12-01)

**task_5.3：硬闸行上面板——国内引擎不是「可切换但无效」，是「不给你点」。**

两张 egress 表都加了硬闸行，一律只读 + 「已硬闸直连」徽标：

- HTTP 层 5 家：`baidu` / `so360` / `so360-baike` / `so360-image` / `so360-news`
- 浏览器层 3 家：`baidu_browser` / `so360_browser` / `sogou_browser`

为什么不做成「可切换但写入被忽略」：那是比不画更坏的状态——用户点了、保存了、没生效，
只会以为是自己操作的问题。硬闸是被实测证明的（国内引擎经代理 ECONNRESET），所以面板上
就该长得像一个闸，而不是一个开关。

清单仍由 `test/proxy-panel-audit.test.mjs` 与宿主 `NEVER_PROXY_ENGINES` /
`NEVER_PROXY_BROWSER_ENGINES` 逐字对拍（rc.12 立的闸，这里第一次真正用到）。

验证：`npx tsdown` + `tsc host/client` 干净；全量 312/312。

## 0.23.0-rc.13 (2026-12-01)

**实例池上了面板（task_5.2b + task_5.5 合并：同一件事）+「打开浏览器窗口」按钮。**

池视图走 dsh-browser-cdp >= 1.20.0 的跨插件服务 `browser-quick-search`：

- 宿主侧新增两条桥接路由 `pool-status` / `pool-headed`，服务**按请求求值**
  （`makeBridgeRoutes(..., getQuickSearch?)` 第 9 个参数）——browser-cdp 可能晚于本插件
  挂载，apply 时缓存会永远拿到 null。
- **拿不到服务报 `available:false` + reason，不画空池**：「插件没装」与「池里没槽」是
  两种完全不同的行动指引（去装 vs 去搜一次），画错就是把用户支到错方向。
- 槽键白名单 `direct|proxy|engine:<id>`：宽松透传会把任意字符串当槽键塞给浏览器层，
  起一个谁也找不到的进程。
- 每槽显示 key / pid / 端口 / proxy / 状态（有头·无头·未运行，`headless` 为准，
  `state` 兜底）；只有**无头**槽给「打开浏览器窗口」，点下去走 `escalate`
  （同一个 profile，不丢登录态），成功后立刻重读池。

顺带把 `fence.test.mjs` 的路由计数 15 → 17（两条新路由也逐路过闸门测试）。

验证：`npx tsdown` + `tsc host/client` 干净；全量 **310 passed / 2 修后全绿**
（这两个失败正是上面两条路由计数断言，属于「契约变了要一起改」而不是回归）。

## 0.23.0-rc.12 (2026-12-01)

**Phase 5 开面板：代理与浏览器区块（task_5.1 i18n + task_5.2 渲染，合并一个 rc）。**

计划把 5.1（文案）与 5.2（渲染）拆成两个 rc，但 5.1 单独落地时用户看不到任何变化
（文案是渲染的原料）。按「能编译 + 能测 + **行为可验证**」的里程碑原则，两者合成一个 rc：
一次就能在设置页里看到完整的代理区块。

结构上文案与渲染都放进新模块 `src/client/proxy-panel.ts`（54 条 × 2 语言 + 区块组件），
ui.ts 只加四行状态、四行 load、四行 save ops 和一个 `<Section>`。为什么要拆文件：
`I18N` 是单个巨型字面量、设置卡是 2800 行同构大对象，五个 rc 反复改同一片区域只会让
diff 一直撞在同一段。

区块内容：
- **HTTP 层代理**（`httpsProxy`，本进程 fetch 出口，热生效）与 **浏览器层代理**
  （`browserProxy` → Chrome `--proxy-server`，**冷启动生效**）分成两个输入框，
  各自带「为什么不是同一个」的说明。这两层合并是本计划从头防到脚的错。
- **两张 egress 表**：HTTP 层只列缺省走代理的 `ddg`/`ddg-lite`（其余引擎缺省直连，
  不重复罗列），浏览器层列外网四家（brave/ecosia/mojeek/yandex，恒有头）。逐行
  `直连/代理` 下拉，写回 `engineEgress`/`browserEgress`。

**幽灵 id 回归闸**：client 半不能 import `../engines/common`（会把 node 侧拖进 web bundle），
所以四张清单在 proxy-panel.ts 里复制一份，由 `test/proxy-panel-audit.test.mjs` 与
`lib/index.js` 的 `NEVER_PROXY_ENGINES` / `NEVER_PROXY_BROWSER_ENGINES` /
`OFFSHORE_BROWSER_ENGINES` / `DEFAULT_EGRESS` / `DEFAULT_BROWSER_EGRESS` 逐字对拍。
rc.10 复审抓到的正是这类事故：表里写着一个注册表里不存在的引擎，UI 上表现为「点了就报」。

验证：`npx tsdown` + `tsc -p tsconfig.client.json --noEmit` 干净；
`node --test test/proxy-panel-audit.test.mjs` 3/3 过（中英 key 集合一致 / 区块标题与
四态 key 在位 / 四张清单与宿主常量逐字相等）。

## 0.23.0-rc.11 (2026-12-01)

**Brave 转正 —— 真链无法从 HTML 拿，但让浏览器自己走一趟就能拿（`resolveLinks` 通道）。**

### 为什么之前判死，现在能活

rc.10 复审的结论是「真链拿不到」：主结果 href 是 `/go/v1#<密文>`，fragment 不发给服务器，
`curl /go/v1` 只回搜索页；20 张卡里只有 5 张带绝对 href（cluster/侧链，不是主结果）；
`cite` 面包屑也不是真链（第 1 张卡 cite 写 `deepseek.com › en`，真链是 `www.deepseek.com/harness/`）。

**这些都对，但少问了一句「浏览器自己能不能解」**：页面 JS 解密后 `location.replace`。
实测 4/4 成功。所以 rc.11 的形态是——抽取只拿壳，随后用 `svc.resolveUrl` 逐条换成真链。

### 真机证据（代理 30987 + 有头，热 profile）

```
ok true  ms 23233  allCount 5  visible 5  bytes 327854
  https://www.deepseek.com/en/                          | DeepSeek | Into the Unknown
  https://en.wikipedia.org/wiki/DeepSeek                | DeepSeek - Wikipedia
  https://play.google.com/store/apps/details?id=com.deepseek.chat&hl=en_US
  https://x.com/deepseek_ai                             | DeepSeek (@deepseek_ai) on X
  https://apps.apple.com/us/app/deepseek-ai-assistant/id6737597349
notes: 已展开 5/5 条真链（跳转壳逐条跟随，20244ms）|| 其余 13 条未展开（resolveLinks=5 上限）
```

抽取出 **18 张 `data-type=web` 卡**（另有 2 张 cluster 卡被排除：多结果聚合，子链接语义不同），
解析 **5/5** 成功、全是真链、没有一个 `/go/v1` 漏出来。

### 三条硬契约

1. **只留真链**：解析不出来的行直接丢弃——壳对模型毫无意义、对用户是陷阱。
   全部失败时返回 `resolve-failed`（**不是** `empty-serp`：抽取成功过，问题在解析）。
2. **有预算**：`resolveLinks`（默认 5，上限 20）+ `resolveBudgetMs`（默认 20 s）。
   超出立刻停并记 note（「其余 N 条未展开」），调用方知道「不是没结果，是没展开」。
3. **不静默降级**：transport 没有 `resolveUrl`（< 1.20.0-rc.17）时报 `resolve-failed` 并说明缺什么，
   绝不退回壳 URL。

### 冷 profile 的表现比验证码更阴

`quickSearch` 拉起的冷 profile 拿到的是 **188 KB 空壳**（标题就是 `search.brave.com`、零结果、
零验证码标记）。通用文案会把人引向「选择器失效/改版」的死路，所以 brave 带专属 `emptyHint`：
「在同一个有头窗口里完成一次真实搜索，再重试」。

### 注册面（7 个浏览器引擎了）

- `SERP_ENGINES.brave`（`div.snippet[data-pos][data-type="web"]` / `a[href^="/go/v1#"]` /
  `.search-snippet-title`）+ `resolveLinks: true` + 真机 fixture 13 KB（4 张 web 卡）。
- `brave_browser` → `brave`；进 `BROWSER_TIER_ENGINES` / `FREE_ENGINES` / `EXPLICIT_ONLY_ENGINES` /
  `OFFSHORE_BROWSER_ENGINES` / `DEFAULT_BROWSER_EGRESS`（代理 + 有头 = 外网档）。
- `UNSUPPORTED_SERP_ENGINES` 只剩 `toutiao` / `quark`（它们的放弃理由不变）。

### 测试

**305 → 309 / 309**：抽取 4 张卡、解析 5/5（桩）、`resolveLinks=2` 裁剪、失败行丢弃、
transport 缺 `resolveUrl` 时绝不交壳；一致性审计同步（档位 7 家、外网档 4 家、brave 必须带 `resolveLinks`、
且**只有 brave** 允许带）。

## 0.23.0-rc.10 (2026-12-01)

**Phase 2 / 3 复审：修 4 个「配了但不生效」的静默缺陷 + 把 9 张表的一致性钉成测试。**

复审方式不是重读文档，而是**用不变量去撞代码**：新开 `test/browser-tier-audit.test.mjs`（11 条），
把与浏览器档有关的 9 张表两两比对，再走一遍 6 家引擎的出口矩阵与 transport 落点。
它当场撞出 3 个真缺陷 + 1 个幽灵 id。

### 修的四件事

1. **headless 被出口选择绑架（真 bug，会让人看不到窗口）**
   `resolveBrowserEgress` 把 `headless` 写在「走代理」分支里，于是一条完全合法的配置
   `browserEgress: { yandex_browser: "direct" }` 会让 yandex 变成**无头**——而无头下 yandex 是
   **超时**而不是 `humanCheck`，人连验证码窗口都看不到就收到失败。档位规则（外网档有头 / 其余无头）
   现在与出口完全解耦。**顺带发现旧测试把这个 bug 钉进了契约**（断言 `headless:true`），已改成断言正确行为并在注释里写明原因。
2. **用户手填表精确匹配 → 静默退化成直连**
   `id in table` + `=== "proxy"` 都是精确比较，于是 `" Proxy "` / `"PROXY"` / `"Yandex_Browser"`
   一律当直连（用户以为配了代理，实际每个请求都直连，日志一句提示都没有）。键与值现在都归一化；
   认不出的 mode **不推翻默认表**，但一定带 `note` 说明「这条被忽略了」。HTTP 侧 `resolveEgress` 同一规则。
3. **带凭据的代理会明文进 argv**
   settings 注释早就写着「含 @（带认证）不支持」，但此前没有任何代码执行这条。`--proxy-server=user:pass@host`
   会出现在**进程列表**里。现在 `checkBrowserProxy` 拒绝 `@` / 空白 / 无端口 / 端口越界 / 怪协议，
   回落到直连并带 `note`；认的协议头只有 http/https/socks4/socks5（`socks5h` 之类会安静失败）。
4. **幽灵 id `brave_browser`**
   它在 `OFFSHORE_BROWSER_ENGINES` 与 `DEFAULT_BROWSER_EGRESS` 里，却**不是任何一个已注册引擎**
   （`BROWSER_PROVIDER_IDS` / `ALL_ENGINES` 都没有它）。谁按这张表写面板，就会渲染出一个点了报
   `unknown-engine` 的开关。已从两张表移除；brave 的真实状态继续写在 `UNSUPPORTED_SERP_ENGINES`。

### brave 的复核结论（不是新增，是把理由写实）

主结果 href 是 `/go/v1#<密文>`：把 fragment 按 base64 解开是**高熵二进制**（不是 URL），
全页 18 条主结果里只有 2 个 `result-cluster` 卡带真 `href`。所以「暂不支持」仍然成立，
但理由从「看起来像跟踪壳」升级成「解不开、且真链不在 DOM」。

### 表间一致性（新增测试，未来加引擎少改一张表就红）

`ALL_ENGINES / FREE_ENGINES / BROWSER_TIER_ENGINES / EXPLICIT_ONLY_ENGINES / REQUIRES_BROWSER_ENGINES /
SERP_ENGINES / UNSUPPORTED_SERP_ENGINES / BROWSER_PROVIDER_IDS / BROWSER_EXPLICIT_ONLY /
NEVER_PROXY_BROWSER_ENGINES / OFFSHORE_BROWSER_ENGINES / DEFAULT_BROWSER_EGRESS`
两两关系：档位⊆注册表、每个档位有 provider 且 provider 已实装、每个 SERP spec 都有引擎指向它（无死 spec）、
UNSUPPORTED 与已实装不重叠、显式专用表两处一致、外网档不留幽灵 id、硬闸⊆档位且与外网档不相交、
HTTP egress 组不混 `*_browser`。

### 测试

294 → **305 / 305**（新增 `browser-tier-audit.test.mjs` 11 条，已加入 `npm test` 的文件列表——
不加进列表等于没写）。`tsc -p tsconfig.host.json --noEmit` 干净。
导出面 +2（`BROWSER_TIER_ENGINES` / `FREE_ENGINES`，审计用例需要跨表比对），基线 158 → 159（去重后）。

## 0.23.0-rc.9 (2026-12-01)

**Ecosia 转正（Phase 3.7）——用户人工过掉 Cloudflare 后，真机 10/10 真链。**

### 真机证据（同日，同一代理出口）

```
https://www.ecosia.org/search?q=deepseek      （代理 30987 + 有头 + 人工过一次挑战）
→ title「deepseek - Ecosia」，body 2.7 KB，article.result × 10
→ 页面自报「Search region: Singapore」（= 走的是代理出口，不是国内直连）
→ extractRows：10/10 真链（www.deepseek.com / platform.deepseek.com / chat.deepseek.com …）
```

### 关键结构坑

一张 `article.result` 里有 **三个** anchor：`learn-more`（support.ecosia.org）、
`report`（support.google.com）、以及真链 `a.result__link`。按「第一个 a」取会抽到
**支持页**——所以 url 选择器只认 `a.result__link, a[data-test-id=result-link]`，
并用测试钉住「不得出现 support.* 噪音链接」。

### 改动

- `SERP_ENGINES.ecosia`（row `article.result` / title `.result__title` / snippet `.result__description`）
- `UNSUPPORTED_SERP_ENGINES` 移除 `ecosia`（剩 toutiao/quark/brave）
- `BROWSER_PROVIDER_IDS.ecosia_browser = "ecosia"` + 四表同步 + 设置页测试分支
- `test/fixtures/engines/ecosia-serp-deepseek.html`（真机切 6 个 article，45 KB）

### 门禁

- `npm test` **293 → 294/294 全绿**
- `tsc host/client` 无输出
- 产物：`dsh-union-search-0.23.0-rc.9.tgz`；`publishConfig.tag` = `next`

## 0.23.0-rc.8 (2026-12-01)

**Mojeek 转正（Phase 3.6）——用户实测「走 http 代理 30987 过机器人后可用」，复测成立。**

### 真机证据（同日）

```
Chrome --proxy-server=http://127.0.0.1:30987 --remote-debugging-port=9333
  → https://www.mojeek.com/search?q=deepseek
  → title「deepseek - Mojeek Search」，body 2.5 KB，ul.results-standard li × 10
  → extractRows：10/10 真链（chat.deepseek.com / api-docs.deepseek.com …），零 URL 还原
```

**推翻早先的结论**：Phase 0 记的「mojeek 是 IP 级封禁、挂了代理也 403」只对**冷 profile**成立。
过一次人机验证（窗口里点一下）之后同一个 profile 直接放行——所以它不是「不可用」，
而是「需要人工一次」。这类引擎的准入条件应该写成「人工 × 一次」，而不是「不可用」。

### 改动

- `SERP_ENGINES.mojeek`：row `ul.results-standard li` / url 子节点 `a.ob, h2 a.title` /
  title `h2` / snippet `p.s` / baseUrl `https://www.mojeek.com/`。
- `UNSUPPORTED_SERP_ENGINES` 移除 `mojeek`（剩 toutiao/quark/ecosia/brave），注释里写清
  「已转正 + 早先结论为什么错」。
- `BROWSER_PROVIDER_IDS.mojeek_browser = "mojeek"`；`BROWSER_EXPLICIT_ONLY`、
  `FREE_ENGINES`、`BROWSER_TIER_ENGINES`、`EXPLICIT_ONLY_ENGINES` 四表同步；
  设置页「测试引擎」加分支。
- `test/fixtures/engines/mojeek-serp-deepseek.html`：真机切出的 6 个 `li`（3.5 KB）。

### 门禁

- `npm test` **292 → 293/293 全绿**
- `tsc host/client` 无输出
- 产物：`dsh-union-search-0.23.0-rc.8.tgz`；`publishConfig.tag` = `next`

### ecosia 现状

仍停在 Cloudflare「Confirm you're not a robot」挑战页（本 profile 未过）。不是没试：
它比 mojeek 更依赖浏览器指纹，过挑战的成功率更低。保持不变更为诚实——需要时再单独立项。

## 0.23.0-rc.7 (2026-12-01)

**按档位转有头：外网浏览器档默认 `headless:false`，并把抓取预算提到 45 s。**

### 依据（真机，同日）

```
resolveBrowserEgress({browserProxy:'http://127.0.0.1:30987'}, 'yandex_browser')
  → {slotKey:'proxy', proxy:'…', headless:false}      ← 本 rc 起外网档有头
browserSearch(…, headless:false) 冷 profile  → bot-wall（SmartCaptcha，窗口已弹出）
browserSearch(…, headless:false) 热 profile  → ok / 200 / allCount 13 / visibleCount 10 / 28.7 s
```

**为什么必须有头**：无头下 yandex 不是「报验证码」，而是**页面直接超时**——
`humanCheck` 探测根本跑不到，所以「撞墙再升级」这条链对它是空转的（实测 30 s timeout）。
有头才有窗口可点；首次会被 SmartCaptcha 拦住，错误文案已经写明「在弹出窗口里完成验证后重试」，
过一次之后同一 profile 的 cookie 放行，后续 10/13 条结果稳定。

### 改动

- `resolveBrowserEgress`：`headless` 改为**按档位**——`OFFSHORE_BROWSER_ENGINES` → `false`（有头），
  其余（国内档/未知）→ `true`。`browserHeaded` 仍不是配置项。
- `serp.ts`：抓取预算 `30_000 → 45_000`（真机热 profile 已 28.7 s，30 s 卡在边界）。
- 测试：默认表用例改为断言 `headless:false`；新增「外网档 egress 真的让 serp 下发 headless:false」
  与 `timeoutMs === 45_000` 两条。

### 门禁

- `npm test` **291 → 292/292 全绿**
- `tsc host/client` 无输出
- 产物：`dsh-union-search-0.23.0-rc.7.tgz`；`publishConfig.tag` = `next`

## 0.23.0-rc.6 (2026-12-01)

**段 5 第六步：`REQUIRES_BROWSER_ENGINES` 注释澄清（Phase 3 / task_3.4 —— Phase 3 收口）。**

### 改动

- `route.ts`：表名前一行加 ⚠️ 说明——这张表**实为 egress 分组**，装的是 **HTTP 档 id**
  （`baike/bimage/brave/ecosia/mojeek/yandex`），语义是「HTTP 路径直接拒发，别浪费一次抓取」；
  真正的浏览器档注册表是 `BROWSER_TIER_ENGINES`。**不删不改内容**（避免破坏未知引用）。
- 注释里带上 rc.6 复测结论：yandex 已由 `yandex_browser` 承接、brave 因 `/go/v1` 跟踪壳仍不放行、
  mojeek/ecosia 仍不可用。
- 新增一致性测试：HTTP id 全部 `requiresBrowser === true`，而 `yandex_browser`/`brave_browser`
  这类浏览器档 id 不被误判。

### 门禁

- `npm test` **290 → 291/291 全绿**
- 产物：`dsh-union-search-0.23.0-rc.6.tgz`；`publishConfig.tag` = `next`

## 0.23.0-rc.5 (2026-12-01)

**段 5 第五步：`yandex_browser` 注册 + 路由同步（Phase 3 / task_3.2 + task_3.3，二者必须同落）。**

### 为什么合并两个 task 成一个 rc

`test/browser-provider.test.mjs` 里有三条**跨文件一致性**断言：`BROWSER_PROVIDER_IDS` 的每个 id
都必须（a）在 `ALL_ENGINES` 里、（b）是 `FREE_ENGINES`、（c）若在 `BROWSER_EXPLICIT_ONLY` 则
`EXPLICIT_ONLY_ENGINES` 必须同步。只改 serp.ts 会让这三条同时红——和 Phase 1 的 rc.1 一样，
「分开落地 tsc/测试就过不去」，所以合并。

### 改动

- `serp.ts`：`BROWSER_PROVIDER_IDS.yandex_browser = "yandex"`；
  `BROWSER_EXPLICIT_ONLY` 加 `yandex_browser`（无头必撞 SmartCaptcha，自动调用 = 无故弹窗）。
- `route.ts`：`FREE_ENGINES` / `BROWSER_TIER_ENGINES`（`ALL_ENGINES` 由它展开）/
  `EXPLICIT_ONLY_ENGINES` 三处同步。
- `index.ts`：设置页「测试引擎」开关加 `yandex_browser` 分支。
- 测试：把既有「三个 _browser 引擎」断言更新为四个；新增「只显式点名、不进默认回退链」与
  「`routeEngines` 自动链里不出现」两条。

### 门禁

- `npm test` **288 → 290/290 全绿**
- `tsc host/client` 无输出
- 产物：`dsh-union-search-0.23.0-rc.5.tgz`；`publishConfig.tag` = `next`

## 0.23.0-rc.4 (2026-12-01)

**段 5 第四步：新引擎 —— `yandex`（Phase 3 / task_3.1）。**

### 依据（真机复测，2026-12-01）

挂代理 `http://127.0.0.1:30987` + 有头窗口，用本仓自己的 `browser-fetch` 抓取：

| 引擎 | 结果 |
|---|---|
| **yandex** | **200 / 584 KB / title「deepseek — Yandex: found 44 thousand results」，10 个 `.serp-item` 全带真链** |
| brave | 200 / 329 KB 真结果页，但每个卡的 `<a href>` 是 `/go/v1#<base64>` 点击跟踪壳（真链不在 DOM） |
| mojeek | 403「automated queries」（代理出口 IP 在黑名单，有头也过不去） |
| ecosia | 403 Cloudflare Turnstile「Just a moment...」 |

→ 只有 **yandex** 能给出干净的真链，因此本版只加它；其余三个写进
`UNSUPPORTED_SERP_ENGINES` + 原因注释（task_0.5 的口径：「跑不通的写进代码注释为什么不支持」）。

### 改动

- `engines/browser/serp.ts`：`SERP_ENGINES.yandex`（row/url/title/snippet/baseUrl）+
  `UNSUPPORTED_SERP_ENGINES` 扩到 `["toutiao","quark","mojeek","ecosia","brave"]`。
- `test/fixtures/engines/yandex-serp-deepseek.html`：真机页面切下来的 4 个 `.serp-item`
  （19.7 KB，不是手写 HTML）。
- `test/browser-serp.test.mjs`：断言 ≥3 条、绝对真链、不把 yandex 自身域名当结果、标题非空、
  默认只留 web。

### 门禁

- `npm test` **287 → 288/288 全绿**
- 产物：`dsh-union-search-0.23.0-rc.4.tgz`；`publishConfig.tag` = `next`

## 0.23.0-rc.3 (2026-12-01)

**段 5 第三步：出口真的传到了 browser-fetch（Phase 2 / task_2.3 —— Phase 2 收口）。**

### 改动

- `engines/browser/serp.ts`
  - `BrowserSearchRequest` 加 `proxy` / `slotKey` / `headless`；`browserSearch` 折成
    `quickSearchOptions` 只带非空项下发（`proxy:''` 会被 transport 当成「出口=空串」，
    与「没配代理」在日志里无法区分，所以全空时整个字段不发）。
  - `BrowserFetchService` 的最小契约补 `quickSearchOptions`（dsh-browser-cdp ≥1.20.0）。
  - `searchBrowserProvider` 加第 6 个形参 `egress`，透传到 transport。
- `index.ts`：两处 `_browser` 调用点（搜索主链 + 设置页「测试引擎」）都改传
  `resolveBrowserEgress(cfg, engine)`。

### 为什么这一层要单独钉

字段名写错不会报错，只会被 transport 忽略——症状是「配了代理，Chrome 还是直连」。
所以单测断的是「发给 transport 的 quickSearchOptions」，不是解析结果（那是 rc.2 的事）。

### 门禁

- `npm test` **283 → 287/287 全绿**（+4 条透传用例）
- `tsc -p tsconfig.host.json` / `tsconfig.client.json` 无输出
- 产物：`dsh-union-search-0.23.0-rc.3.tgz`；`publishConfig.tag` = `next`

## 0.23.0-rc.2 (2026-12-01)

**段 5 第二步：浏览器层出口解析 `resolveBrowserEgress`（Phase 2 / task_2.2）。**

### 改动

- `engines/common.ts`：新增
  - `NEVER_PROXY_BROWSER_ENGINES`（baidu/so360/sogou 三个 `_browser`）—— 硬闸，**优先级高于显式配置**；
  - `OFFSHORE_BROWSER_ENGINES` / `DEFAULT_BROWSER_EGRESS` —— 四个外网浏览器档默认 `proxy`；
  - `resolveBrowserEgress(cfg, engine) → { slotKey, proxy, headless }`，优先级链
    **硬闸 > browserEgress 显式项 > 默认表 > 直连**；代理串在此统一 trim，空白即直连。
  - `headless` 恒为 `true`：有头只能由 dsh-browser-cdp 的运行时接管进入，不是配置项（同 rc.1 的决策）。
- `index.ts`：四个新符号进导出面；`test/fixtures/exports-baseline.txt` 同步（154 → 158 项）。

### 为什么与 `resolveEgress` 是两个函数

`resolveEgress` 返回 `{host,port}` 给**本进程**的 CONNECT 隧道（热生效）；
本函数返回要原样塞给 **Chrome 的 `--proxy-server`**（进程级、冷启动生效）。
合并不会报错，只会安静地走错出口。

### 门禁

- `npm test` **282/283 → 全绿 283/283**（+6 条 browser-egress 用例）
- 产物：`dsh-union-search-0.23.0-rc.2.tgz`；`publishConfig.tag` = `next`

## 0.23.0-rc.1 (2026-12-01)

**段 5 第一步：`browserProxy` / `browserEgress` 两个配置面落地（Phase 2 / task_2.1）。**

### 为什么是两个代理而不是一个

`httpsProxy` 作用于**本进程内的 fetch**（走 CONNECT 隧道，改完即热生效）；
`browserProxy` 作用于**Chrome 进程**（最终变成 `--proxy-server`，只在浏览器冷启动时生效）。
两者的生命周期、生效时机、失败模式完全不同——合并会让「改了配置为什么没生效」
变成每天的困惑。所以这一版只加字段、不改语义。

### 改动

- `settings.ts`：新增
  - `browserProxy: z.string().default("").volatile()` —— 传给 Chrome 的代理串；
    `host:port` 或 `http://host:port`，空 = 直连；带 `@`（认证）不承诺支持（密码会明文落配置）。
  - `browserEgress: z.dict(z.string()).default({}).volatile()` —— 逐引擎浏览器出口表，
    值域 `"direct" | "proxy"`，缺省全 direct。
- **不加 `browserHeaded`**：有头是撞墙后的运行时接管（`escalateQuickSearchChromeToHeaded`），
  不是静态配置项。这条用测试钉住，防止以后有人「顺手」加回来。

### 注意（写测试时踩到的）

volatile 字段读出来是**冻结的活引用**：把 `resolveConfig()` 的结果直接喂回 `Config()`
会抛 `Cannot assign to read only property`。往返必须以面板提交的普通对象为输入——
这正是 Loader 的实际调用方式。

### 门禁

- `npm test` **277/277**（基线 273 → +4）
- `tsc -p tsconfig.host.json` / `tsconfig.client.json` 无输出
- 产物：`dsh-union-search-0.23.0-rc.1.tgz`；`publishConfig.tag` = `next`

## 0.22.1 (2026-11-30)

**补漏：`timeRange` 分支同样受 `allowFallback` 控制（rc.6 只堵了一个入口）。**

### 问题（真机实测暴露）

```js
advanced_search({ engine: 'baidu_browser', query: 'a', timeRange: 'day' })
// → Search (exa, timeRange=day):
//   Note: baidu_browser does not support time filtering ..., using exa.
```

0.22.0-rc.6 修好了「显式点名不静默换引擎」，但只覆盖了**无 timeRange** 的 `else` 分支。
`if (timeRange)` 分支仍无条件拼 `[otherTime, noTime]`：

```ts
chain = [...preferredFirst, ...otherTime, ...noTime];   // ← 无视 allowFallback
```

而 `baidu_browser` / `so360_browser` / `sogou_browser` **不在 `TIME_ENGINES` 里**，
落进 `noTime` 被排到最后；`otherTime` 里的 exa 先跑并成功 → 又是静默替换。

这不是理论问题：本仓 1.19.0 的 obscura 真机验收就撞上了（当时用带 timeRange 的查询）。

### 改动

- `timeRange` 分支读取 `allowFallback`（与 `else` 分支同一语义）：
  - **默认（严格）**：`chain = [preferred]`，只跑点名的引擎。
    点名引擎不支持时间过滤时，**按无过滤跑它**（用户要的是这个引擎，不是时间过滤），
    而不是回退到别的引擎。
  - **`allowFallback:true`**：保留原行为 `[preferred, ...otherTime, ...noTime]`。
- 回归测试 2 条（`test/strict-engine.test.mjs`）：
  - `timeRange` 块内拼接语句必须位于 `if (allowFallback) {` 之后，且严格分支存在；
  - `TIME_ENGINES` 不得包含任何 browser 系引擎（防止有人"顺手"加进去又踩回去）。

### 门禁

- `npm test` **273/273**（基线 271 → +2）
- `tsc -p tsconfig.host.json` / `tsconfig.client.json` 无输出

## 0.22.0-rc.6 (2026-11-30)

**显式点名引擎 = 严格请求（不再静默替换）。**

### 问题（真机实测暴露）

用户点名 `baidu_browser`，百度撞 bot-wall，旧逻辑继续试完整条链直到 exa 成功，
然后输出 `Note: baidu_browser is rate-limited (anti-bot) ..., using exa.`。
**用户以为自己拿到了百度结果，实际是 exa** —— 这是静默替换用户意图，比失败更糟。

根因：`src/index.ts` 链构建
```ts
const others = enabledOrder.filter(e => e !== preferred && !EXPLICIT_ONLY_ENGINES.includes(e))
chain = [preferred, ...others]   // ← 显式点名也追加整条回退链
```

### 改动

- 显式 `engine` 时 **chain 只含该引擎**，失败即报错，不换引擎。
- 新增 `allowFallback`（默认 false）：显式点名想保留替换能力时传 `true`。
- 失败报错给出**可执行的下一步**（真实文案）：
  ```
  engine baidu_browser is rate-limited (anti-bot) (...) — no fallback was
  attempted because you named it explicitly. Options: (a) retry after the
  block clears (solve the captcha in the ego-LITE window first);
  (b) pass allowFallback:true to let another engine substitute;
  (c) omit engine to use auto routing.
  ```
- `auto` 路由不受影响（它本来就要多引擎轮转）。

### 门禁

build ✓ / typecheck ✓ / test **265/265**（+3 strict-engine 契约测试）。
常驻面预算 2328→压回 2300 以内（工具描述精简）。

## 0.22.0-rc.5 (2026-11-30)

**接入 dsh-browser-cdp 1.18.0 的 `quickSearch`：`*_browser` 引擎在 ego-cli 下终于可用。**

- `BrowserSearchRequest.quickSearch`（默认 **true**）：端点不可达时让 transport 拉起
  一个独立 profile 的临时 Chrome。ego-cli 通道下没有可 CDP 连的浏览器是**常态**，
  默认 false 会让 `*_browser` 在主流配置下永远不可用。
- 老 transport（<1.18.0）忽略该字段，行为不变。
- `BrowserFetchService` 接口同步补 `quickSearch`。

### 真机端到端（browser-cdp 仓内跑，避免跨仓 peer 解析）

```
RUN_QUICK_E2E=1 vitest run tests/quicksearch-e2e.test.ts
ok: true | allCount: 10 | visibleCount: 5
kindCounts: {baike:2,aggregate:3,web:5}   ← 与历史真机数据一致
htmlBytes: 1,104,421 | first: deepseek.com/harness
无 baidu.com/link 残留 | 3.3s
```

全量 262/262 全绿。

## 0.22.0-rc.4 (2026-11-30)

**错误文案可读性：干掉 `[object Object]`。**

- `fetch-failed` 分支原先把 browser-fetch 的 error 结构体直接拼进模板字符串，
  产出 `browser fetch failed: [object Object]`——真实原因（`no-browser` /
  `nav-failed` / `timeout`）被整个吞掉，真机排障时连「浏览器没起来」和
  「页面加载失败」都分不清。
- 改为逐层取：`string` 直用；`{code,message}` 拼成 `code: message`；
  其它对象退 `JSON.stringify`。
- 现输出：`browser fetch failed: no-browser: no live browser endpoint
  (state files unprobed) — start the agent browser first (url: ...)`
- 测试沿用既有 262 条全绿（该分支已被覆盖）。

## 0.22.0-rc.3 (2026-11-30)

**消费端适配 dsh-browser-cdp 1.17.0（browser-cdp-hardening 计划 Phase 2）。**

- `detectDomesticBotWall` 双路径：transport 带回 `humanCheck`（1.17.0 起页面上下文探测）**优先采信**；字段缺失（≤1.16.0 老 transport）退回关键词匹配。DOM/JS 特征页面内判定比关键词准，验证码壳再也不会漏报。
- bot-wall 失败文案纠偏（R7）："solve it in the agent browser window" → **"solve it in the ego-LITE browser window (the plain-Chrome window WITHOUT a space button, NOT your ego app)"** 并附 SERP URL——用户不再被引去 ego app 找一个根本不存在的 tab。
- SERP 请求带 `headers.referer = 引擎首页`（transport 白名单头），降低无来源直跳的风控特征。
- 截断 notes 中文化显性化："HTML 截断……结果可能不全（结果数偏少不代表该引擎无更多结果）"。
- 测试 +6（humanCheck 双路径×3 / 文案×1 / referer×1 / 截断×1），全量 **262/262**。

门禁：build ✓ / typecheck host+client ✓ / 262 tests ✓。

## 0.22.0-rc.2 (2026-11-30)

**段 4 · rc.2：浏览器通道从「桥路由」升级为「正式搜索源」。**

rc.1 只做到「curl 能调通」——`browserSearch` 是个桥路由，`advanced_search` / `auto` /
回退链完全用不到它。本 rc 把它接进引擎注册表。

### 命名：`<engine>_browser`（下划线后缀）

段 4 计划里写的是 `browser-baidu` 连字符，但仓库已有 `zhihu_global` / `zhihu_site`
下划线家族；混用会出现两派命名。**统一采用 `_browser` 后缀**（用户拍板）。

| id | 与现有引擎的关系 |
|---|---|
| `baidu_browser` | 与 keyed `baidu` **并存**：后者是百度官方 API（需 `BAIDU_API_KEY`），本项是**免 key 浏览器通路** |
| `so360_browser` | 与免 key `so360` 并存；360 HTTP 直连已稳定，本项属冗余通道 |
| `sogou_browser` | 新增（搜狗此前无任何可用通道） |

### 关键事实：这是百度唯一的免 key 通路

`src/engines/keyed/baidu.ts` 开头即 `if (!apiKey) throw new Error("Baidu search requires BAIDU_API_KEY")`。
也就是说现有 33 个引擎里，**不配 key 的百度根本不可用**。`baidu_browser` 填的是这个空洞，
不是「又多一个引擎」。

### 回退链策略（本次改动的真正风险点）
