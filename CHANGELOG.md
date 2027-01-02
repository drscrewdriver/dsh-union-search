## 0.42.1 (2027-01-02)

- **`dsh.dataDirs` 协议 v3 声明（strict 零警告）**：按统一数据目录协议声明 `union-search` 区域并补充凭据/日志类 `exclude`（见 package.json）；`dataDirsVersion` 升到 3。仅 manifest 元数据变更，无运行时行为改动。

## 0.42.0 (2027-01-02)

- **`dsh.dataDirs` 协议 v2 声明**：`package.json` 的 `dsh` 字段新增 `dsh-union-search-data`（`root: "dshHome"`、`path: "union-search"`、`role: "cache"`，排除 `captcha-evidence`），声明浏览器依赖探测报告/部署回执等可重建数据。仅静态元数据，不新增运行时依赖。
- 验证：`dsh-data-dirs validate` ok（v2，1 area，0 error / 0 warning）；typecheck / test / build 全绿。

## 0.41.96 (2027-01-02)

**正式版**：与 `0.41.96-rc.1` 同构建转正（代码一致，经 rc 通道验证）。

- 吸收 PR #12（@pengwow）：`applySearchTakeover` 在 `searchProvider` 已是本插件钉选（`ours`）时不再提前 return，继续走 fetch 对账——关掉 `fetchTakeover` 后残留的 `fetchProvider: union-search` 现会被清回 `http`，不再让宿主报 `configured web provider "union-search" is registered but unavailable`。仅在值真正变化时写 `searchProvider` op；仅对账 fetch 时不再打「taking over」日志；第三方 fetch 钉选（`FETCH_PIN_NEUTRAL`）与搜索被第三方接管时的边界不变。
  - 新增 `test/fetch-pin-reconcile.test.mjs`（4 例 apply 级回归，已登记 `scripts.test`）；复验：`pnpm run typecheck` exit 0；`pnpm test` **770/770 pass / 0 fail / 0 skipped**；TDD 反证：还原 src 后新测试 2/4 失败。

## 0.41.95 (2026-12-27)

**正式版**：与 `0.41.95-rc.1` 同构建转正（代码一致，经 rc 通道验证）。

- **DSH 0.4.0 适配（rc 预发布，不动 `latest`）**：`package.json` 增 optional peer `@deepseek-ai/dsh-client-commands`（`0.4.0-alpha.1 || 0.4.0-alpha.2 || 0.4.0-alpha.3 || 0.4.0-rc.1`）；README 注明自定义组合时 `client-commands` 行须排在 `client-ui-commands` 之前；`engines.dsh` 与 `dsh-*` peer 上界抬到 `<0.5.0-0` 且枚举追加 0.4.0 线，`test/host-range.test.mjs` 同步；`npm test` 766/766。

## 0.41.94 (2026-12-27)

- 修复 `deepseek-tools` 文本搜索请求：按官方 Search API 发送 `{ type: "text", query, count }`（`count` 钳制 1–20、缺省 10），不再发送会被静默忽略的 `max_results`；抽出内部共享请求层（35s 超时 + 外部 signal、`redirect: "error"`、Bearer、统一 401/403 文案与带 detail 的非 2xx 错误），文本/图片两条路径复用。
- 新增付费显式专用引擎 `deepseek-image`（DeepSeek 官方图片搜索）：
  - 新增导出 `searchDeepSeekImage(input, apiKey, signal?, baseUrl?)`：文搜图 `text_to_image`（`query` 非空必填，带 `region` 拒绝）与图搜图 `image_to_image`（`imageUrl` 或裸 `imageBase64` 二选一，`query` 可选，`region` 映射 `{x_min,y_min,x_max,y_max}`）；`maxResults` 缺省 10、引擎上限 50。
  - 输入校验全部在发请求前完成：缺 key、url/base64 同给/都空、URL 非 http(s)/无 host/带凭据/>8192 字符、base64 `data:` 前缀/非法/空/解码 >32MiB、region 四数 ∈[0,1] 且 `xMax>xMin`/`yMax>yMin`。
  - 响应映射：页面 `url/title/snippet(summary 优先)/publishedAt(date)/score(rerank_score)/authority` + 可选 `image{url,thumbnailUrl,alt,originUrl}`；缺失字段省略、缺 url 行丢弃、按 url 去重并截断；401/403 走 key 无效文案，400 保留 detail（如 `Content Exists Risk`），402/429/5xx 可由既有 `classifyFailure` 分类；网络异常包装原始 message 与解析端点。
  - 注册：`ALL_ENGINES` / `EXPLICIT_ONLY_ENGINES` / `SAME_BILLING_FAMILY`（deepseek 族）/ `ENGINE_TAGS`（no-browser、paid、cn、none、slot:image）/ `ENGINE_KEY_REQUIREMENTS`（`DEEPSEEK_API_KEY` / `deepseekApiKey`）/ 导出基线 + `searchDeepSeekImage`；不进 `FREE_ENGINES` / `DEFAULT_FALLBACK_ORDER` / `PREFERRED_SOURCES`，image 槽默认链不含它 → 不显式点名就不会静默计费；`provider.search` 分支与设置页「测试引擎」分支接线；客户端 `ENGINES` 卡片同步（80 → 81）。
  - 新增工具 `image_search`（`video_search` 之后、`advanced_search` 之前）：扁平参数 `query/imageUrl/imageBase64/region/maxResults`（工具侧 maxResults 缺省 10、钳制 1–20；`region` 原样透传交由引擎校验）；严格输出 schema（`additionalProperties:false`）含可选 `image{url,thumbnailUrl,alt,originUrl}` 与 `score/authority`；render/finalizeContent 幂等且不输出 undefined；`disabledEngines` 含 `deepseek-image` 或缺 key 时拒绝且不发 fetch；提示词 toolBits 加 `image_search`（不进 `TOOL_TOPICS`/`HELP_TOPICS`；压缩常驻描述后总量 2142 ≤ 2300 字符）。
  - 测试：新增 `test/deepseek-image.test.mjs`（21 项，登记 `package.json` `scripts.test`）覆盖请求/全部输入校验/响应映射/错误分类/同计费去重/桩 ctx 注册与严格 schema/`advanced_search({engine:"deepseek-image"})` 端到端桩；更新 `test/deepseek-tools.test.mjs`（type/count/无 max_results）、`test/engine-tags.test.mjs`（81、slot 清单与 image 过滤）、`test/manual-engines-scope.test.mjs`（`KEY_GATED_ENGINES`）、`test/fixtures/exports-baseline.txt`、`test/host-range.test.mjs`（工具注册调用 6 → 7）；README 中英同步（引擎表/计数/特性/tag 矩阵/`image_search` 用法、region 格式、计费与 7 天临时链接说明）。
  - 验证：`pnpm run build` exit 0；`pnpm run typecheck` exit 0；全量 `pnpm test` **766 tests / 766 pass / 0 fail / 0 skipped**；`node scripts/star-version.mjs --check` exit 0；`git diff --exit-code -- lib` 为 0。发布走 npm dist-tag `next`（`latest` 保持 0.41.84 不动）。

## 0.41.93 (2026-12-23)

- 修复 dsh-union-search#10：`multi_search` 的输出 schema 在 `sources.items` 上 `additionalProperties: false`，却未声明 `runMultiSearch` 会保留的 deepseek-tools 透传数字字段 `score`（`rerank_score`）与 `authority`，导致 DSH 严格 tool-result 校验报 `not a declared property`。现声明两者为可选 `number`（不加 required/min/max），其余 strict 约束不变；render/参数/行为不变。
  - 新增 `test/multi-search-schema.test.mjs`（登记进 `package.json` `scripts.test`），用宿主校验器 `validateJsonSchemaValue`（`@deepseek-ai/dsh-tools`）断言：带 `score/authority`（含 0/-1 边界）的 `multi_search` 输出 0 违规；缺省通过；字符串/null 与未声明 `rerank_score` 仍被拒。
  - 验证：红→绿（修复前 `score`/`authority` 报 `not a declared property (additionalProperties: false)`；修复后 2/2 pass）；`pnpm run typecheck` exit 0；`pnpm run build` exit 0；全量 `pnpm test` **745 tests / 745 pass / 0 fail / 0 skipped**（exit 0）；build 后 `git diff --exit-code -- lib` 为 0。发布走 npm dist-tag `next`（`latest` 保持 0.41.84 不动）。

## 0.41.92 (2026-12-23)

- 修复 dsh-union-search#8：旧配置的 `fallbackOn` 仍只有旧六类，Bing 低相关降级（`low-relevance`）时无法触发回退。失败类清单收敛到 `src/engines/failure-classes.ts` 单一真源（`FAILURE_CLASS_META` / `FAILURE_CLASSES` / `DEFAULT_FALLBACK_ON` / `normalizeFallbackOn` / `migrateFallbackOn` / `FALLBACK_ON_VERSION = 2`）；`route.ts` 保留同名 re-export，客户端删除本地六项副本并改用共享元数据。
  - 新增 `fallbackOnVersion`（缺省 1）：启动时把旧配置迁移为含 `low-relevance` 的七类并落盘版本 2，覆盖 `installSection` / `register` / `configure` 三个设置面（`configure` 在旧 settings.yaml 迁移后串行执行）；运行期回退集合改用 `migrateFallbackOn` 兜底。版本 2 下用户显式取消 `low-relevance` 不再被加回（旧版空数组按 v1 迁移为只保留 `low-relevance`）。
  - 设置页列出并可勾选 `low-relevance`（中英标签 `classLowRelevance`）；加载时迁移，自动保存和全量保存都在同一次写入中携带 `fallbackOnVersion: 2`。
  - 导出面新增 `migrateFallbackOn`（245 → 246）；新增 `test/fallback-on-migration.test.mjs` 8 项（纯迁移语义、单一真源/客户端/服务端接线、三个设置面的 apply 级落盘、v2 不复活、写入失败只告警不阻断挂载）。README 中英同步为七类并说明迁移；BDD 阶梯登记新源文件为 index 80（0.41.92）并生成 `bdd/engines/failure-classes.feature`。
  - 验证：`pnpm run typecheck` exit 0；`pnpm run build` exit 0；全量 `pnpm test` **743 tests / 743 pass / 0 fail / 0 skipped**（exit 0）；导出基线 246 项。发布走 npm dist-tag `next`（`latest` 保持 0.41.84 不动）。

## 0.41.91 (2026-12-21)

- 反机器人验证 / 疑似验证码（task_7.8 方向修正，0.41.91 开发线）：通用识别、整页证据留存与文案**下沉到传输层 dsh-browser-cdp（1.35.0 开发线）**；本仓只保留「各搜索引擎反机器人表现」档案，并消费传输层记录做搜索层中断：
  - 传输层（dsh-browser-cdp）新增 `src/antibot-evidence.ts`：`detectVerificationPage(finalUrl, html)`（URL/标题/正文信号；正常结果页零误伤）、`saveAntibotEvidence`（`page.html` + `meta.json` 写到 `<stateDir>/anti-bot-evidence/<host>-<UTC时间戳>[-n]/`；不抛异常）、`antibotEvidenceNote`、`verificationRecord`；`browser-fetch.ts` 的 `fetchRenderedHtml` 在 `humanCheck.detected` 或页面信号命中时落盘，并随 `FetchRenderedOk.verification`（`suspected/signals/evidence/note`）返回；`bot-wall` 错误文案追加证据位置并带 `verification` 字段；正常页不写文件不带字段。新增 `tests/antibot-evidence.test.ts` 6 项，fetch 相关 4 套件 36/36 绿、tsc 通过。
  - 本仓撤销上一轮草稿：删除 `src/engines/browser/verification-evidence.ts`、对应 BDD 切片/feature 与 5 个导出（导出面回到 245）。`src/engines/browser/serp.ts` 的 `BrowserFetchService` 结果新增可选 `verification`（`TransportVerification`）：`browserSearch` 命中验证墙时把传输层记录放进 `value.evidence`（合并 `humanCheck:<kind>` 信号）并追加 `verification.note`；抽取 0 行且传输层 `verification.suspected` → `bot-wall`（`wall:"suspected-verification-page"`）不再误报 `empty-serp`；老传输层（<1.35.0）无该字段时仍按原逻辑 `bot-wall`，`evidence.ok=false` 且说明需要 `dsh-browser-cdp >= 1.35.0`。搜索层策略不变：命中即中断、不自动重试、不换引擎。
  - 新增 `docs/ANTIBOT.md`：各搜索引擎反机器人表现档案（搜狗百科 307→`/captcha/?m=1&antip=new_hd` 真机样本与首跳 Next 错误壳注意点、搜狗资讯冷 profile、搜狗网页点选码、百度滑块/ds_svcp 落点、Google /sorry 与 consent、Google 视频 udm=vids 挑战页、Mojeek/Ecosia 冷 profile、Brave 冷 profile 空壳、搜狗图片非墙的占位图问题）+ 传输层证据位置/字段/中断语义/旧传输层兼容说明。
  - 测试：`test/verification-evidence.test.mjs` 重写为 6 项（传输层证据被消费、0 行疑似验证页、无 verification 仍 empty-serp、老传输层降级、源码钉点不含本地通用检测/落盘、ANTIBOT.md 与真机样本存在）；真机样本 `test/fixtures/engines/sogou-baike-botwall-live.html` 保留。

## 0.41.90 (2026-12-21)

- 谷歌资讯垂直浏览器档 `google_news_browser`（`tbm=nws`；0.41.90 开发线，2026-12-21 八十一轮真机落盘 + 同出口 302 归因）：
  - 真机证据：headless Edge 经本地 HTTP 代理 30987 抓 `google.com/search?q=DeepSeek+Harness&tbm=nws&hl=en`（424,156 字节）：10 张 `div[data-news-cluster-id][data-news-doc-id]` 卡，每卡一个 `a.aJWbwf`（同页 About 锚 `a.Fx4vi` 不是结果）；卡内来源 `div.MgUUmf` / 标题 `div.n0jPhd` / 摘要 `div.UqSP2b` / 时间 `div.OSrXXb`。href 是 `/goto?url=<密文>&gsessionid=…` 不透明壳；同出口 curl 该地址实测 `302 Location: https://finance.biggo.com/news/<uuid>` → 真链可经逐条跟随得到。
  - `src/engines/browser/vertical-extract.ts` 新增 `extractGoogleNewsRows`：按 10 卡取字段，url = 绝对化的 `/goto` 壳地址（只认 `www.google.com/goto?url=`），snippet = 来源 · 时间 — 摘录（剥掉重复标题）；无标题/非谷歌域/无密文跳过、按壳去重。
  - 接线：`serp.ts` 的 `SLOT_SERP.google.news` 升 `ready/E1` 并带 `resolveLinks: true, resolveLinksDefault: 5`（`SLOT_READY_ENGINE_IDS` 自动派生 `google_news_browser` → SERP `google_news`）；`resolveTrackingRows` 拒收落回 `www.google.*` 的「假解析」；`route.ts`（FREE / BROWSER_TIER / EXPLICIT_ONLY）、`common.ts`（外网档默认 proxy+有头）、`tags.ts`（news/global、browser-free、free、captcha high）、`selection.ts`（`news·global` 第 2 顺位；`EGRESS_ROUTED_ENGINES`；删过时的 `news|global` 缺口注记）、`client/ui.ts`、`client/proxy-panel.ts` 同步。
  - 测试：真机摘录 fixture `test/fixtures/engines/vertical-google-news.html`（10 卡 + About 锚，密文/会话改成占位）；`test/google-vertical.test.mjs` +5 项（抽取器真机 fixture / 边界与去重、`browserSearch` + 假 `resolveUrl` 逐条换发布方真链且默认只展开 5 条、解不出的行丢弃 + 全部失败 `resolve-failed`、R8 `news·global` 选择）；计数 pin 更新（ENGINE_TAGS 79→80、ENGINES 79→80、browser tier 19→20、外网档 9→10、垂直槽声明 19→20）。
  - 验证：全量 `npm test` **729 tests / 729 pass / 0 fail**（EXIT=0，无跳过）；`npm run typecheck` 通过；README 中英同步；发布走 npm dist-tag `next`（`latest` 保持 0.41.84 不动）。

## 0.41.89 (2026-12-21)

- 谷歌图片垂直浏览器档 `google_image_browser`（`udm=2`；0.41.89 开发线，2026-12-21 七十九轮真机落盘 + 用户补代理后 ego 真机复验）：
  - 真机证据：headless Edge 经本地 HTTP 代理 127.0.0.1:30987 抓 `google.com/search?q=DeepSeek+Harness&udm=2&hl=en`（2,078,207 字节）：100 张 `div.vEWxFf[data-docid][data-lpage]`；`data-lpage` 100/100 为绝对源页 URL 且 0 个 google 域；标题 `img.HsbbGb[alt]` 100/100 非空；`img[src]` 仅 12/100 为 https（encrypted-tbn0.gstatic.com），其余 data: 懒加载占位；`a[href]` 是 `/goto?url=` 壳。用户补上代理后 ego 真机复验同 URL：100 卡 / 100 绝对 lpage / 100 非 google / 90 唯一 / 100 alt，`humanCheck.detected=false`；点首图出预览：`a.YsLeY` → deepseek.com/en/harness/（与 data-lpage 一致），大图 `img.sFlh5c…` 的 src 为源站原图 `deepseek.com/harness/images/deepseek-harness-social.jpg`（1200px）。**结论：取源页真链不需要预览点击**——`data-lpage` 即源页；预览大图 URL 属额外信息（RowResult 暂不承载），因此未改传输层、未新增 preview-click。
  - `src/engines/browser/vertical-extract.ts` 新增 `extractGoogleImageRows`：每张 `div.vEWxFf` 取 `data-lpage`（只收绝对 http(s)、非 google 域）+ `img.HsbbGb[alt]` 标题；空 alt / 非法或 google 自域 lpage 跳过；同源页多图去重留首条；绝不取 href 壳、不把 data: 占位当结果。
  - `SLOT_SERP.google.image` 升 `status:"ready", evidence:"E1"`（`rowSpec` + `extract`）；`google_image_browser` 加入 `BROWSER_EXPLICIT_ONLY`、`FREE_ENGINES`、`BROWSER_TIER_ENGINES`、`EXPLICIT_ONLY_ENGINES`、`OFFSHORE_BROWSER_ENGINES`、`DEFAULT_BROWSER_EGRESS`、`EGRESS_BROWSER_DEFAULT_PROXY`、`ENGINE_TAGS`（image/global、browser-free、free、captcha high）、`ENGINES`、`PREFERRED_SOURCES.image.global` 与 `EGRESS_ROUTED_ENGINES`；删除 `image|global` 的未注册缺口注记。
  - 测试：新增真机摘录 fixture `test/fixtures/engines/vertical-google-image.html`（前 14 张卡原样 outerHTML，14 卡 → 13 条唯一源页）；`test/google-vertical.test.mjs` 由 9 → 13 项（新增 4 项：真机落盘 13 行/标题/去重/不泄壳、合成边界、buildUrl+单次抓取不点预览+empty-serp、R8 选择与 auto 顺序）；相关校验清单更新（engine-tags 79、browser-provider 19、browser-tier-audit 19/9、slot-network 11 格等）。全量 `npm test` **724 tests / 724 pass / 0 fail / 0 skipped**，`npm run typecheck` 通过。版本号未改（仍 0.41.88）；改动未提交未发布。

## 0.41.88 (2026-12-21)

- 发布线（npm dist-tag `next`，`latest` 保持 0.41.84 不动）：本次把 `0.41.85`–`0.41.88` 开发线的改动合并发布；BDD 阶梯里的切片版本 0.41.85 / 0.41.86 / 0.41.87 继续预留给 `vertical-extract.ts` / `selection.ts` / `client/slot-order-panel.ts` 三个未发布切片。

- 谷歌短视频真机 DOM 校准（task_4.11c 复验，0.41.88 开发线）：
  - 2026-12-21 三十轮用 headless Edge 经本地 HTTP 代理 127.0.0.1:30987 真机抓 `google.com/search?q=DeepSeek+Harness&udm=39&hl=en`（约 710 KB，8 张 `div.WVV5ke[data-vid][data-curl][data-surl]`，标题 `[role=heading] span.Yt787`，发布信息 `span.E51IV`，`aria-label` 含作者）；
  - `extractGoogleShortsRows` 改为优先取标题节点 `[role=heading] span.Yt787`、发布信息取 `span.E51IV`（回退 `data-pubr` + `aria-label`）；旧版整卡 `innerText` 会把「0:57」「YouTube · 作者」「日期」粘进标题，已不再作为首选路径（保留为无 heading 节点的降级兜底）；
  - 新增真机 DOM 最小化摘录 fixture `test/fixtures/engines/vertical-google-shorts-live.html`（8 卡，仅剥 SVG/内联样式/统计属性/图片地址）+ `test/google-vertical.test.mjs` 第 9 项断言：8 条真链 `youtube.com/shorts/<vid>`、标题干净且含查询词、发布信息为「来源 · 作者」、`/goto?url=` 壳不外泄。`udm=vids` 经同一路径复测仍被 Google 判为异常流量（挑战页，无结果卡）→ 视频档本轮未取得真机 DOM，仍只由形态 fixture 覆盖。
- 跳转壳分类与「可收下的壳」窄口（task_4.13，0.41.88 开发线）：
  - `src/engines/browser/row-extract.ts` 新增 `classifyResultShell(url)`：识别五类壳 — `baidu-link`（`baidu.com/link?url=…`）、`so360-eclk`（`e.so.com/search/eclk?p=…`）、`sogou-vc-play`（`/vc/np?type=play&link=…`）、`google-goto`（`/goto?url=…`）、`google-url`（`/url?q=…|url=…`），其余返回 `null`；
  - 默认拒绝表补上 `e.so.com/search/eclk`、`/vc/np?type=play`、谷歌 `/goto`·`/url` 四类壳（相对旧表只收紧了壳形态，真结果不受影响）；`RowSpec.acceptShellKinds` + `isAcceptedShell` 让调用方按**壳种类**收下可跟随的壳（`baidu-link`、`google-goto`），`so360-eclk` / `sogou-vc-play` / `google-url` 无跟随实现，声明了也不放行；旧 `acceptShellPatterns` 保持兼容；
  - 导出面 +2（→245）：`classifyResultShell`、`isAcceptedShell`；`test/row-extract.test.mjs` 新增 3 项（五类壳逐类 + 非壳/畸形输入、窄口矩阵、`extractRows` 端到端收壳/拒壳）；相关 5 套件 43 项全绿；未改版本号、未提交；
- 谷歌视频 / 短视频垂直浏览器档接线（task_4.11，0.41.88 开发线；2026-12-21 二轮 G8 解除后按 findings 记录的结构实现）：
  - 新增 live 引擎 `google_video_browser`（`udm=vids`，video 槽）与 `google_shorts_browser`（`udm=39`，shorts 槽），均为 `network=global`、`browser-free`、显式专用，不进普通 web 自动链；`SLOT_SERP.google.video/shorts` 由 E2 pending 升为 E1 ready，`google_image_browser` 因真链需逐张点开预览取来源/大图而保持 pending-evidence、不写选择器、不注册。
  - `src/engines/browser/vertical-extract.ts`：新增 `extractGoogleVideoRows`（真链取卡片 `data-curl` → `data-surl`，只收绝对 http(s) 且非 google 域，`/goto?url=…` 壳与 Google 自域属性一律拒绝，标题 `h3`、发布方 `data-pubr`）与 `extractGoogleShortsRows`（真链 `https://www.youtube.com/shorts/<data-vid>`，缺失/非法时回退卡片上的绝对属性，标题剥掉开头时长与末尾「来源 · 作者」）。
  - 七点接线：`serp.ts`（SLOT_SERP + BROWSER_EXPLICIT_ONLY + BROWSER_PROVIDER_IDS/SERP_ENGINES 自动派生）、`route.ts`（FREE / BROWSER_TIER_ENGINES 尾部 + EXPLICIT_ONLY）、`common.ts`（OFFSHORE_BROWSER_ENGINES 外网档 + DEFAULT_BROWSER_EGRESS 默认 proxy，有头）、`tags.ts`（ENGINE_TAGS 76→78）、`client/proxy-panel.ts`（EGRESS_BROWSER_DEFAULT_PROXY）、`client/ui.ts`（ENGINES 76→78）、`selection.ts`（PREFERRED_SOURCES +video·global/+shorts·global（8→10 格）、EGRESS_ROUTED_ENGINES、移除两格缺口说明）。
  - 测试：新增 `test/google-vertical.test.mjs` 8 项（注册面/出口档位/证据门禁/R8 选择层 + 视频与短视频抽取的离线形态 fixture，断言真链、标题、发布方、壳不外泄、去重、empty-serp）；fixture `vertical-google-video.html` / `vertical-google-shorts.html` 是按 findings 记录的 DOM 事实构造的形态样本（非真机原始页面）；同步更新 engine-tags / browser-provider / browser-slot-matrix / browser-egress / slot-network / vertical-browser-engines 的计数与断言（并把搜狗资讯 fixture 断言从 6 卡修正为与真机 fixture 一致的 9 卡、放宽发布方域名含 `m.jiemian.com`）。
  - 验证：全量 `npm test` **716 tests / 716 pass / 0 fail**（EXIT=0，无跳过）；`npm run typecheck` 通过；README 中英双语同步；未改版本号、未 commit/publish（task_7.5 仍待用户确认）；未做真机复验（需 ego 代理出口）。
- R8 / task_8.5：设置页可调「类型(slot) × 地区(network)」默认顺序（`preferredSources`）：
  - 新配置字段 `preferredSources: Record<"slot|network", string[]>`（`src/settings.ts`，volatile 字典，缺省 `{}` = 默认 `PREFERRED_SOURCES` 顺序）；设置页新增独立区块「类型 × 地区 默认顺序」（`src/client/slot-order-panel.ts` + `ui.ts` 的 `slotOrder` Section），每格上移/下移/恢复默认，参与回填、自动保存与全量保存；与引擎卡片的 `TagFilterBar` 展示筛选互不影响。
  - `src/engines/selection.ts`：新增 `defaultCellCandidates`（默认候选池 = 首选表在前 + 标签命中的自动档）/ `normalizePreferredOverrides`（非法键与非数组丢弃）/ `effectiveCellCandidates`（覆盖只重排池内引擎，池外/跨格/显式专用 id 忽略，其余按默认补齐）/ `moveCellEngine`（相邻交换、不可变、回到默认即删覆盖）/ `resetCellOrder`；`resolveSelection` 接受 `preferredOverrides`，禁用、缺 key、浏览器门控与 global 出口预检仍逐引擎生效。
  - `selectionCacheKey(selection, overrides)`：仅当某格生效顺序异于默认时追加 `#ov:slot|net=...` 片段；`provider.search` 把 `cfg.preferredSources` 归一化后同时传给候选解析与缓存键，普通 `web_search` 不受影响。
  - 导出面 +5（→243）：`defaultCellCandidates`、`normalizePreferredOverrides`、`effectiveCellCandidates`、`moveCellEngine`、`resetCellOrder`；BDD 阶梯追加未发布切片 0.41.85–0.41.87（`vertical-extract.ts` / `selection.ts` / `client/slot-order-panel.ts`）并生成镜像。测试：新增 `test/slot-order.test.mjs`（14 项，含 provider 离线行为与设置页接线钉点），并登记 `package.json` test；README 中英双语同步。
- R8 运行时「按类型(slot) × 地区(network) 指定搜索」（0.41.85 开发线）：
  - `advanced_search` 新增可选 `slot`（单值/逗号多值，多值按给定顺序优先）与 `network`（`cn|global|auto`，缺省 auto）；两者都缺省或只传 auto 时逐字走旧路由（`web_search` 零回归），只传 `network` 等价 `slot:web`。不新增工具面。
  - 新增 `src/engines/selection.ts`（纯解析层）：`parseSlotNetworkSelection` / `resolveSelection` / `formatNoEngineSelectionError` / `engineMatchesSelection` / `selectionCacheKey`，候选 = enabled ∩ `ENGINE_TAGS.slot` ∩ `ENGINE_TAGS.network`，再排除 `disabledEngines`（含 `blockSystemSearch` 与 `browserTierEnabled=false`）、浏览器门控未就绪、缺 key/CLI/实例前置；每个被排除引擎带机器可读原因。
  - `PREFERRED_SOURCES[slot][network]` 数据表（8 个已填格、20 条）：每条带 evidence / hitRate（未采样写 `unmeasured`）/ captchaRisk（取自 `ENGINE_TAGS.captcha`）/ latencyMs（未测写 `null`）；列出的垂直档（多为原 EXPLICIT_ONLY）仅在该格被明确选择时进入自动候选，其余 EXPLICIT_ONLY 与 CONTINUATION_ONLY 不自动；dev 三档保持显式点名。
  - 显式 `engine` 仍 strict 最高优先且只在本选择内生效：标签不相容报 `engine-selection-conflict`（不替换）；`engine:multi`+slot/network、非法值报 `invalid-selection`；无候选报 `no-engine-for-selection`（列出全部被拦原因与该格未接线缺口，绝不回退到 web 或另一地区）；显式 engine + global 无出口通路报 `egress-unavailable`。错误带 `error.code`。选择驱动的结果在 `content` 末尾附 `Selection: …` 说明，缓存键包含选择。
  - 地区=出口（只改本次请求的配置副本 `regionEgress`）：`src/engines/common.ts` 的 `resolveEgress` / `resolveBrowserEgress` 支持 `direct`/`proxy` 覆盖（cn 强制直连、global 强制代理；`NEVER_PROXY_` 硬闸优先；无代理候选时浏览器层判 `proxy-required`，会话预检拦截不落回直连）；`src/engines/free/platform.ts` 的平台取数同口径（global 无代理抛 `egress-unavailable`）。诚实口径：走进程全局 fetch 的 API/keyless 引擎在显式 global 下以 `no-proxy-path` 排除；候选范围见 `EGRESS_ROUTED_ENGINES`。
  - 手册新增 `slot-network` 主题（`advanced_search` 入口包含它）；常驻面预算：`advanced_search` 新增两参数的同时把 `advance_fetch` 的长规则移入手册 `fetch-types`/`fields-syntax`，六工具说明总量 2262 → 2248 字符（上限 2300）。
  - 导出面 +8（→236）：`PREFERRED_SOURCES`、`SELECTION_GAP_NOTES`、`parseSlotNetworkSelection`、`resolveSelection`、`formatNoEngineSelectionError`、`engineMatchesSelection`、`selectionCacheKey`（另有既有未发布导出 `so360ImageUrl` 一并入基线）；`test/strict-engine.test.mjs` 的源码钉点随 `let preferred` 更新；`test/tool-face.test.mjs` 主题集加 `slot-network`。
  - 测试：新增 `test/slot-network.test.mjs` 22 项全绿并登记 `package.json` test；相关 38 套件回归 319 项 316 绿，3 红均为既有未发布 WIP（`bdd-anchors` manifest 缺 `vertical-extract.ts`、`proxy-panel-audit` 面板硬闸清单缺 6 id、`vertical-browser-engines` sogou news 夹具 9≠6，属 task_7.4）。README 中英双语、本 CHANGELOG 同步；版本号未 bump（留 task_7.5）。
- P0 修复 `fetchRaw` 经代理必报 `HTTP undefined`（`src/engines/common.ts`）：代理分支把 `withProxyFallback` 返回的 `{ value, proxy, note }` 外壳直接当响应解构；改为取 `.value`。`fetchRawWithRetry` / `fetchHtml` 及其上所有经代理的引擎（googlenews / naver / daum / mwmbl / csdn / sogou-video …）同时受益；`selection.ts` 的 googlenews 证据与 README 中英首选表随之改为「经代理可用（需代理候选）」。
- R8 出口补漏：`resolveEgress` 在 `regionEgress="proxy"` 且走代理时带 `strict: true`；`fetchRaw` 在 strict 下代理全挂/无候选一律抛错，不再回落直连（非 strict 调用保持旧行为）。新增导出 `fetchRaw` / `fetchRawWithRetry`（基线 240 项）。新单测 `test/fetch-raw-proxy.test.mjs` 4 项（本地目标 + 本地转发代理 + 死端口离线验证）；全量 `npm test` 694 项 692 绿，2 红为 task_7.4 既有 WIP（bdd-anchors manifest、proxy-panel 硬闸清单），本次未动。

## 0.41.84 (2026-12-20)

- 文档（README 中英双语）：新增「Parallel 引擎性质」简短说明（两条接入路径、质量取向、大陆出口局限、当前回退链定位），并在「为什么免费引擎不需要 key？」补上 Parallel 一条。不改动路由逻辑，不提升 Parallel 在 Auto 中的默认优先级。

## 0.41.83 (2026-12-18)

- 设置桥准入：能力探测改在注入 `webServer`/`settings` 的子上下文执行（父上下文只注入 `web`，此前探测必然落空并被缓存成 `none`）；`none` 不再永久缓存，未确认时按请求重探；19 条设置桥路由统一声明 `auth: 'required'`，并消费宿主传入的已认证 `peer` 作为权威准入凭据，修复反代 / 私有 SD-WAN（如 easytier）下已登录用户仍被回环兜底 403 `loopback requests only` 的问题。旧宿主（≤0.2.2）忽略该字段，继续走 `requestRejection` / 回环兜底；显式开关 `bridgeRestrictLoopback` 开启时仍叠加回环限制。

## 0.41.82 (2026-12-16)

- 宿主 0.3.0-rc.2：5 条 host peer 枚举尾部补 `0.3.0-rc.2`（dsh-client-ui-commands / -plugin-manager / -renderer、dsh-settings、dsh-tools）；`dsh.compatibility.dshReleases` 同步登记 `0.3.0-rc.2: experimental`；host-range 测试追加 rc.2 三条断言。

## 0.41.81 (2026-12-14)

- A 切片：BDD 镜像 `bdd/util/time.feature` 对应 `src/util/time.ts`；本版无额外内容提交。

## 0.41.81-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/util/time.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.80 (2026-12-14)

- B 切片：BDD 镜像 `bdd/util/text.feature` 对应 `src/util/text.ts`；本版无额外内容提交。

## 0.41.80-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/util/text.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.79 (2026-12-14)

- B 切片：BDD 镜像 `bdd/util/relevance.feature` 对应 `src/util/relevance.ts`；本版无额外内容提交。

## 0.41.79-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/util/relevance.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.78 (2026-12-14)

- B 切片：BDD 镜像 `bdd/util/http.feature` 对应 `src/util/http.ts`；本版无额外内容提交。

## 0.41.78-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/util/http.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.77 (2026-12-14)

- A 切片：BDD 镜像 `bdd/settings.feature` 对应 `src/settings.ts`；本版无额外内容提交。

## 0.41.77-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/settings.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.76 (2026-12-14)

- B 切片：BDD 镜像 `bdd/proxy-follow.feature` 对应 `src/proxy-follow.ts`；本版无额外内容提交。

## 0.41.76-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/proxy-follow.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.75 (2026-12-14)

- C 切片：BDD 镜像 `bdd/provider-update.feature` 对应 `src/provider-update.ts`；本版无额外内容提交。

## 0.41.75-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/provider-update.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.74 (2026-12-14)

- B 切片：BDD 镜像 `bdd/provider-takeover.feature` 对应 `src/provider-takeover.ts`；本版无额外内容提交。

## 0.41.74-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/provider-takeover.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.73 (2026-12-14)

- A 切片：BDD 镜像 `bdd/mcp_adapter.feature` 对应 `src/mcp_adapter.ts`；本版无额外内容提交。

## 0.41.73-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/mcp_adapter.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.72 (2026-12-14)

- B 切片：BDD 镜像 `bdd/index.feature` 对应 `src/index.ts`；本版无额外内容提交。

## 0.41.72-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/index.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.71 (2026-12-14)

- B 切片：BDD 镜像 `bdd/guidance.feature` 对应 `src/guidance.ts`；本版无额外内容提交。

## 0.41.71-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/guidance.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.70 (2026-12-14)

- B 切片：BDD 镜像 `bdd/fetch-provider.feature` 对应 `src/fetch-provider.ts`；本版无额外内容提交。

## 0.41.70-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/fetch-provider.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.69 (2026-12-14)

- A 切片：BDD 镜像 `bdd/fence.feature` 对应 `src/fence.ts`；本版无额外内容提交。

## 0.41.69-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/fence.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.68 (2026-12-14)

- C 切片：BDD 镜像 `bdd/engines/tags.feature` 对应 `src/engines/tags.ts`；本版无额外内容提交。

## 0.41.68-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/engines/tags.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.67 (2026-12-14)

- B 切片：BDD 镜像 `bdd/engines/route.feature` 对应 `src/engines/route.ts`；本版无额外内容提交。

## 0.41.67-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/engines/route.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.66 (2026-12-14)

- B 切片：BDD 镜像 `bdd/engines/model/openai.feature` 对应 `src/engines/model/openai.ts`；本版无额外内容提交。

## 0.41.66-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/engines/model/openai.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.65 (2026-12-14)

- A 切片：BDD 镜像 `bdd/engines/model/grok.feature` 对应 `src/engines/model/grok.ts`；本版无额外内容提交。

## 0.41.65-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/engines/model/grok.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.64 (2026-12-14)

- B 切片：BDD 镜像 `bdd/engines/model/gemini.feature` 对应 `src/engines/model/gemini.ts`；本版无额外内容提交。

## 0.41.64-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/engines/model/gemini.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.63 (2026-12-14)

- B 切片：BDD 镜像 `bdd/engines/model/claude.feature` 对应 `src/engines/model/claude.ts`；本版无额外内容提交。

## 0.41.63-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/engines/model/claude.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.62 (2026-12-14)

- B 切片：BDD 镜像 `bdd/engines/mcp.feature` 对应 `src/engines/mcp.ts`；本版无额外内容提交。

## 0.41.62-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/engines/mcp.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.61 (2026-12-14)

- A 切片：BDD 镜像 `bdd/engines/keyed/yuanbao.feature` 对应 `src/engines/keyed/yuanbao.ts`；本版无额外内容提交。

## 0.41.61-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/engines/keyed/yuanbao.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.60 (2026-12-14)

- B 切片：BDD 镜像 `bdd/engines/keyed/youcom.feature` 对应 `src/engines/keyed/youcom.ts`；本版无额外内容提交。

## 0.41.60-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/engines/keyed/youcom.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.59 (2026-12-14)

- B 切片：BDD 镜像 `bdd/engines/keyed/yandex-api.feature` 对应 `src/engines/keyed/yandex-api.ts`；本版无额外内容提交。

## 0.41.59-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/engines/keyed/yandex-api.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.58 (2026-12-14)

- B 切片：BDD 镜像 `bdd/engines/keyed/tinyfish.feature` 对应 `src/engines/keyed/tinyfish.ts`；本版无额外内容提交。

## 0.41.58-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/engines/keyed/tinyfish.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.57 (2026-12-14)

- A 切片：BDD 镜像 `bdd/engines/keyed/tavily.feature` 对应 `src/engines/keyed/tavily.ts`；本版无额外内容提交。

## 0.41.57-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/engines/keyed/tavily.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.56 (2026-12-14)

- B 切片：BDD 镜像 `bdd/engines/keyed/tapline.feature` 对应 `src/engines/keyed/tapline.ts`；本版无额外内容提交。

## 0.41.56-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/engines/keyed/tapline.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.55 (2026-12-14)

- B 切片：BDD 镜像 `bdd/engines/keyed/specstream.feature` 对应 `src/engines/keyed/specstream.ts`；本版无额外内容提交。

## 0.41.55-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/engines/keyed/specstream.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.54 (2026-12-14)

- C 切片：BDD 镜像 `bdd/engines/keyed/serply.feature` 对应 `src/engines/keyed/serply.ts`；本版无额外内容提交。

## 0.41.54-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/engines/keyed/serply.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.53 (2026-12-14)

- A 切片：BDD 镜像 `bdd/engines/keyed/serper.feature` 对应 `src/engines/keyed/serper.ts`；本版无额外内容提交。

## 0.41.53-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/engines/keyed/serper.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.52 (2026-12-14)

- B 切片：BDD 镜像 `bdd/engines/keyed/serpbase.feature` 对应 `src/engines/keyed/serpbase.ts`；本版无额外内容提交。

## 0.41.52-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/engines/keyed/serpbase.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.51 (2026-12-14)

- B 切片：BDD 镜像 `bdd/engines/keyed/perplexity.feature` 对应 `src/engines/keyed/perplexity.ts`；本版无额外内容提交。

## 0.41.51-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/engines/keyed/perplexity.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.50 (2026-12-14)

- B 切片：BDD 镜像 `bdd/engines/keyed/parallel.feature` 对应 `src/engines/keyed/parallel.ts`；本版无额外内容提交。

## 0.41.50-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/engines/keyed/parallel.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.49 (2026-12-14)

- A 切片：BDD 镜像 `bdd/engines/keyed/outcrawl.feature` 对应 `src/engines/keyed/outcrawl.ts`；本版无额外内容提交。

## 0.41.49-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/engines/keyed/outcrawl.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.48 (2026-12-14)

- B 切片：BDD 镜像 `bdd/engines/keyed/kimi.feature` 对应 `src/engines/keyed/kimi.ts`；本版无额外内容提交。

## 0.41.48-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/engines/keyed/kimi.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.47 (2026-12-14)

- C 切片：BDD 镜像 `bdd/engines/keyed/keenable.feature` 对应 `src/engines/keyed/keenable.ts`；本版无额外内容提交。

## 0.41.47-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/engines/keyed/keenable.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.46 (2026-12-14)

- B 切片：BDD 镜像 `bdd/engines/keyed/jina.feature` 对应 `src/engines/keyed/jina.ts`；本版无额外内容提交。

## 0.41.46-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/engines/keyed/jina.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.45 (2026-12-14)

- A 切片：BDD 镜像 `bdd/engines/keyed/google-cse.feature` 对应 `src/engines/keyed/google-cse.ts`；本版无额外内容提交。

## 0.41.45-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/engines/keyed/google-cse.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.44 (2026-12-14)

- B 切片：BDD 镜像 `bdd/engines/keyed/firecrawl.feature` 对应 `src/engines/keyed/firecrawl.ts`；本版无额外内容提交。

## 0.41.44-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/engines/keyed/firecrawl.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.43 (2026-12-14)

- B 切片：BDD 镜像 `bdd/engines/keyed/exa.feature` 对应 `src/engines/keyed/exa.ts`；本版无额外内容提交。

## 0.41.43-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/engines/keyed/exa.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.42 (2026-12-14)

- B 切片：BDD 镜像 `bdd/engines/keyed/doubao.feature` 对应 `src/engines/keyed/doubao.ts`；本版无额外内容提交。

## 0.41.42-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/engines/keyed/doubao.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.41 (2026-12-14)

- A 切片：BDD 镜像 `bdd/engines/keyed/domestic.feature` 对应 `src/engines/keyed/domestic.ts`；本版无额外内容提交。

## 0.41.41-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/engines/keyed/domestic.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.40 (2026-12-14)

- C 切片：BDD 镜像 `bdd/engines/keyed/deepseek-tools.feature` 对应 `src/engines/keyed/deepseek-tools.ts`；本版无额外内容提交。

## 0.41.40-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/engines/keyed/deepseek-tools.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.39 (2026-12-14)

- B 切片：BDD 镜像 `bdd/engines/keyed/deepseek-official.feature` 对应 `src/engines/keyed/deepseek-official.ts`；本版无额外内容提交。

## 0.41.39-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/engines/keyed/deepseek-official.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.38 (2026-12-14)

- B 切片：BDD 镜像 `bdd/engines/keyed/brave-api.feature` 对应 `src/engines/keyed/brave-api.ts`；本版无额外内容提交。

## 0.41.38-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/engines/keyed/brave-api.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.37 (2026-12-14)

- A 切片：BDD 镜像 `bdd/engines/keyed/baidu.feature` 对应 `src/engines/keyed/baidu.ts`；本版无额外内容提交。

## 0.41.37-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/engines/keyed/baidu.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.36 (2026-12-14)

- B 切片：BDD 镜像 `bdd/engines/keyed/aliyun.feature` 对应 `src/engines/keyed/aliyun.ts`；本版无额外内容提交。

## 0.41.36-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/engines/keyed/aliyun.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.35 (2026-12-14)

- B 切片：BDD 镜像 `bdd/engines/free/wechat.feature` 对应 `src/engines/free/wechat.ts`；本版无额外内容提交。

## 0.41.35-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/engines/free/wechat.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.34 (2026-12-14)

- B 切片：BDD 镜像 `bdd/engines/free/video.feature` 对应 `src/engines/free/video.ts`；本版无额外内容提交。

## 0.41.34-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/engines/free/video.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.33 (2026-12-14)

- A 切片：BDD 镜像 `bdd/engines/free/verticals.feature` 对应 `src/engines/free/verticals.ts`；本版无额外内容提交。

## 0.41.33-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/engines/free/verticals.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.32 (2026-12-14)

- B 切片：BDD 镜像 `bdd/engines/free/toutiao.feature` 对应 `src/engines/free/toutiao.ts`；本版无额外内容提交。

## 0.41.32-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/engines/free/toutiao.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.31 (2026-12-14)

- B 切片：BDD 镜像 `bdd/engines/free/sogou.feature` 对应 `src/engines/free/sogou.ts`；本版无额外内容提交。

## 0.41.31-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/engines/free/sogou.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.30 (2026-12-14)

- B 切片：BDD 镜像 `bdd/engines/free/so360.feature` 对应 `src/engines/free/so360.ts`；本版无额外内容提交。

## 0.41.30-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/engines/free/so360.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.29 (2026-12-14)

- A 切片：BDD 镜像 `bdd/engines/free/searxng.feature` 对应 `src/engines/free/searxng.ts`；本版无额外内容提交。

## 0.41.29-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/engines/free/searxng.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.28 (2026-12-14)

- B 切片：BDD 镜像 `bdd/engines/free/platform.feature` 对应 `src/engines/free/platform.ts`；本版无额外内容提交。

## 0.41.28-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/engines/free/platform.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.27 (2026-12-14)

- B 切片：BDD 镜像 `bdd/engines/free/more-serp.feature` 对应 `src/engines/free/more-serp.ts`；本版无额外内容提交。

## 0.41.27-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/engines/free/more-serp.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.26 (2026-12-14)

- C 切片：BDD 镜像 `bdd/engines/free/keyless.feature` 对应 `src/engines/free/keyless.ts`；本版无额外内容提交。

## 0.41.26-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/engines/free/keyless.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.25 (2026-12-14)

- A 切片：BDD 镜像 `bdd/engines/free/degoog.feature` 对应 `src/engines/free/degoog.ts`；本版无额外内容提交。

## 0.41.25-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/engines/free/degoog.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.24 (2026-12-14)

- B 切片：BDD 镜像 `bdd/engines/free/ddg.feature` 对应 `src/engines/free/ddg.ts`；本版无额外内容提交。

## 0.41.24-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/engines/free/ddg.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.23 (2026-12-14)

- B 切片：BDD 镜像 `bdd/engines/free/bing.feature` 对应 `src/engines/free/bing.ts`；本版无额外内容提交。

## 0.41.23-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/engines/free/bing.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.22 (2026-12-14)

- B 切片：BDD 镜像 `bdd/engines/free/agy.feature` 对应 `src/engines/free/agy.ts`；本版无额外内容提交。

## 0.41.22-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/engines/free/agy.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.21 (2026-12-14)

- A 切片：BDD 镜像 `bdd/engines/common.feature` 对应 `src/engines/common.ts`；本版无额外内容提交。

## 0.41.21-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/engines/common.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.20 (2026-12-14)

- B 切片：BDD 镜像 `bdd/engines/browser/serp.feature` 对应 `src/engines/browser/serp.ts`；本版无额外内容提交。

## 0.41.19 (2026-12-14)

- C 切片：BDD 镜像 `bdd/engines/browser/row-extract.feature` 对应 `src/engines/browser/row-extract.ts`；本版无额外内容提交。

## 0.41.19-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/engines/browser/row-extract.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.18 (2026-12-14)

- B 切片：BDD 镜像 `bdd/engines/batch-engines.feature` 对应 `src/engines/batch-engines.ts`；本版无额外内容提交。

## 0.41.18-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/engines/batch-engines.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.17 (2026-12-14)

- A 切片：BDD 镜像 `bdd/egress-tiers.feature` 对应 `src/egress-tiers.ts`；本版无额外内容提交。

## 0.41.17-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/egress-tiers.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.16 (2026-12-14)

- B 切片：BDD 镜像 `bdd/client/ui.feature` 对应 `src/client/ui.ts`；本版无额外内容提交。

## 0.41.16-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/client/ui.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.15 (2026-12-14)

- B 切片：BDD 镜像 `bdd/client/star-row-copy.feature` 对应 `src/client/star-row-copy.ts`；本版无额外内容提交。

## 0.41.15-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/client/star-row-copy.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.14 (2026-12-14)

- B 切片：BDD 镜像 `bdd/client/proxy-panel.feature` 对应 `src/client/proxy-panel.ts`；本版无额外内容提交。

## 0.41.14-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/client/proxy-panel.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.13 (2026-12-14)

- A 切片：BDD 镜像 `bdd/client/priority-order.feature` 对应 `src/client/priority-order.ts`；本版无额外内容提交。

## 0.41.13-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/client/priority-order.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.12 (2026-12-14)

- C 切片：BDD 镜像 `bdd/client/index.feature` 对应 `src/client/index.ts`；本版无额外内容提交。

## 0.41.12-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/client/index.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.11 (2026-12-14)

- B 切片：BDD 镜像 `bdd/client/css.feature` 对应 `src/client/css.ts`；本版无额外内容提交。

## 0.41.11-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/client/css.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.10 (2026-12-14)

- B 切片：BDD 镜像 `bdd/client/auto-save.feature` 对应 `src/client/auto-save.ts`；本版无额外内容提交。

## 0.41.10-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/client/auto-save.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.9 (2026-12-14)

- A 切片：BDD 镜像 `bdd/cli/server.feature` 对应 `src/cli/server.ts`；本版无额外内容提交。

## 0.41.9-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/cli/server.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.8 (2026-12-14)

- B 切片：BDD 镜像 `bdd/cli/restore.feature` 对应 `src/cli/restore.ts`；本版无额外内容提交。

## 0.41.8-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/cli/restore.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.7 (2026-12-14)

- B 切片：BDD 镜像 `bdd/browser-dep.feature` 对应 `src/browser-dep.ts`；本版无额外内容提交。

## 0.41.7-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/browser-dep.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.6 (2026-12-14)

- B 切片：BDD 镜像 `bdd/advance.feature` 对应 `src/advance.ts`；本版无额外内容提交。

## 0.41.6-rc.1 (2026-12-14)

- 预发布：BDD 镜像 `bdd/advance.feature` 与本切片同 commit；正式版为同构建双发。

## 0.41.5-compat.3 (2026-12-14)

**适配 DSH 0.3：`engines.dsh` 上界收到 `<0.4.0-0`（合并 0.41.5-compat.2 与 Unreleased 三段记录）**

宿主范围：

- `engines.dsh`：`>=0.1.0-rc.2 <0.3.0-0` → `>=0.1.0-rc.2 <0.4.0-0`（**双端**；`-0` 把 0.4.0 的预发布也挡住）。
  0.3 线（alpha.1 / rc.1 / 0.3.0）全部放行，0.4 明确不承诺 —— 与 D-1 双线口径（0.2.2-rc.5 基线 + 0.3.0-rc.1 上界）一致。
  早前一度写成开区间（`>=0.1.0-rc.2`）只是为了不被 host-farm 的 `is incompatible with dsh` 误杀；补上 `<0.4.0-0` 同样满足，且不虚报 0.4 可用。
- `dsh.compatibility.dshReleases` 增两条：`0.3.0-alpha.1` / `0.3.0-rc.1` = `experimental`（client 半边未实测）。
- **枚举式 peer 补 `0.3.0-rc.1`**：`@deepseek-ai/dsh-client-ui-commands` / `-plugin-manager` / `-renderer`、`dsh-settings`、`dsh-tools` 的逐版本白名单尾部追加 `|| 0.3.0-rc.1`；0.4 仍不枚举。
- **本仓不需要门控修复**：工具面是 6 个单参注册的工具、无 `when`、不用 `AgentToolRegistry`；0.2.3-alpha.3 的注册面换成 `register(tool)` + `include(registry)` 对它无影响。对照 `dsh-browser-cdp`（38 个工具、按 `when` 逐会话收窄）就必须改。

断言与文档：

- `test/host-range.test.mjs`：断言双端区间语义（`0.1.0-rc.1 ✘ / 0.1.0-rc.2 ✔ / 0.2.3-alpha.3 ✔ / 0.2.2-rc.5 ✔ / 0.3.0-alpha.1 ✔ / 0.3.0-rc.1 ✔ / 0.3.0 ✔ / 0.4.0-alpha.1 ✘ / 0.4.0 ✘`），并锁住枚举 peer 必须含 `0.3.0-rc.1`、不得含 `0.4.0`。
- 新增一条**注册形状断言**：源码里 6 个工具注册调用必须都是单参（`tools.register(` 后不出现 `, {`），防止未来有人给它加 `when` 而引入同一门控缺口。
- README 中英两处（`:243` / `:676`）把「开区间 / 五条 peer 不含 0.3」的旧措辞改为双端区间 + 已含 `0.3.0-rc.1`。

版本字面量与产物：

- src/provider-update.ts 与 src/client/ui.ts 的 PLUGIN_VERSION 0.41.5-compat.1 → 0.41.5-compat.3；tools/star-row.mjs 的页脚版本同步。
- test/version-sync.test.mjs 断言 host 侧与客户端卡头的 PLUGIN_VERSION 都等于 package.json；compat.1 → compat.2 那次 bump 漏了这三处字面量。
- lib/ 产物已重建（lib/index.js 与 lib/client.js 内的版本串同步）。

验证：

- 把区间改回无上界 → `0.4.0-alpha.1 ✘` 断言变红；恢复后 `pass`。
- 手工给任一 `tools.register(` 补 `, {when}` → 注册形状断言变红；撤掉 → 绿。
- `node --test test/version-sync.test.mjs test/host-range.test.mjs` 全绿；`pnpm install --frozen-lockfile --lockfile-only` 退 0。

## 0.41.4 — 严格模式误判 + 相关性守卫双向失效 + bing 降级兜底
