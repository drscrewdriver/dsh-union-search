# 搜索引擎反机器人（验证码 / 验证页）表现档案

> 2026-12-21 · union-search 0.41.91 开发线（task_7.8 方向修正）
>
> 分工：**通用层（识别验证页、留存整页证据、提示人工处理）在传输层 [dsh-browser-cdp](../../../dsh-browser-cdp) 的 `src/antibot-evidence.ts` / `browser-fetch.ts`（1.35.0 开发线）**；本仓只做两件事：① 维护「哪个搜索引擎、在什么出口/窗口形态下、被什么形态的墙拦住」的档案（本文件）；② 搜索层消费传输层记录并决定**中断**（不自动重试、不换引擎）。
>
> 为什么这样分：浏览器访问任何站点都可能落到验证页，不只搜索引擎；识别与证据应贴着唯一看到整页 HTML / finalUrl / humanCheck 的那一层（browser-fetch）。上一轮草稿把通用识别与落盘写在 union-search（`verification-evidence.ts`）已撤销。

## 1. 引擎实测档案

| 引擎 / 入口 | 出口 / 形态 | 实测拦截形态（2026-12-21 及此前记录） | 识别信号（落点 / 标题 / 正文） | 来源 |
|---|---|---|---|---|
| **搜狗百科**（聚合百科候选，未注册） `www.sogou.com/baike?tab=baike&query=…` | 本机直连与本地代理 30987 均被拦 | `307` → `https://www.sogou.com/captcha/?m=1&antip=new_hd&from=…`（通用识别模式也写 `/antip=`），最终 `200`、`4,913` 字节验证页。**首跳 307 的正文是 Next 错误壳（`__next_error__`），不能据它判墙**，要看最终落点页。 | URL：`/captcha`、`/antip`；标题：验证码/安全验证类；正文：`SourceVerifyCode`、滑块文案、`tcaptchaAppId`。真机样本：`test/fixtures/engines/sogou-baike-botwall-live.html` | 2026-12-21 抓取；证据目录 `evidence/2026-12-21/sogou-baike-botwall/`（final URL、body、headers） |
| **搜狗资讯** `sogou_news_browser`（zixun 入口） | 新 headless profile vs 已有登录态 ego-lite | 冷 profile `302` → `/captcha`（需人工过一次）；过/带已有登录态时 ego-lite 真机 9 卡可解。 | 落点 `/captcha`；正文验证码特征 | 2026-12-21 findings |
| **搜狗网页** `sogou_browser` | 真机 4/4 次触发图片点选验证码 | 需人工在浏览器里过一次；之后的 cookie 可复用 2–3 次；自动跑等于每次都失败并触发 60s 冷却。 | humanCheck / 页面验证控件 | `src/engines/browser/serp.ts` 注释（0.23.0-rc.x 真机） |
| **搜狗图片** `pic.sogou.com/pics?query=` | 直连/代理真机 | **不是验证码墙**：无 captcha，但 37 张 `.img-layout` 全为与查询无关的占位图（无查询相关结果）→ 记为数据质量问题（G4 未闭合），不是反机器人拦截。 | 无 wall 信号；结果相关性为 0 | 2026-12-21 findings |
| **百度** `www.baidu.com/s?wd=…` / 资讯 / 百科 / 图片浏览器档 | 风控时跳转 | 滑块验证（`ds_svcp.html`）或通行证侧验证（点选/短信）；百度是**导航后**才渲染滑块 UI，传输层 `humanCheck` 探针在 t≈0ms 可能假阴性 `detected:false`，必须结合落点/标题。 | 落点：`/ds_svcp.html`、`bioc-static.cdn.bcebos.com`（验证页静态宿主）、`wappass.baidu.com`、`verify.baidu.com`；正文：「百度安全验证」「拖动滑块匹配曲线」「校验失败，请再试一次」 | `serp.ts` `detectBaiduVerifyWall`（0.39.0-rc.2 实测） |
| **Google** `google_browser` 等 | 直连 / 非 ego 出口 vs ego 代理出口 | 第一轮 headless Chrome 直连/普通代理：`429` → `/sorry/index`（reCAPTCHA 拦截页）；EU/首次访问可能落 `consent.google.com` 同意书（DOM 正常但零结果卡）。ego 代理出口第二轮实测 web/image/video/shorts/news 均正常（G8 解除）。 | 落点：`/sorry/`、`consent.google.com`；正文：`id="captcha-form"`、`g-recaptcha`、`unusual traffic` | `serp.ts` `detectGoogleWall`（0.24.10）；2026-12-21 二轮 findings §1 |
| **Google 垂直真机复验** `udm=vids` | headless Edge 经本地代理 30987 | 多次返回约 6.8KB 的异常流量挑战页（`0` 张结果卡）；不绕过挑战，真机 DOM 未取得，保持阻塞记录。`udm=39` 真机 8 卡已取得并校准。 | 挑战页（异常流量/验证特征）；无 `div.PmEWq` / `data-curl` | 2026-12-21 三十一轮 findings |
| **Mojeek** `mojeek_browser` | 冷 profile → 人工过一次后 | 冷 profile 被 Cloudflare 挑战页拦；**人工过一次验证后** 代理+有头 10/10 真链。 | Cloudflare 挑战 / humanCheck | `serp.ts` 注释（0.23.0-rc.8） |
| **Ecosia** `ecosia_browser` | 冷 profile → 人工过一次后 | 冷 profile `403` 挑战页；人工过一次 Cloudflare 后 10/10 真链。 | Cloudflare 挑战 / humanCheck | `serp.ts` 注释（0.23.0-rc.9） |
| **Brave** `brave_browser` | 冷 profile | 返回 188KB **空壳**（标题即 search.brave.com、零结果、**零验证码标记**）→ 不是墙，是空结果壳，`emptyHint` 单独说明。 | 无 wall 信号 | `serp.ts` 注释（0.23.0-rc.11） |

> 档案只登记**有出处的观察**；没有真机证据的引擎不猜。新增一条时请写清：日期、出口/窗口形态、HTTP 状态、落点 URL、页面字节数、命中信号、证据文件。

## 2. 通用层（dsh-browser-cdp 1.35.0 开发线）做了什么

- `src/antibot-evidence.ts`（新，通用不限于搜索）：
  - `detectVerificationPage(finalUrl, html)`：纯函数，扫 URL（`/captcha`、`/sorry`、`antip=`、`wappass`/`verify.baidu.com`、`ds_svcp.html`/`bioc-static.cdn.bcebos.com`/`seccaptcha`、`risk/verify`、`consent.google.com`）、标题（验证码/安全验证/人机验证/just a moment/unusual traffic…）、正文（`SourceVerifyCode`、滑块/点选/图形验证码、`g-recaptcha`/`h-captcha`/`cf-turnstile`/`geetest`、`wappass`/`ds_svcp` 等），最多扫正文前 200KB。正常结果页零信号。
  - `saveAntibotEvidence(input)`：写 `<rootDir>/<host>-<UTC时间戳>[-n]/`：`page.html`（整页原文）+ `meta.json`（`schema: browser-cdp-antibot-evidence/v1`、`capturedAt`、`url`、`finalUrl`、`statusCode`、`humanCheck`、`signals`、`title`、`htmlBytes`、`htmlTruncated`、`files`、`interrupt`）。不抛异常，写盘失败返回 `{ok:false,error}`。
  - `antibotEvidenceNote` / `verificationRecord`：给结果/文案用的一句话（证据目录或失败原因 + 信号 + `not solved automatically`）。
- `browser-fetch.ts`：
  - `rootDir` = `<deps.stateDir ?? resolveEgoStateDir()>/anti-bot-evidence`（Windows 默认在 `%LOCALAPPDATA%\ego-lite-linux\anti-bot-evidence\`）。
  - `fetchRenderedHtml` 在页面含任一信号（含 `humanCheck.detected` 追加 `humanCheck:<kind>`）时保存证据，并在 `FetchRenderedOk.verification` 返回 `{ suspected: true, signals, evidence, note }`；`bot-wall` 错误文案追加该 note，并带 `verification` 字段。
  - 正常页不写文件、不带该字段。
- 测试：`dsh-browser-cdp/tests/antibot-evidence.test.ts` 6 项（正反例、信号、落盘文件/字段、同毫秒避让、写盘失败、fetchRenderedHtml 集成带/不带 verification）。

## 3. 搜索层（本仓）怎么消费

- `src/engines/browser/serp.ts`：`BrowserFetchService.fetchRenderedHtml` 结果新增可选 `verification`（`TransportVerification`）；`browserSearch`：
  - 命中验证墙（`humanCheck` / `detectGoogleWall` / `detectBaiduVerifyWall` / `detectDomesticBotWall`）→ `{ok:false, code:"bot-wall"}`；`value` 带 `wall`、`verifyGrade:"strong"`、`evidence`（= 传输层 `verification.evidence` + 合并后的 `signals`）、`humanCheck`；`message` 保留「去哪个窗口、滑块用手拖、过完直接重试」，并追加传输层 `verification.note`；**不自动重试、不换引擎**。
  - 抽取 0 行且传输层 `verification.suspected === true` → `bot-wall`（`wall:"suspected-verification-page"`、`verifyGrade:"suspected"`），不再误报 `empty-serp`。
  - 老传输层（<1.35.0，无 `verification` 字段）：仍是 `bot-wall`，`evidence.ok=false`，`evidence.error` 写明需要 `dsh-browser-cdp >= 1.35.0`；0 行时仍走原 `empty-serp` 逻辑。
- 本仓**不再**包含通用验证页检测器或证据落盘（上一轮草稿 `src/engines/browser/verification-evidence.ts` 与导出已删除）。
- 测试：`test/verification-evidence.test.mjs` 6 项（传输层证据被消费、0 行疑似验证页、无 verification 仍 empty-serp、老传输层降级、源码钉点不含本地检测/落盘、本档案与真机样本存在）。

## 4. 真机样本附件

- `test/fixtures/engines/sogou-baike-botwall-live.html`：搜狗百科 307 跳转后最终 `/captcha/?m=1&antip=new_hd` 页面（约 5.6KB，保留 `SourceVerifyCode`、`tcaptchaAppId` 等特征，去掉无关脚本/样式）。
- 抓取时间 2026-12-21；请求与响应头/落点/字节数见 `.agents/plans/union-search-verticals/evidence/2026-12-21/` 对应记录。
