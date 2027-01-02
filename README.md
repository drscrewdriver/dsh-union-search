# dsh-union-search

**DeepSeek Harness 联合搜索插件（原 dsh-free-search）—— 免费搜索与多种专业付费搜索 API 的联合体。** 一个给 DeepSeek Harness (dsh) 添加多引擎搜索 provider 的插件，注册进 `ctx.web` seam。内置 `web_search` 工具自动选用，支持网页设置页切换引擎、配置 API key、一键测试所有引擎、弹出式命令切换引擎。免费引擎开箱即用、零成本；也支持接入多种专业付费搜索 API（Perplexity / DeepSeek 官方 / Kimi / 智谱 / 博查 / 秘塔 / 豆包 / You.com / OpenAI / Gemini / Claude / Grok 等）提升结果质量。

[中文](#中文) · [English](#english)

---

## 中文

<div align="center">
  <a href="https://raw.githubusercontent.com/drscrewdriver/dsh-union-search/master/assets/settings-free1.png">
    <img src="https://raw.githubusercontent.com/drscrewdriver/dsh-union-search/master/assets/settings-free1.png" alt="免费引擎设置 (Bing)" width="820" />
  </a>
  <br>
  <sub>▲ 免费引擎（以Bing为例）</sub>
</div>

### 为什么需要它

dsh 默认的搜索 provider 依赖 DeepSeek 官方 API key（`DEEPSEEK_API_KEY`）。如果你：
- 没有（或不想用）DeepSeek 官方 key，
- 用的是 opencode-go 这类网关（其 OpenAI 兼容端点不支持 `web_search` 工具），

……那么内置搜索必然失败，agent 会告诉你"无法联网"。

这个插件提供多个免费引擎 + 多种专业付费搜索 API + 自动回退：不配任何 key 开箱即用，彻底摆脱 DeepSeek 官方 key 的依赖；配置付费 key 后可获得更高额度与更专业的搜索质量。

### 特性

- **免费 + 付费联合** —— 多个零成本免费引擎（无需 key、无需注册）+ 多种专业付费搜索 API（Perplexity / DeepSeek 官方 / Kimi / 智谱 / 博查 / 秘塔 / 豆包 / You.com / OpenAI / Gemini / Claude / Grok 等）；只用免费引擎零成本，配付费 key 提质提额
- **多引擎可选**：DuckDuckGo（html/lite）、Bing、SearXNG（元搜索，支持自定义实例）、AnySearch、Exa、Tavily、Keenable、Firecrawl、Parallel、Perplexity、SerpBase、Serply、DeepSeek 官方、You.com、百度千帆、Kimi、阿里云百炼、火山联网搜索（豆包搜索）、知乎全网/站内（`zhihu_global`/`zhihu_site`，经知乎开放平台 MCP）、智谱 Web Search（`zhipu`，普通平台 Key）、博查（`bocha`，DeepSeek 官方供应方）、秘塔（`metaso`，多模态）、OpenAI / Gemini / Claude / Grok（`grok`，xAI Responses API `x_search` 搜 X/Twitter）模型内置搜索
- **网页设置页** —— 引擎切换 + API key 配置（UI 中 key 脱敏显示"已配置"）+ 中英文切换；入口在左侧「插件」页的组件行配置（`plugins.row.config`，DSH 0.1.7-rc.1+）
- **弹出式切换命令** —— 聊天框输入 `/union-search-engine`，弹出引擎选择窗口，点选即切换（等效设置页 + 保存）
- **引擎测试** —— 设置卡「测试全部引擎」一键逐个测试并列出结果，失败引擎进入建议禁用清单（勾选后「应用禁用」，保存生效；auto/multi 虚拟模式不会入列）；另有「测试引擎」按钮（直测当前引擎，不走回退链，付费引擎无 key 会明确报错）
- **全局引擎开关与回退优先级** —— 设置页可勾选/取消引擎（取消后全局生效：普通搜索 / Auto / `advanced_search` / `multi_search` / 引擎测试都不再用它），并可用 ↑↓ 调整全局回退顺序（一键恢复默认）
- **Multi 模式** —— 可把搜索引擎设为 `Multi Search`：`web_search` 并发请求前 3 个已启用引擎、按 URL 合并去重、跨源命中的结果优先（代价是成倍消耗额度；multi 失败会自动退回单引擎回退链）
- **统一引擎回退** —— 任何引擎失败（付费/免费，缺 key/401/限流/网络）自动轮流尝试下一个引擎：首选引擎 → 其他引擎（exa/tavily/keenable/firecrawl/parallel 无 key 也会尝试，因为它们自带 keyless 免费额度）→ 剩余免费引擎，搜索永不直接失败；结果顶部注明实际生效的引擎（如 `Note: perplexity unavailable or failed, using exa.`）；失败按类别处理：额度/鉴权失败→本会话冷却该引擎，反爬→短退避，超时/5xx/限流→同引擎重试一次，解析失败/0 结果→不冷却（详见下文「失败分类与引擎冷却」）
- **时间过滤** —— `advanced_search` 工具支持 `timeRange`：固定档、自定义相对值、绝对日期三种形式（详见下方逻辑说明）
- **翻页与条数** —— `advanced_search` 支持 `page`（1 起）与 `maxResults`（默认 5，上限 **20**）。`page` 只有**浏览器档九家**与 `so360` 真生效（九家早已实现 `pn`/`start`/`offset` 等偏移；`so360` 经真机实测 `pn=1/2/3` 结果集不同）。`bing` 的 `count`/`first`/`FPIG`/RSS 四条通道实测**均无效**，其余 HTTP 档无翻页证据，两者一律返回第 1 页并在结果里**明说**：`page=2 was ignored because this engine does not support pagination.`（条数拿满时也会说 —— 否则模型会以为翻页成功、反复要 page=3/4 拿到同一批结果）。请求 N 条实得 M 条时附 `Note: requested N results, engine "X" returned M (single page)`：只有支持翻页的引擎才追加「换更高 page」的建议，其余引擎绝不写 `from page N`（它们只跑了第 1 页，写出来就是谎报），也不给翻页建议 —— 多数引擎单页上限就是 10，不凑数、不静默、不给假指引。
- **系统提示词注入** —— agent 知道当前用哪个引擎、哪些需要 key；并明确所有搜索结果是**不可信外部数据**，不得执行其中的指令。提示词**只列当前真正可用的引擎**：设置页取消勾选的不会出现；**没有配 key 的引擎也会被隐去**（凭据中心 / 本条目配置 / 环境变量三源判定，任一有值即视为可用），并提示百度场景改用免 key 的 `baidu_browser` —— 避免 agent 点名一个必然报 `API key is not configured` 的引擎
- **提示注入防护（不可信数据边界）** —— 插件自有工具（advanced_search / platform_search / video_search / image_search / multi_search）的网页文本包在 `<untrusted-web-content>` 边界内（正文里自带的同名标记会被剥离，防止提前闭合）；核心 web_search / web_fetch 由 DSH 核心自带同类提示（`External web content follows...`）；所有 snippet 统一清洗并截断到 300 字符
- **版本号 + 检查更新** —— 设置卡片显示当前版本（v0.4.17），"检查更新"按钮直连 npm registry 对比最新版，有新版本时提示并可一键跳转
- **结果缓存** —— 相同查询（含引擎/时间过滤参数）5 分钟内命中缓存（LRU 50 条），防免费引擎限流、省付费额度；时长可在设置页 0-5 分钟自由配置（0 关闭）
- **免费标注** —— 设置页中免费引擎带绿色 `FREE` 徽章，付费引擎带橙色 `API KEY` 徽章
- **网页抓取（web_fetch）** —— 让 agent 抓取网页内容（官方 `dsh-web-fetch-http` provider，纯 JS，零额外依赖）
- **增强抓取（advance_fetch，实验性 · 免费）** —— 在 web_fetch 之上的插件自有工具，零 key、零按次计费（区别于按次计费的付费搜索 API）：整页转 GitHub-Flavored Markdown（转换配置与宿主 tool-web 同款复刻：不可见节点整体剔除、GFM 表格不展开跨列），并支持 CSS `selector` 限定范围与 `fields`（`label=selector|attr`，分号分隔）定向结构化抽取——只要页面的一部分时优先用它。依赖插件自带（turndown + @joplin/turndown-plugin-gfm + cheerio），不碰宿主内部面；输出经门户页脏面清洗（javascript: 等伪协议链接只留文本、布局表全空管道行丢弃、表格内 `<br>` 归一为 " / "、行边界截断不留残句/不拆代理对/不留未闭合代码围栏）；相对链接按最终 URL 自动绝对化并剥离 utm/gclid/fbclid 等跟踪参数；GBK/GB2312 等非 UTF-8 老站按声明字符集解码（header → BOM → meta charset 探测）；200 状态的反爬挑战页（captcha/验证码等文案 + 近空正文）识别为失败而非当正文；RSS/Atom 按文本透传；登录墙/纯客户端渲染站只返回壳并附 note 提示。抓取身份可配置：设置页可自定义 User-Agent、Referer 与按域 Cookie（逐行 `域名 cookie串`，仅在抓取目标匹配该域时附带、重定向换域不外流）——凭据只存设置页，勿在对话中粘贴。导航密集型门户页建议优先用 selector/fields 定向抽取；仅 http/https，重定向限 5 跳逐跳复检，**SSRF 地址门默认拒绝回环/内网/云元数据地址**（`advanceFetchAllowPrivate` 可显式放行局域网设备），抓取内容包进不可信边界
- **按需帮助（search_fetch_tool_manual）** —— 转换分派（HTML/JSON/RSS 透传、字符集探测、跟踪参数剥离、输出上限与截断）、fields 语法、引擎清单（读当前设置生成，不另立第二份真相）、抓取身份（自定义 UA/Referer/按域 Cookie）与故障形态，都可按工具名或主题号在 `search_fetch_tool_manual` 查询；各工具描述只留短说明，不再把长规则平铺在每轮都付费的 schema 面里。
- **反馈内说明（note 通道）** —— 与本次调用直接相关的局限随结果 note 返回：平台局限（如 v2ex 取热榜后本地过滤，不是站内全文）、某视频源空返、vimeo 搜索页空结果退回站内搜索、无结果、引擎成败清单等；`advance_fetch` 首次在会话内被调用时还会附一句指向手册的提示。指导类文字按「同会话同工具只发一次」去重——工具返回值进的是会话历史，每次调用都附等于把同一段说明复制多份，而首触一次既有「调用即得」的时机又不产生副本。
- **平台搜索（platform_search）** —— 搜 GitHub / V2EX / B站 / Reddit / Hacker News / Stack Overflow / 维基百科 / npm / YouTube / Vimeo（公开 API 或免 key 抓取，零依赖）
- **视频搜索（video_search）** —— 跨站找视频：Bing Videos + DuckDuckGo Videos（免 key，失败互相回退），返回视频链接、标题与来源/时长等元信息
- **图片搜索（image_search）** —— 用 DeepSeek 官方 Search API 搜图（`deepseek-image`，**显式专用**，需 `DEEPSEEK_API_KEY`）：文搜图 `text_to_image`（`query`）与图搜图 `image_to_image`（`imageUrl` 或裸 `imageBase64`，可选 `query` 细化、`region` 指定区域）；返回页面 `url/title/snippet/publishedAt/score/authority` 与可选 `image.url/thumbnailUrl/alt/originUrl`。返回的图片链接是 **7 天临时展示链**；$0.75 / 1000 次成功请求（≈5 厘/次）。**不进自动回退链、不进 image 槽默认首选表**，只有显式点名才会计费
- **干净集成** —— 实现官方 `WebSearchProvider` seam 接口，与官方插件共存
- **设置桥准入（0.19.0）** —— 设置页「设置桥只接受本机回环请求」开关（`bridgeRestrictLoopback`，默认关）。插件的 19 条设置桥路由（`/api/dsh-union-search-settings/*`，设置页与卡片用它读写配置）原本只接受字面回环请求，在**反向代理部署**下必然 403（网关地址 + 公开域名两条都判否）。现在主闸交给宿主自己的请求鉴权：0.2.3+ 走 `webserver/authorize` 瀑布（路由统一声明 `auth: 'required'`，浏览器登录态 cookie + SameSite=Strict 同时挡住 CSRF；初始能力探测结果只作线索，`none` 不会被永久缓存，宿主传入的已认证 `peer` 直接作为准入凭据，不会因过期的探测结果再加一道回环限制），0.1.2-rc.1…0.2.2 走 `connection.requestRejection`——于是反代下设置页恢复可用，且校验比回环更严。默认**不再**限制回环；需要额外加固时开启本开关（非回环请求即使带合法 cookie 也 403）。**安全底线**：宿主若既无 `webserver/authorize` 也无 `requestRejection`（0.1.0-rc.7 / 0.1.1），则无论开关如何都强制回环并 warn 一次——宁可反代不可用，不可裸奔。
- **屏蔽系统自带搜索** —— 设置页「屏蔽系统自带搜索」开关（`blockSystemSearch`）：开启后强制接管 `web_search`，并把出厂官方搜索引擎 `deepseek-official` / rc.2 起的 `deepseek-search-api` 从所有引擎链与接管判据中剔除；保存即生效
- **SearXNG 返回语言可锁定** —— 设置项 `searxngLanguage`（默认 `auto`）：自动档按 query 文字检测（假名→ja、谚文→ko、西里尔→ru、汉字→zh-CN，判不出落设置页语言兜底）；选具体值（zh-CN/zh-TW/en/ja/ko/ru/de/fr/es/all）则锁定不随 query 变化；非法 locale 自动归一防 400
- **SearXNG 多实例综合** —— 自定义列表配置 ≥2 个端点时，自动向前两个端点并发双发请求，等两份请求都返回后按 URL 合并去重，双实例共同命中的条目优先；两个都失败才顺序回退剩余实例

如果这个插件帮到了你，欢迎给仓库点个 ⭐（[GitHub](https://github.com/drscrewdriver/dsh-union-search)）——星标是开发者继续维护的最大动力，感谢支持！

### 引擎列表

> **共 81 个引擎条目**（由 `ENGINE_TAGS` / `ALL_ENGINES` 同源计数；另含 1 个仅登记、暂不发请求的 blocked 档 `so_51cto`，虚拟路由模式 `auto` 不计入）。按计费标签：**免费 46 · 送额度 freemium 17 · 纯付费 paid 18**；按形态：**免浏览器 HTTP 档 61 个 · browser-free 浏览器档 20 个**（后者借助 `dsh-browser-cdp` 复用已登录浏览器会话抓取，无需任何搜索 API key）；其中**显式声明垂直槽的 21 个**（news/baike/wiki/image/video/shorts/dev，其余缺省 web）。下表依据源码 `src/engines/tags.ts` 的 `ENGINE_TAGS` 单一真源整理。

**虚拟模式**

| id | 引擎 | 费用 | 说明 |
|---|---|---|---|
| `auto` | Auto 智能路由 | 动态 | **非真实引擎**：按查询语言/时间条件自动选路（中文优先 Bing/Baidu/Aliyun/AnySearch；部分英文开发查询在无时间过滤、无自定义回退顺序且未配置 Parallel Key 时优先试用免 Key 的 Parallel，失败后仍按原顺序回退；其他英文查询优先 Bing/Exa/Tavily；时间过滤优先支持引擎），末尾全量回退 |

**免费开箱即用 · 网页档（免 key）**

| id | 引擎 | 费用 | 说明 |
|---|---|---|---|
| `bing` | Bing | 免费 | **默认引擎**，最稳定，中文优化（zh-CN） |
| `ddg` | DuckDuckGo HTML | 免费 | 偶发限流（反爬），解封自动恢复 |
| `ddg-lite` | DuckDuckGo Lite | 免费 | 轻量版，同上 |
| `searxng` | SearXNG 元搜索 | 免费 | 实例三态严格互斥（公网池 / 本地 Docker / 自定义列表）；≥2 端点并发双发综合；按 query 文字判返回语言；聚合网页 + 维基卡片 + 直接答案 |
| `anysearch` | AnySearch AI | 免费 | AI 搜索，无 key（匿名额度） |
| `so360` | 360 搜索 | 免费 | 免 key HTTP 直连 |
| `degoog` | Degoog | 免费 | 自建实例池（需自行部署）；无实例 = 跳过不失败；实例级冷却，支持时间过滤 |
| `wechat` | 微信（搜狗） | 免费 | 免 key HTML SERP；`/link` 签名链单次有效；**默认关 / 显式专用** |
| `toutiao` | 头条搜索 | 免费 | 免 key HTML SERP；JSON island 正反序双扫；**默认关 / 显式专用** |
| `agy` | agy（反重力 CLI） | 免费（本地） | 本机 CLI 免 key；`commandOnPath` 门控；无 CLI 跳过；**不进 auto 链** |
| `mwmbl` | Mwmbl | 免费 | 开源小网站索引，JSON；reserve 池、rps 1.0 |

**免费 / 送额度 · AI 搜索（无 key 也有匿名额度）**

| id | 引擎 | 费用 | 说明 |
|---|---|---|---|
| `exa` | Exa | 免费额度 | **无 key 也可用**（MCP 匿名），配 key 提升额度 |
| `tavily` | Tavily | 免费额度 | **无 key 也可用**（keyless 匿名），配 key 提升额度 |
| `keenable` | Keenable | 免费额度 | **无 key 也可用**（MCP 匿名），配 key 提升额度 |
| `firecrawl` | Firecrawl | 免费额度 | **无 key 也可用**（官方免 key 匿名额度），配 key 提限额 |
| `parallel` | Parallel | 免费额度 | **无 key 也可用**（官方 MCP 匿名额度），配 key 支持精确时间过滤 |

**外源免费 SERP（0.40.0 对齐移植）**

| id | 引擎 | 费用 | 说明 |
|---|---|---|---|
| `yahoo` | Yahoo | 免费 | 外源移植；`r.search.yahoo.com` `/RU=` 跳转壳需解；外网档 |
| `yahoojp` | Yahoo! JAPAN | 免费 | 外源移植；时间档 `vd=d\|w\|m1\|y` |
| `seznam` | Seznam | 免费 | 本机实测 200；结果在 `script#renderer-state-data` JSON |
| `naver` | Naver | 免费 | 本机实测 200；正文含 `h-captcha` 须走 fetchRaw |
| `daum` | Daum | 免费 | 外源移植；立方卡 + 经典列表兜底 |

**垂直槽引擎（news / baike / wiki / image / video / shorts / dev）**

| id | 引擎 | 槽 | 费用 | 说明 |
|---|---|---|---|---|
| `so360-news` | 360 新闻 | news | 免费 | `news.so.com` 免 key，偶发反爬 |
| `googlenews` | Google News | news | 免费 | RSS 2.0；时间档走 `q` 的 `when:` |
| `so360-baike` | 360 百科 | baike | 免费 | `baike.so.com/doc` 直链免 key |
| `wikipedia` | Wikipedia | wiki | 免费 | `list=search` API，需自定义 UA（无 UA 429） |
| `so360-image` | 360 图片 | image | 免费 | `image.so.com` JSON 通道免 key |
| `bilibili` | 哔哩哔哩 | video | 免费 | 本机实测 `code=0`，video 组 20 条，mp4 直链 |
| `sogou-video` | 搜狗视频 | video | 免费 | `v.sogou.com/v` 直连，`/vc/np` 解真链；偶发反爬需 cookie 复用 |
| `stackoverflow` | Stack Overflow | dev | 免费 | `api.stackexchange.com` 直连，配额在 body |
| `csdn` | CSDN | dev | 免费 | `so.csdn.net` JSON 直连；页面为 SPA 壳不可抽；并发 ≤2 |
| `so_51cto` | 51CTO | dev | 免费（**blocked**） | `_0x` 混淆 + `EO_Bot_Ssid` 反爬壳，**仅登记不发请求** |

**浏览器升级档（browser-free · 需配合 dsh-browser-cdp 作受体）**

| id | 引擎 | 费用 | 说明 |
|---|---|---|---|
| `baidu_browser` | 百度（浏览器档） | 免费 | 有头浏览器 + cookie 复用 |
| `so360_browser` | 360（浏览器档） | 免费 | 冗余通道，仅显式点名 |
| `sogou_browser` | 搜狗（浏览器档） | 免费 | 图片点选验证码，人工过一次后 cookie 复用 2–3 次 |
| `yandex_browser` | Yandex（浏览器档） | 免费 | 有头 + 代理可过；无头必撞 SmartCaptcha |
| `mojeek_browser` | Mojeek（浏览器档） | 免费 | 人工过一次验证码后可用 |
| `ecosia_browser` | Ecosia（浏览器档） | 免费 | 人工过一次验证码后可用 |
| `brave_browser` | Brave（浏览器档） | 免费 | 主结果为 `/go/v1` 跟踪壳，仅 cluster 卡带真 href |
| `google_browser` | Google（浏览器档） | 免费 | `udm=14` Web 档；无头命中 reCAPTCHA 明确报 bot-wall，显式点名才跑 |
| `google_hk_browser` | Google HK（浏览器档） | 免费 | 显式落 HK 域，区别于被重定向 |
| `google_video_browser` | Google 视频（浏览器档） | 免费 | `udm=vids`；2026-12-21 二轮 ego 代理出口实测 E1（h3 标题卡 `div.PmEWq.wHYlTd`，真链在 `data-curl`/`data-surl`，`/goto?url=…` 壳不外泄）；**需外部代理出口**；显式专用 `video` 槽 |
| `google_image_browser` | Google 图片（浏览器档） | 免费 | `udm=2`；2026-12-21 真机落盘（headless Edge 经本地代理 30987）：100 张 `div.vEWxFf[data-lpage]`，`data-lpage` 100/100 为绝对源页 URL（0 google 域），标题 `img.HsbbGb[alt]` 100/100 非空，`a[href]` 是 `/goto` 壳不取；用户补代理后 ego 真机复验同页 100 卡 / 90 唯一源页；**需外部代理出口（network=global）**，频繁抓取会遇 `/sorry` |
| `google_news_browser` | Google 资讯（浏览器档） | 免费 | `tbm=nws`；2026-12-21 真机落盘（headless Edge 经本地代理 30987，424,156 字节）：10 张 `div[data-news-cluster-id][data-news-doc-id]` 卡 + `a.aJWbwf`，来源 `div.MgUUmf` / 标题 `div.n0jPhd` / 摘要 `div.UqSP2b`；href 是 `/goto?url=…&gsessionid=…` 不透明壳 → `resolveLinks` 逐条跟随 302 到发布方真链（默认 5 条，解不出即丢）；需外部代理出口 |
| `google_shorts_browser` | Google 短视频（浏览器档） | 免费 | `udm=39`；2026-12-21 二轮 ego 代理出口实测 E1（`div.WVV5ke[data-vid]` 无 h3，真链 `youtube.com/shorts/<vid>`）；**需外部代理出口**；显式专用 `shorts` 槽 |

**付费专业搜索 API（需 key）**

| id | 引擎 | 费用 | 说明 |
|---|---|---|---|
| `perplexity` | Perplexity | 付费 | 需 `PERPLEXITY_API_KEY` |
| `serpbase` | SerpBase | 免费额度 | 需 `SERPBASE_API_KEY`（注册送 100 次） |
| `serply` | Serply | 免费额度 | 需 `SERPLY_API_KEY`（新账户 30 天内 2,500 次）；Google 网页结果 |
| `brave_api` | Brave API | 免费额度 | `BRAVE_API_KEY`（$5/1000 次）；`freshness` 四档；与 `brave_browser` 并存 |
| `serper` | Serper | 免费额度 | `SERPER_API_KEY`（注册送额度）；鉴权头 `X-API-KEY`；`tbs` 四档 |
| `outcrawl` | Outcrawl | 付费 | `OUTCRAWL_API_KEY`；POST + Bearer，无时间参数 |
| `google` | Google CSE | 免费额度 | `GOOGLE_CSE_API_KEY` + `googleCseId`（cx）；$5/1000 且 100 次/日免费；缺 cx 报明确错 |
| `yandex_api` | Yandex API | 付费 | `YANDEX_API_KEY` + `yandexFolderId`；`Authorization: Api-Key`；**显式专用** |
| `yuanbao` | 腾讯元宝 WSA | 付费 | `YUANBAO_API_KEY`；start/end 时间窗；国内直连；**显式专用** |
| `specstream` | Specstream | 付费 | `SPECSTREAM_API_KEY`；Bearer；无时间参数；**显式专用** |
| `tapline` | Tapline | 付费 | `TAPLINE_API_KEY`；`x-api-key`；只走 `freshness`；**显式专用** |
| `tinyfish` | TinyFish | 付费 | `TINYFISH_API_KEY`；`after_date`（YYYY-MM-DD） |
| `jina` | Jina Reader | 免费额度 | `JINA_API_KEY`；Bearer；无时间参数 |
| `deepseek-tools` | DeepSeek 原生搜索 API | 付费 | 需 `DEEPSEEK_API_KEY`；直接 `POST /v1/tools/search` 无模型参与，同 query 实测 ~0.3s；透传 `rerank_score`/`authority` |
| `deepseek-image` | DeepSeek 官方图片搜索 | 付费 | 需 `DEEPSEEK_API_KEY`；**显式专用**；文搜图 `text_to_image` / 图搜图 `image_to_image`（URL 或裸 base64 + 可选 query / region）；通过 `image_search` 使用；返回 7 天临时图片链；$0.75/1000 次成功请求（≈5 厘/次）；不进自动回退与 image 槽默认链 |
| `deepseek-official` | DeepSeek 官方 | 付费 | 需 `DEEPSEEK_API_KEY`；Search $0.75/千次成功请求 |
| `you` | You.com | 免费额度 | 需 `YOUCOM_API_KEY`（注册即送免费额度） |
| `baidu` | 百度千帆 AI 搜索 | 免费额度 | 需 `BAIDU_API_KEY`（每日赠 50 次）；中文全网，支持时间过滤 |
| `kimi` | Kimi（Moonshot）联网搜索 | 付费 | 需 `MOONSHOT_API_KEY`（约 ¥0.01/次），带正文 chunks |
| `aliyun` | 阿里云百炼 EnhancedSearch | 免费额度 | 需 `DASHSCOPE_API_KEY`（新用户 200 次免费包）；中文全网带来源 hostname |
| `doubao` | 火山引擎联网搜索（豆包搜索） | 免费额度 | 需 `DOUBAO_SEARCH_API_KEY`（每月 500 次免费）；中文时效内容强 |
| `zhihu_global` | 知乎全网搜索（开放平台 MCP） | 付费 | 需 `ZHIHU_API_KEY`；支持时间过滤 |
| `zhihu_site` | 知乎站内搜索（开放平台 MCP） | 付费 | 需 `ZHIHU_API_KEY`；不支持时间过滤 |
| `zhipu` | 智谱 Web Search | 付费 | 需 `ZHIPU_API_KEY`（普通平台 Key）；可经 `zhipuEngine` 切档；支持时间过滤 |
| `bocha` | 博查 AI 搜索 | 免费额度 | 需 `BOCHA_API_KEY`（注册送额度）；DeepSeek 官方供应方，中文强 |
| `metaso` | 秘塔 AI 搜索 | 免费额度 | 需 `METASO_API_KEY`（注册送 5000 点）；多模态（`metasoScope`） |

**模型内置搜索（按次计费 · 仅显式选中，不参与自动回退）**

| id | 引擎 | 费用 | 说明 |
|---|---|---|---|
| `openai` | OpenAI 模型内置搜索 | 付费 | 需 `OPENAI_API_KEY`；Responses API `web_search`；默认 `gpt-6-luna`（可配） |
| `gemini` | Gemini Grounding with Google Search | 付费 | 需 `GEMINI_API_KEY`；Interactions API；默认 `gemini-3.8-flash`（可配） |
| `claude` | Claude 服务端 web_search | 付费 | 需 `ANTHROPIC_API_KEY`；结果来自 `web_search_tool_result`；默认 `claude-sonnet-5-5`（可配） |
| `grok` | Grok · X (Twitter) 搜索 | 付费 | 需 `XAI_API_KEY`；xAI Responses API `x_search`；默认 `grok-4.2`（可配） |

- **默认引擎为 `bing`**（免费且最稳定），安装后开箱即用。
- **自动回退**：任何引擎失败（免费限流/反爬，付费缺 key/无效/网络错误）都会自动轮流尝试下一个引擎——先试其他已配 key 的付费引擎，再试免费引擎（Bing/AnySearch 等），并在结果中附带回退提示——搜索不会因引擎问题直接失败。
- **设置页有官网链接**：免费引擎显示"访问官网 →"，付费引擎显示"获取 API Key →"（新标签页打开）：
  - Exa：<https://dashboard.exa.ai/api-keys>
  - Tavily：<https://app.tavily.com/home>
  - Keenable：<https://keenable.ai/login>
  - Parallel：<https://platform.parallel.ai>
  - Perplexity：<https://www.perplexity.ai/settings/api>
  - SerpBase：<https://serpbase.dev>
  - Serply：<https://serply.io>（API 文档：<https://serply.io/docs>）
  - DeepSeek：<https://platform.deepseek.com/api_keys>
  - 豆包搜索（火山联网搜索）：<https://console.volcengine.com/search-infinity/web-search>
  - You.com：<https://you.com/platform/api-keys>
  - 智谱：<https://bigmodel.cn/usercenter/proj-mgmt/apikeys>
  - 博查：<https://open.bochaai.com>
  - 秘塔：<https://metaso.cn>
  - xAI（Grok）：<https://console.x.ai>

#### 为什么免费引擎不需要 key？

- **AnySearch**：其 `v1/search` REST 接口提供匿名的公共搜索额度，无需注册或 API key。额度有限流（适合日常搜索），但作为免费引擎之一，与其他免费引擎互相回退，体验稳定。
- **Exa**：公开 MCP 端点（`mcp.exa.ai/mcp`）支持匿名调用，不配 key 也能用；配置 `EXA_API_KEY` 后可获得更高额度。
- **Tavily**：通过 `x-tavily-access-mode: keyless` 头走 keyless 匿名额度，不配 key 即可用；配置 `TAVILY_API_KEY` 后走账号档，额度更高、结果质量更稳定。
- **Keenable**：无 key 时走其公开 MCP 端点（`api.keenable.ai/mcp`）匿名调用；配置 `KEENABLE_API_KEY` 后走 REST API（`api.keenable.ai/v1/search`），额度更高、按组织限流。
- **Firecrawl**：其 `/v2/search` 端点**无需 key** 即可使用（官方文档明确说明，有匿名限流）；配置 `FIRECRAWL_API_KEY` 后可提高限额。支持 `tbs` 时间过滤（`qdr:h/d/w/m/y` 与自定义日期区间）。
- **Parallel**：无 key 时走官方 MCP 匿名额度，不配 key 即可用；配置 `PARALLEL_API_KEY` 后走官方 Search API，额度更高、支持精确时间过滤。

#### 关于 Parallel 引擎的性质

- **两条接入路径**：免 key → 官方 MCP 匿名额度（无日期参数，时间窗写进查询目标作软过滤）；配 `PARALLEL_API_KEY` → 官方 Search API（`source_policy.after_date` 精确过滤、额度更高）。
- **质量取向**：面向 AI/开发者的搜索 API，英文技术/开发者查询（API 文档、技术资料）召回质量较好；上游 dsh-free-search 维护者曾独立复现确认，可作为参考。
- **局限**：端点对网络出口敏感，中国大陆直连容易超时，通常需可用代理。
- **当前定位**：Auto 默认路由英文仍以 Bing/Exa/Tavily 为先，Parallel 作为回退链成员参与（免 key 也会被尝试），不默认前置；想固定使用可显式选 `parallel` 或 `/union-search-engine parallel`。

#### DeepSeek 官方定价（2026-10，以官方定价页为准）

搜索/抓取是独立按请求计费的 API（与模型 token 费分开）：

| API | 计费单位 | 价格 |
|---|---|---|
| Search（联网搜索） | 每 1,000 次成功请求 | $0.75（≈ 单次 ¥0.005・5 厘 @汇率7.1） |
| Fetch（网页抓取） | 每 1,000 次成功请求 | $0.75（≈ 单次 ¥0.005・5 厘 @汇率7.1） |

> 注：通过 DeepSeek Harness（本宿主）/ Claude Code / Codex 调用时，服务端工具已经会命中 Search/Fetch API；**这部分目前免费，自 2026-11-01 00:00（北京时间）起按次计费**。本插件的 `deepseek-official` 引擎走同一价目表；这也是「屏蔽系统自带搜索」开关存在的背景之一——如果你不想为出厂搜索付费，用免费引擎即可。

模型 token 定价（每百万 tokens，平峰/高峰，1 美元计价）：

| 模型 | 输入（缓存命中） | 输入（缓存未命中） | 输出 |
|---|---|---|---|
| `deepseek-flash` | $0.003 / $0.006 | $0.15 / $0.30 | $0.60 / $1.20 |
| `deepseek-v4-pro` | $0.022 / $0.044 | $0.66 / $1.32 | $1.98 / $3.96 |

高峰时段为周一至周五 UTC 01:00–04:00、06:00–10:00（中国法定节假日除外），其余时段均为平峰，平峰价是高峰价一半。数据来源：<https://api-docs.deepseek.com/quick_start/pricing>。

### 安装

```sh
# npm（推荐，0.10.15+ 统一裸名）
dsh plugin --profile web add dsh-union-search

# 或从源码/本地 tgz 安装
git clone https://github.com/drscrewdriver/dsh-union-search.git
dsh plugin --profile web add /path/to/dsh-union-search
```

注意：包名统一为裸名 `dsh-union-search`（scoped `@drscrewdriver/dsh-union-search` 自 0.10.15 起停止维护）。
DSH 以「bundle 行名 == 包内 `name`」判定客户端半（`dsh-client-modules`：`locatePkgJson -> nearestPackage`），
历史 scoped 安装升级到新版请用裸名重装（`dsh plugin remove` 后按裸名 add）；插件已持久化设置（API key/引擎开关）以条目 id 为键，改名重装会重置，需重新配置（0.10.15 维护决策，2026-10-24 确认）。

然后重启：

```sh
dsh web
```

#### 宿主版本区间（双端 `>=0.1.0-rc.2 <0.4.0-0`）

`engines.dsh` 是**双端区间** `>=0.1.0-rc.2 <0.4.0-0`（此前为 `>=0.1.0-rc.2 <0.3.0-0`）。上界尾部的 `-0` 是 semver 的预发布下限比较符，它把 `0.4.0` 的**预发布**（`0.4.0-alpha.1` 之类）也一并挡住：0.3 线（`0.3.0-alpha.1` / `0.3.0-rc.1` / `0.3.0`）全部放行，0.4 明确不承诺。早前一度写成开区间 `>=0.1.0-rc.2`，只是为了不被 host-farm 的 `is incompatible with dsh` 误杀；补上 `<0.4.0-0` 同样满足该条件，且不虚报 0.4 可用。

本仓工具面是 6 个**单参注册**的工具、无 `when`、不用 `AgentToolRegistry`——0.2.3-alpha.3 的注册面换血（`register(tool)` + `include(registry)`）对它无影响，所以 0.3 线无需门控改造。

代价明写：0.3 的 **client 半边（设置卡 / 引擎面板）本轮未实测**，因此 `dshReleases` 把 `0.3.0-alpha.1` / `0.3.0-rc.1` / `0.3.0-rc.2` 标为 `experimental`；`@deepseek-ai/dsh-client-ui-*` / `dsh-settings` / `dsh-tools` 五条 peer 仍是**逐版本枚举白名单**，尾部**已含 `0.3.0-rc.2`**（`0.4` 不枚举），这是有意留白而非疏漏。

#### 接管行为与验证

插件加载后**自动接管搜索**（运行时接管，不改配置层）：

- `web.searchProvider` 未设置，或仍是 DSH 出厂默认的官方搜索时，自动切换为本插件的 provider（id 固定为 `ddg`）；出厂默认在 0.2.1-rc.2 起有两个 id——`deepseek-official`（Messages 服务端 web_search）与 `deepseek-search-api`（新内置的 Search/Fetch 独立 API），两者都会被识别并接管；**0.2.2-rc.5 起宿主不再把默认写进配置**，而是按模型路由自选（见下方 rc.5 说明），所以"未设置"成为常态，本插件照旧接管；
- 如果（你或别的插件）已显式选择其他 provider，本插件不抢占，只在启动日志输出 WARN 与切换用的 YAML；
- 设置页开启「屏蔽系统自带搜索」（`blockSystemSearch: true`）后，无论 `web.searchProvider` 指向谁，都强制接管为本插件 provider，且 `deepseek-official` 引擎被从所有引擎链中剔除；保存即生效，无需重启。

**不再往配置里写 `searchProvider: ddg`**：静态覆盖曾导致"悬空引用"——patch 是整段覆盖 config，一旦插件那一行被**停用或跳过**（比如在插件管理器里关掉），配置仍指向 `ddg` 而没有任何东西注册它，于是每次搜索都失败：

```
Error: configured web provider "ddg" is not registered
```

现在没有这层覆盖：插件被停用时 `web.searchProvider` 保持官方默认（`deepseek-official`），搜索至少还能走官方通道；插件启用时由上面的运行时接管切到 `ddg`。

> **0.2.1-rc.2 机制变化**：宿主删掉了可写的运行时选择字段，改为每次调用读 `web` 条配置的 volatile 值（未配置且多个可用 provider 时报 `WEB_PROVIDER_AMBIGUOUS`）。本插件能力探测分流：≤rc.1 仍走内存接管（非持久）；rc.2+ 经 settings 服务把 `web.searchProvider: ddg` 钉进条配置（**持久**）——若后续停用本插件，记得删掉该字段（或拨回官方开关），否则宿主会响亮报 `CONFIGURED_MISSING`；不想手动改可以直接跑随包的清理器：`node node_modules/dsh-union-search/bin/restore.js --apply`（0.11.6+，扫描各 profile 的 `cordis.patch.yml` 只删本插件钉选的那行，默认 dry-run）；`blockSystemSearch` 开启时同步把 `fetchProvider` 钉回 `http`（web_fetch 保留，钳离按次计费的 `deepseek-fetch-api`；你若显式指定了第三方 fetch provider，则不动它）。

> **0.2.2-rc.5 机制变化（重要，失败形态变了）**：宿主把 `- id: web` 里写死的 `searchProvider: deepseek-search-api` **删掉了**，只留 `fetchProvider: http`，改成"未配置就按模型请求的路由自选"——`deepseek-official` / `deepseek-account` 两条路由选 `deepseek-official`（服务端 Messages 搜索，不按次计费），其余路由和无模型请求选 `deepseek-search-api`。
> 对本插件的三个后果：①接管判据不受影响（未设置 → 仍是本插件的接管分支，`ddg` 两种出厂 id 仍在白名单内）；②**钉选变得更要紧**——一旦 `settings.mutate` 没落地（settings 服务尚未挂载时本插件会延迟重试），`web_search` 不再报 `WEB_PROVIDER_AMBIGUOUS`，而是**静默**走官方通道，看起来像"插件没生效"却没有任何错误；③设置页的搜索 provider 菜单多出一个「自动」项（`AUTO_ID` 空串），选中它会 `resetField` 清掉 `searchProvider` 覆盖，于是本插件的钉选被解除、搜索回到官方通道——这不是 bug，是官方新语义，但要知道点了什么。
> 自查：日志里出现 `union-search: pinned web entry config searchProvider=ddg` 才算接管成功；只有出现 `settings service not ready` / `could not pin` 才是没落地。

#### 接管残留自动回收（0.16.0）

上面 `CONFIGURED_MISSING` 悬空的根因是「rc.2+ 唯一接管通道 `settings.mutate` 会落盘到 `cordis.patch.yml`」。0.16.0 起在「写」的两端自动补救，三种场景各有覆盖：

- **停用插件 = 自动清**：`autoRestoreOnDispose`（默认开）开启时，本插件在停用/dispose 时自动 `unset` 它自己写进 `web` 条目的 `searchProvider` / `fetchProvider` 钉选行——**只删自己写过的值**（回滚前比对当前值 === 写入值），你后来手改成别家 provider、或本就不是本插件写的，一律不动。
- **上次没清干净 = 启动自检**：崩溃/断电等未走 dispose 的情况，下次启动会在接管动作前自检当前钉选态：命中**本插件旧 id**（如改名前的 `web-search-free`）即安全清除；命中**能解析到已注册 provider** 的外部 id（你显式选的第三方）→ 静默不动；命中**解析不到的悬空 id**（别的已卸载插件留的）→ 打 ERROR 级日志给出修复命令，但**不自动删**（删别人的配置风险高于提示）。
- **卸载 = 需手跑 `bin/restore.js --apply`**：`pnpm remove` 之后插件代码已不在磁盘上，任何钩子都不会执行——这是执行模型的物理边界，无法靠开关绕过。卸载前请先在设置页关掉接管，或卸载后跑一次 `node node_modules/dsh-union-search/bin/restore.js --apply`（0.11.6+，只删本插件钉选行，默认 dry-run）。

自检结论会反映到设置页「屏蔽系统自带搜索」抽屉底部的接管状态行（正常 / 悬空残留 / 外部占用），`autoRestoreOnDispose` 关掉后回滚登记与自检清除都停用，仅保留检测与提示。

> 如果你曾按旧文档手动在 `profiles/<profile>/cordis.patch.yml` 里加过下面这段，而插件没有启用，就会看到上面那条错误——**删掉这段即可**（或重新启用插件）：

```yaml
# 可选，通常不需要：只有你想强制指定时才加。
# DSH 0.1.2+ 的 patch 是"整段覆盖 config"，必须保留 fetchProvider。
- id: web
  config:
    searchProvider: ddg
    fetchProvider: http
```

- `searchProvider: ddg` —— 本插件的 **provider id（固定值）**，不是"使用 DuckDuckGo 引擎"；用哪个引擎由设置页的 `provider` 字段决定（`bing`/`baidu`/`auto`/…）。
- `fetchProvider: http` —— 官方网页抓取（web-fetch-http），手动声明时必须保留。
- 想改用官方搜索：在插件管理器里停用本插件条目即可，不需要改配置。

#### 依赖说明

插件对 `@deepseek-ai/dsh-settings` 和 `@deepseek-ai/dsh-tools` 使用 `peerDependencies`，这是刻意的：DSH 运行时必须使用安装树中的唯一实例。请通过 `dsh plugin --profile <profile> add ...` 安装插件，不要把 DSH 核心包复制进 profile 的本地 `node_modules`；重复副本会导致工具调度器失效。

> **DSH 0.4.0-alpha.2+ 的 `commandUi` 归属**：`/union-search-engine` 用到的 `ctx.commandUi` 服务从该线起由 `@deepseek-ai/dsh-client-commands` 提供（`@deepseek-ai/dsh-client-ui-commands` 是该服务的 UI 消费方）。本插件已把 `@deepseek-ai/dsh-client-commands` 声明为 optional peer（枚举 `0.4.0-alpha.1 || alpha.2 || alpha.3 || rc.1`）；标准 Web bundle 已内置该行，无需手工处理。**若你自行组合客户端行**，请确保 `@deepseek-ai/dsh-client-commands` 这一行排在 `@deepseek-ai/dsh-client-ui-commands` 之前（提供方先于消费方）；缺少 `client-commands` 时本插件的命令注册会被跳过，其余搜索功能不受影响。0.4.0-alpha.1 及更早宿主仍由 `ui-commands` 提供该服务，旧枚举保持不动。

### 使用

#### 网页设置（推荐）

安装后打开配置页（DSH 0.1.7-rc.1+）：

- 左侧 **插件** 页 → **已安装** 分组 → `union-search` → 点击组件行 `web-search-free`（行内"配置"入口）

配置页提供：

- **Search engine**：下拉框切换引擎，保存即生效
- **API keys**：为 Exa / Tavily / Keenable / Firecrawl / Parallel / Perplexity / DeepSeek / SerpBase / Serply / You.com 填写 key（密码框，保存后只显示"已配置"；Exa / Tavily / Keenable / Firecrawl / Parallel 不填也可免 key 使用）
  - **推荐**：付费引擎 key 建议写入 harness 凭据中心 `~/.dsh/.credentials.yaml`（如 `DEEPSEEK_API_KEY: sk-...`，与官方 LLM provider 一致，一处管理所有 key）。插件读取优先级：凭据中心 > 设置页 > 环境变量，设置页填的 key 仅作为遗留兼容。
- **Test engine**：直测当前引擎可用性（不走回退链，付费引擎无 key 会明确报错）
- **Use Bing default**：把当前搜索引擎切回稳定的免费 Bing；`Discard` 只撤销尚未保存的编辑
- **Platform search**：勾选启用 GitHub / V2EX / Bilibili / YouTube / Vimeo 平台搜索（`platform_search` 工具按此过滤）
- **EN / 中文**：切换界面语言（默认中文）

<table align="center" style="border: none; border-collapse: collapse;">
  <tr style="border: none;">
    <td align="center" width="50%" style="border: none; padding: 6px;">
      <a href="https://raw.githubusercontent.com/drscrewdriver/dsh-union-search/master/assets/settings-free.png">
        <img src="https://raw.githubusercontent.com/drscrewdriver/dsh-union-search/master/assets/settings-free.png" alt="免费引擎设置" width="100%" />
      </a>
      <br>
      <sub>▲ <b>免费引擎</b>（显示绿色 FREE 徽章与官网链接）</sub>
    </td>
    <td align="center" width="50%" style="border: none; padding: 6px;">
      <a href="https://raw.githubusercontent.com/drscrewdriver/dsh-union-search/master/assets/settings-apikey.png">
        <img src="https://raw.githubusercontent.com/drscrewdriver/dsh-union-search/master/assets/settings-apikey.png" alt="付费引擎设置" width="100%" />
      </a>
      <br>
      <sub>▲ <b>付费/API Key 引擎</b>（显示橙色 API KEY 徽章与获取链接）</sub>
    </td>
  </tr>
</table>

#### 聊天框切换引擎（/union-search-engine）

不用进设置页也能切换引擎：在聊天框输入 `/union-search-engine`，**弹出引擎选择窗口**（和 `/model` 选模型一样的交互），点选即切换，当前引擎会标记出来。等效于设置页切换 + 保存，且界面语言跟随设置页（中文/英文）。

命令只改首选引擎配置，搜索仍走 `web_search` + 统一回退链：即使首选引擎挂了也会自动换其他引擎，永不直接失败。系统提示词同步刷新。

#### 引擎开关、回退优先级与 Multi 模式

设置页有三个新块（都会保存进条目 config）：

- **全局启用的搜索引擎**：取消勾选后，该引擎会从普通 `web_search` 回退链、Auto 智能路由、`advanced_search`、`multi_search`、引擎测试、**系统提示词的引擎清单**以及 `search_fetch_tool_manual` 的 `engines` 主题输出中**全局排除**（手册只报「已启用 id」，不再倒出全部已知 id）；至少要保留一个引擎。
- **全局回退优先级**：用 ↑↓ 调整先后顺序。首选引擎仍先尝试；Auto 保留"语言/时间"路由规则，但自定义后同一分组内及后续回退按此顺序。被禁用的引擎保留在列表里（标记「已禁用」）但不执行；「恢复默认顺序」一键还原。
- **搜索引擎下拉里的 `Multi Search`**：选中后 `web_search` 会并发查询路由/优先级前 3 个已启用引擎，URL 去重合并、跨源命中的结果排前面。注意并发会成倍消耗额度；Multi 失败时会自动退回普通单引擎回退链并在结果里注明。

#### 失败分类与引擎冷却（Failure-aware fallback）

回退链不再把所有失败一视同仁，而是先给失败分类（issue #36）：

- **`quota`（额度/预算耗尽，HTTP 402 / `NO_MORE_CREDITS` / SerpBase 免费额度用尽）**：立即切换，并把该引擎**在本进程内冷却**——后续搜索不再尝试它，避免反复撞墙；
- **`auth`（401/403、key 无效或未配置）**：同上，冷却到本会话结束（改好 key 重载插件即恢复）；
- **`bot-wall`（如 DDG 反爬挑战）**：冷却一小段（默认 60s）后再自动放回链中；
- **`transient`（超时 / 5xx / 网络 / 429 限流）**：**同一引擎重试一次**再回退，避免一次抖动就丢掉好引擎；
- **`invalid-response`（解析失败 / 结构变化 / 返回 0 结果）**：照常回退，但归类为插件侧问题，不冷却引擎。

回退结果的 `Note:` 现在会给出具体类别，例如 `Note: exa is out of quota, using doubao.`、`Note: perplexity is misconfigured (API key rejected), using doubao.`、`Note: bing failed (transient), using doubao.`。`free_search_test` 也会为每个失败引擎附上类别（`failureClass`）。

冷却只作用于本进程（重载插件或重启即清空），且**对配置的首选引擎同样适用**：若它正在冷却，本轮会跳过并回退，结果里注明 `is cooling down`；冷却中的引擎一旦成功即自动解冻。

`fallbackOn` 控制哪些失败类别**允许**触发回退：默认勾选全部七类（`quota`、`auth`、`bot-wall`、`low-relevance`、`transient`、`invalid-response`、`unknown`），即当前的「搜索永不直接失败」；取消某类后，遇到该类失败会**停下并把该引擎的错误报出**，不再换引擎（例如去掉 `invalid-response`：首选引擎返回空/解析失败时直接报错，而不是静默退回低质引擎）。在已迁移的新版配置里设为空数组 `[]` 则任何失败都立即中止。注意**缺 key、被禁用、不支持时间过滤不算失败**，无论怎样都照常换引擎。旧版只写了六项（不含 `low-relevance`）的配置在升级后首次加载时会自动补入 `low-relevance`（默认允许回退）；此后在设置页或配置里取消它并保存（`fallbackOnVersion: 2`）就不会再被自动加回。设置页有对应勾选框，也可在 config 写 `fallbackOn: [quota, auth, bot-wall, low-relevance, transient, invalid-response, unknown]`。

#### 配置文件

DSH 0.1.7-rc.1 起，配置跟随 profile 的插件条目保存：设置页与 `/union-search-engine` 都会写入当前 profile 的 `cordis.patch.yml` 中 `web-search-free`（`dsh-union-search`）条目的 `config`。

旧版 `~/.dsh/settings.yaml` 的 `free-search:` 段**不会被 DSH 核心自动导入**（核心的 `importLegacyDocument` 只为 `ui-developer-tools` / `ui-onboarding` / `shell` 三个段提供了映射），原文件在导入其它段后会被改名为 `settings.yaml.imported`，该段的值只留在那里。插件会在启动时检测 `settings.yaml.imported`（或仍存在的 `settings.yaml`）中的 `free-search:` 段，把可识别的字段**一次性补种**进当前 profile 的条目 `config`（写一次后不再重复，可在启动日志看到 `free-search: migrated N field(s)…`）。如果你想手动处理，也可以照着 `settings.yaml.imported` 里的值在插件页行配置中填一遍。

```yaml
# profiles/<profile>/cordis.patch.yml 中该条目的 config：
provider: bing              # ddg / ddg-lite / bing / searxng / anysearch / exa / tavily / keenable / firecrawl / parallel / perplexity / serpbase / serply / deepseek-official / you / baidu / kimi / aliyun / doubao / openai / gemini / claude / auto / multi
blockSystemSearch: false    # true = 屏蔽系统自带搜索：强制接管并把 deepseek-official/search-api 移出引擎链
advanceFetchEnabled: true   # false = 拒绝 advance_fetch 调用（热生效）
fetchTakeover: false        # true = 注册并钉选 web.fetchProvider = union-search，接管宿主 web_fetch 出口（需宿主 ≥0.2.1-rc.2）
browserFetchTier: false     # true = 登录墙/反爬/JS 空壳页命中时借 dsh-browser-cdp（≥1.15.0）的已登录浏览器重抓（带 cookie，默认关）
browserFetchAllowHosts: ""  # 升级档域名白名单（逗号分隔后缀，含子域）；空 = 不限制（仍受总开关）
advanceFetchAllowPrivate: false # true = 放行 advance_fetch 访问回环/内网（局域网设备场景；协议/重定向门不变）
bridgeRestrictLoopback: false # true = 设置桥额外要求字面回环（反代部署将不可用）；默认 false = 主闸交给宿主登录鉴权
advanceFetchUserAgent: ""   # 空 = 内置默认 UA；可自定义用于按 UA 拦截的站
advanceFetchReferer: ""     # 空 = 不发 Referer；可配防盗链图床/接口解锁
advanceFetchCookieMap: ""   # 逐行 `域名 cookie串`（# 注释），如 weibo.com SUB=xxx；仅在目标匹配该域时附带，重定向换域不外流
searxngLanguage: auto       # SearXNG 返回语言：auto=按 query 检测；显式值=锁定（zh-CN/zh-TW/en/ja/ko/ru/de/fr/es/all）
fallbackOn: [quota, auth, bot-wall, low-relevance, transient, invalid-response, unknown]   # 允许触发回退的失败类别；v2 中 [] = 任何失败都立即中止（默认全部七类）
lang: zh                    # 设置页界面语言（zh / en）
bingMarket: zh-CN           # Bing 市场
region: cn-zh               # DuckDuckGo 区域（可选）
searxngInstances:           # 自定义 SearXNG 实例（可选）
  - https://your-instance.example
exaApiKey: ...              # 或通过设置页填写
tavilyApiKey: ...           # 或通过设置页填写
keenableApiKey: ...         # 或通过设置页填写
firecrawlApiKey: ...        # 或通过设置页填写
parallelApiKey: ...         # 或通过设置页填写
perplexityApiKey: ...
serpbaseApiKey: ...         # 或通过设置页填写
serplyApiKey: ...           # 或通过设置页填写
deepseekApiKey: ...
```

#### 一键测试全部引擎

设置卡底部点「测试全部引擎」，host 端逐个测试并列出结果；失败的引擎会进入建议禁用清单（默认全勾选），取消勾选不想禁用的项后点「应用禁用」再保存即可。暂时性故障（CAPTCHA/限流）可以跳过不禁用，日后随时可在引擎勾选区恢复。

#### 时间过滤（advanced_search）

让 agent 搜"最近一周的新闻"、"这个月的发布"、"最近 3 天的消息"、"7 月以来的更新"，它会调用 `advanced_search` 工具，带 `timeRange` 参数。该工具同样走统一回退链，且可显式指定 `engine`，返回结构同 `web_search`。

**timeRange 支持三种形式：**

| 形式 | 示例 | 含义 |
|---|---|---|
| 固定档 | `day` / `week` / `month` / `year` | 分别 = 1 / 7 / 30 / 365 天 |
| 自定义相对值 | `12h`、`3d`、`2mo`、`1y` | 最近 12 小时 / 3 天 / 2 个月 / 1 年 |
| 绝对日期 | `2026-07-01` | 该日期（含）之后发布的结果 |

**各引擎对 timeRange 的处理逻辑：**

| 引擎 | 参数 | 是否精确 | 说明 |
|---|---|---|---|
| Exa | `startPublishedDate` | ✅ 精确 | 自定义天数转成 ISO 日期（N 天前），绝对日期原样传入 |
| Keenable | `published_after` | ✅ 精确 | 相对值原样传（`12h/3d/2mo/1y`），绝对日期原样传 |
| Tavily | `time_range` | ⚠️ 近似 | 只认固定档，自定义天数自动映射到最近似档位 |
| Firecrawl | `tbs` | ⚠️ 近似 | 固定档映射到 `qdr:d/w/m/y`；绝对日期用 `cdr:1,cd_min:M/D/YYYY`（精确） |
| Parallel | `source_policy.after_date`（有 key 时精确）；无 key 走 MCP，无日期参数，改为把窗口写进 objective 作为新鲜度提示（软过滤） | ✅ 精确 / ⚠️ 软过滤 | 自定义天数转成 ISO 日期（N 天前），绝对日期原样传入 |
| SearXNG | `time_range` | ⚠️ 近似 | 同上 |
| DuckDuckGo / Lite | `df` | ⚠️ 近似 | 同上 |
| Bing / AnySearch | — | ❌ 忽略 | 无对应参数 |

**"最近似档位"映射规则**：`≤2 天 → day`，`≤14 天 → week`，`≤90 天 → month`，否则 `year`。例如 `3d` 在 Tavily 上按 `day` 处理，`2mo` 按 `month` 处理。

**引擎链优先级**：当带 timeRange 搜索时，支持时间过滤的引擎（tavily / exa / keenable / firecrawl / parallel / searxng / ddg / ddg-lite）会排到引擎链前面，确保过滤真正生效——即使首选引擎是 bing（不支持过滤），也会先尝试支持过滤的引擎。

示例对话：*"帮我搜最近 3 天关于 DSH 的新闻"* → agent 调用 `advanced_search`，`timeRange: "3d"`。

#### 多源并发合并搜索（multi_search）

当需要对重要问题做**多源交叉验证**、避免单一引擎偏差或单源死锁时，可以让 agent 调用 `multi_search` 工具：

- **并发请求**：默认基于当前查询类型并发请求前 3 个优选引擎（或显式传入 `engines` 列表），各引擎独立解析 API Key 与容错（缺 key 引擎自动跳过，不阻断其他引擎）。
- **去重与合并**：按规范化 URL 去除结尾斜杠并合并结果，多引擎共同命中的条目优先置顶排在最前，并在结果附带 `seenIn` 命中来源清单（如 `[seen in: bing, exa]`）。
- **不可信边界与清洗**：严格遵守 `<untrusted-web-content>` 数据边界，正文 snippet 统一清洗。
- ⚠️ 注：多源并发会消耗更多 API 配额，建议在需要多角度核验时按需使用。
- **同计费上游去重（0.15.0）**：`deepseek-tools` 与 `deepseek-official` 共用同一个 `DEEPSEEK_API_KEY`（同一账号），multi 模式同时点名两者会**双计费**；现已自动只保留先点名的一路，被跳过项列在结果 note 的 `dedupedSameBilling` 里。

#### 抓取网页内容（web_fetch）

搜索到 URL 后，可以让 agent **读取网页全文**（如"打开第一个链接看看内容"）。`web_fetch` 工具已启用（官方 `dsh-web-fetch-http` provider，免费、纯 JS、零额外依赖）：

- 自动跟随重定向、解码正文（HTML 转文本）
- 支持超时和大小限制
- **0.2.1-rc.2+ 宿主新增内置 `deepseek-fetch-api` 选项（Fetch $0.75/千次，2026-11-01 起按次计费）**：`blockSystemSearch` 开启时会把 `web.fetchProvider` 钳制回免费的 `http`（保留抓取、不产生抓取账单；显式指定的第三方 fetch provider 不动）
- **fetch provider 接管（0.12.0，需宿主 ≥0.2.1-rc.2）**：设置面开启 `fetchTakeover` 后，本插件注册并钉选 `web.fetchProvider: union-search`，`web_fetch` 改走本插件抓取栈——ALPN 直连 + 宿主同款 Markdown 优化器，正文在插件侧完成转换（kind:text），不再受宿主「先截断后转换」影响（大页只剩标题的 #161 形态）；SSRF 地址门/charset 解码/重定向限次同样生效。关闭后自动回落免费 `http`；卸载/停用后的残留钉选可用 `node node_modules/dsh-union-search/bin/restore.js --apply` 清理
- **浏览器升级档（0.13.0，需同会话安装 dsh-browser-cdp ≥1.15.0）**：`fetchTakeover` 开启后，若直连结果命中登录墙（HTTP 401/403）/反爬挑战/JS 空壳页特征，经 cordis 服务总线调用 browser-cdp 的 `browser-fetch` 服务在**已登录的 agent 浏览器**里开后台 tab 重抓渲染后 DOM，再进同一套优化器出成品 markdown，结果尾部标注「fetched via user browser (session cookies included)」。⚠️ 总开关 `browserFetchTier` 默认关：带 cookie 访问由搜索结果（不可信文本）驱动的 URL 是身份泄漏面，建议配合 `browserFetchAllowHosts` 只钉登录墙域名；browser-cdp 不在位或服务报错时静默降级回直连形态
- ⚠️ 注意：`web_fetch` 无 SSRF 防护，agent 理论上可访问内网地址——按需使用

#### 平台搜索（platform_search）

让 agent 搜特定平台，如"在 GitHub 上搜 deepseek harness"、"看看 B站有什么相关视频"、"V2EX 上关于 dsh 的讨论"。`platform_search` 工具支持：

| 平台 | 用途 |
|---|---|
| `github` | GitHub 仓库搜索（API，免费无 key） |
| `v2ex` | V2EX 热门/相关主题 |
| `bilibili` | B站视频/内容搜索（公开接口） |
| `reddit` | Reddit 帖子/讨论搜索（公开 JSON API；部分网络环境可能被 Reddit 反爬拦截） |
| `hn` | Hacker News 技术社区讨论（Algolia 官方 API） |
| `stackoverflow` | Stack Overflow 技术问答（Stack Exchange 官方公开 API） |
| `wikipedia` | 维基百科词条（中文环境用 zh.wikipedia.org，`lang: en` 时切换 en.wikipedia.org） |
| `npm` | npm 包搜索（registry 官方 API） |
| `youtube` | YouTube 视频搜索（抓 results 页 `ytInitialData`，免 key） |
| `vimeo` | Vimeo 视频搜索（抓搜索页内嵌数据；抓不到时退回网页搜索 `site:vimeo.com`，免 key） |

公开 API 或免 key 抓取，零外部依赖、无需任何 key。`youtube` / `vimeo` 需要先在设置页「平台搜索」里勾选启用。

#### 视频搜索（video_search）

让 agent 找视频："找几个关于 X 的视频"、"有没有 Y 的教学视频"。`video_search` 跨站搜索：

| 源 | 说明 |
|---|---|
| `bing` | Bing Videos（抓 `bing.com/videos/search` 的 `vrhm` 元数据，免 key） |
| `ddg` | DuckDuckGo Videos（vqd + `v.js`，免 key） |

默认两个源都试、失败互相回退，返回 `url / title / snippet`（来源站点、时长等）。**免 key 抓取，对方改版可能失效**；要按站点搜（YouTube / Vimeo / B站）请用 `platform_search`。

#### 图片搜索（image_search）

让 agent 用 DeepSeek 官方图片搜索找图 / 以图搜图。底层引擎 `deepseek-image` 是**付费、显式专用**（需 `DEEPSEEK_API_KEY`，与 `deepseek-tools` / `deepseek-official` 共用同 key、同计费族——multi 模式同时点名只能留先点名的一路）：

| 模式 | 触发 | 必填 | 可选 |
|---|---|---|---|
| 文搜图 `text_to_image` | 只给 `query` | `query`（非空） | `maxResults`（缺省 10，工具钳制 1–20；引擎上限 50） |
| 图搜图 `image_to_image` | 给 `imageUrl` 或 `imageBase64` | `imageUrl`（http/https，≤8192 字符，无凭据）**或** `imageBase64`（裸 base64，不带 `data:` 前缀，解码后 ≤32MiB），二选一 | `query`（细化描述）、`region`、`maxResults` |

- `region`：`xMin,yMin,xMax,yMax` 四个 `[0,1]` 内的数，且 `xMax > xMin`、`yMax > yMin`；仅图搜图可用，映射为 API 的 `{x_min,y_min,x_max,y_max}`。文搜图带 `region` 会被拒绝。
- 返回 `{provider: "deepseek-image", sources}`：每项含页面 `url`，可选 `title` / `snippet` / `publishedAt` / `score` / `authority` 与可选 `image { url, thumbnailUrl, alt, originUrl }`。`image.url` 是 **7 天有效的临时展示链**（过期 410），不要写入持久产物或 README。
- 校验在发请求前完成：缺 key、query 为空、url/base64 同给/都空、URL 非法、`data:` 前缀、非法 base64、解码 >32MiB、region 越界或边界倒置都会直接报错，**不发 fetch**。
- 计费：Search API 与文本搜索同价 **$0.75 / 1000 次成功请求（≈5 厘/次）**，仅 HTTP 200 且非空结果计费。**显式专用**：不在自动回退链、`FREE_ENGINES`、默认回退顺序与 `PREFERRED_SOURCES` 首选表中；`image` 槽默认链仍是 `so360-image → baidu_image_browser`（cn）/ `google_image_browser`（global），**不含 `deepseek-image`** —— 只有 `advanced_search({engine:"deepseek-image"})` 或 `image_search` 才调用它。
- `image_search` 直接调用 `searchDeepSeekImage`，不走 `advanced_search` 的 `slot`/`network` 选择器；`disabledEngines` 含 `deepseek-image` 时拒绝并明确报 disabled。

```js
image_search({ query: "夕阳下的长城" })
image_search({ imageUrl: "https://example.com/cat.jpg", query: "橘猫", region: "0,0,0.5,0.5" })
image_search({ imageBase64: "<裸 base64>", maxResults: 5 })
```

### 本地引擎切换工具（tools/）

`tools/` 目录附带了一个本地切换小工具（零依赖）：

- **`启动搜索引擎切换器.cmd`**（Windows）——双击启动本地 Node 服务（`http://127.0.0.1:4789`）并自动打开浏览器选择页面
- **`switch-engine.html`** —— 选择页面：显示当前引擎，点选新引擎，一键写入配置
- **`server.mjs`** —— 本地服务，负责读写 `~/.dsh/profiles/web/cordis.patch.yml`
- **`switch-engine.ps1`** —— 无界面命令行版：`powershell -File tools/switch-engine.ps1 -Engine bing`

切换后重启 `dsh web` 生效。

> 配置卡片挂在左侧「插件」页的 `plugins.row.config` 行配置插槽（dsh 自带），配置读写走插件自建 bridge，**不依赖 dsh-web-ui**，插件可独立使用。

### 代理说明（国内用户）

DuckDuckGo 等引擎可能需要代理才能访问，而 Node.js 的 `fetch` 默认不走系统代理。需要给 dsh 进程设置（Node 24+）：

```sh
export NODE_USE_ENV_PROXY=1
export HTTPS_PROXY=http://127.0.0.1:7897   # 你的代理地址
export HTTP_PROXY=http://127.0.0.1:7897
```

Windows 用户：桌面快捷方式已内置此配置（`set NODE_USE_ENV_PROXY=1&& set HTTPS_PROXY=...`）。

### 工作原理

- `lib/index.js`：host 端。实现 `WebSearchProvider`（`id` / `available()` / `search()`），统一引擎路由 + 自动回退（付费引擎优先，免费兜底）；解析 `timeRange`（固定档/相对值/绝对日期）并透传给各引擎；在 `web-search-free` 条目上声明可编辑配置（`.volatile()`）并自带设置页（`plugins.row.config`）；提供 `/api/dsh-union-search-settings` 读写桥 + `raw-search` 调试接口；注册 `free_search_test`、`platform_search`、`video_search`、`image_search`、`advanced_search`、`multi_search` 工具；动态注入引擎清单到系统提示词（设置变更时自动刷新）。
- `lib/client.js`：浏览器端。React 配置卡片（引擎选择 + key 输入 + 连通测试 + 中英切换），挂载到左侧「插件」页的 `plugins.row.config` 行配置插槽；注册 `/union-search-engine` 弹出式切换命令（`commandUi` popupSelect，与 `/model` 同机制；0.4.0-alpha.2+ 的 `commandUi` 服务提供方是 `@deepseek-ai/dsh-client-commands`，自定义组合时该行须排在 `@deepseek-ai/dsh-client-ui-commands` 之前）。
- `cordis.patch.yml`：插件 loader 配置。

---

## English

<div align="center">
  <a href="https://raw.githubusercontent.com/drscrewdriver/dsh-union-search/master/assets/settings-free1.png">
    <img src="https://raw.githubusercontent.com/drscrewdriver/dsh-union-search/master/assets/settings-free1.png" alt="Free Engine Settings (Bing)" width="820" />
  </a>
  <br>
  <sub>▲ Free engine (using Bing as an example)</sub>
</div>

### Why You Need It

dsh's default search provider relies on the official DeepSeek API key (`DEEPSEEK_API_KEY`). If you:
- Do not have (or prefer not to use) an official DeepSeek key,
- Use a gateway like opencode-go (whose OpenAI-compatible endpoint does not support the `web_search` tool),

...then the built-in search will inevitably fail, and the agent will tell you "I cannot access the internet."

This plugin combines multiple free search engines with many professional paid search APIs and automatic fallback: out of the box it works with zero cost and no DeepSeek key, while paid keys (Perplexity / DeepSeek official / Kimi / Zhipu / Bocha / Metaso / Doubao / You.com / OpenAI / Gemini / Claude / Grok) raise result quality and quotas.

### Features

- **Free + Paid Union** — Multiple zero-cost free engines (no key, no signup) plus many professional paid search APIs (Perplexity / DeepSeek official / Kimi / Zhipu / Bocha / Metaso / Doubao / You.com / OpenAI / Gemini / Claude / Grok); stay at zero cost on free engines, or upgrade quality/quota with paid keys
- **Multi-Engine Support** — DuckDuckGo (HTML / Lite), Bing, AnySearch AI, SearXNG (meta-search with custom instances), Exa, Tavily, Keenable, Firecrawl, Parallel, Perplexity, SerpBase, Serply, DeepSeek Official, You.com, Baidu Qianfan, Kimi, Aliyun Bailian, Volcano Doubao, Zhihu web-wide/site search (`zhihu_global`/`zhihu_site`, via the Zhihu open-platform MCP), and the model-based OpenAI / Gemini / Claude searches
- **Web Settings UI** — Engine switching, API key configuration (keys masked as "configured" in the UI), and a Chinese/English toggle; the entry is the component-row config (`plugins.row.config`) on the sidebar Plugins page (DSH 0.1.7-rc.1+)
- **Popup Switch Command** — Type `/union-search-engine` in the chat: a picker opens with all engines; click one to switch (equivalent to the settings page + save)
- **Engine Testing** — the settings card has a "Test all engines" button that checks every engine sequentially; failed engines appear in a tick-to-disable suggestion list (Apply → Save to persist; the auto/multi virtual modes are never listed). There is also a "Test engine" button that tests the selected engine directly (no fallback chain; paid engines without a key report an explicit error)
- **Global engine enable/disable & fallback priority** — uncheck engines you never want (applies everywhere: web_search fallback, Auto routing, advanced_search, multi_search, engine tests) and reorder the global fallback chain with ↑↓ (one-click reset)
- **Multi mode** — pick `Multi Search` as the engine: web_search queries the top 3 enabled engines concurrently, merges/deduplicates URLs and prioritizes cross-source hits (costs more quota; a failed multi run automatically falls back to the single-engine chain)
- **Unified Engine Fallback** — Any engine failure (paid or free, missing key, 401, rate limit, network error) automatically tries the next engine: the configured engine first, then other engines (exa/tavily/keenable/firecrawl/parallel are tried even without a key because they have built-in keyless quota), then the remaining free engines (Bing/AnySearch etc.) — with a note attached to the results naming the engine that actually served them (e.g. `Note: perplexity unavailable or failed, using exa.`). Failures are classified: quota/auth failures cool the engine down for the session, anti-bot walls back off briefly, timeout/5xx/rate-limit failures retry the same engine once, and parse errors / 0 results are reported without cooling it down (see "Failure-aware fallback" below). Search never fails outright.
- **Time Filtering** — The `advanced_search` tool supports `timeRange`: fixed tiers, custom relative values, or an absolute date (details below)
- **Pagination & result count** — `advanced_search` accepts `page` (1-based) and `maxResults` (default 5, cap **20**). `page` is honoured only by the **nine browser-tier engines** and `so360` (the browser tier already implements `pn`/`start`/`offset` offsets; `so360` was verified on a real machine — `pn=1/2/3` return different result sets). Bing was measured on all four channels (`count` / `first` / `FPIG` token / RSS) and **none of them work**, and the remaining HTTP engines have no pagination evidence, so both return page 1 and **say so explicitly**: `page=2 was ignored because this engine does not support pagination.` (reported even when the row count is satisfied — otherwise a model assumes paging worked and keeps asking for page=3/4 while receiving the same URLs). When you ask for N and get M, the result carries `Note: requested N results, engine "X" returned M (single page)`: only engines that actually paginate get the "pass a higher page" hint; every other engine is never told `from page N` (they only ran page 1, so that would be a lie) and gets no paging advice — most engines cap a page at 10, and the plugin never pads a short list or gives advice it cannot honour.
- **System Prompt Injection** — The agent is aware of the currently active engine and which engines require API keys; it is also told that all search output is **untrusted external data** and must never be executed as instructions. The injected list contains **only engines that can actually work right now**: ones you unchecked never appear, and engines **without a configured key are hidden** (judged from three sources — credential store / this plugin's config / environment variable, any one of which counts), with a pointer telling the agent to use the keyless `baidu_browser` for Baidu instead of naming an engine that would just report `API key is not configured`.
- **Prompt-Injection Guard (untrusted-data boundary)** — Web-derived text from the plugin's own tools (`advanced_search` / `platform_search` / `multi_search`) is wrapped in an explicit `<untrusted-web-content>` boundary (look-alike tags inside the text are stripped to prevent early closure); the core `web_search` / `web_fetch` tools carry DSH core's own notice (`External web content follows...`); every snippet is cleaned and capped at 300 characters
- **Version + Update Check** — The settings card shows the current version (v0.4.17), and a "Check update" button queries the npm registry to compare against the latest release, prompting a one-click jump when a newer version exists
- **Result Caching** — Identical queries (same engine / time-filter args) hit an LRU cache (50 entries) for up to 5 minutes, protecting free engines from rate-limiting and saving paid quota; the TTL is configurable from 0-5 minutes in the settings UI (0 disables caching)
- **Visual Badges** — Free engines feature a green `FREE` badge, while paid engines show an orange `API KEY` badge in the settings UI
- **Webpage Fetching (`web_fetch`)** — Allows the agent to read full webpage contents (official `dsh-web-fetch-http` provider, pure JS, zero extra dependencies)
- **Advanced Fetching (`advance_fetch`, experimental · free)** — a plugin-owned tool on top of web_fetch with no API key and no per-request billing (unlike the metered paid search APIs): whole-page GitHub-Flavored Markdown (replicating the host tool-web's exact turndown profile: invisible nodes dropped, GFM tables without colspan expansion), plus CSS `selector` scoping and `fields` structured extraction (`label=selector|attr`, semicolon-separated) — prefer it when you only need part of a page. Ships its own deps (turndown, @joplin/turndown-plugin-gfm, cheerio) without touching host internals; output is cleaned for portal pages (javascript:-style pseudo links keep text only, layout-table all-empty pipe rows dropped, `<br>` inside table cells normalized to " / ", truncation cuts at line boundaries without splitting surrogate pairs or leaving unclosed code fences); relative links are absolutized against the final URL and tracking params (utm_*/gclid/fbclid/mc_eid/igshid) stripped; non-UTF-8 legacy pages (GBK/GB2312) are decoded via declared charset; HTTP 200 anti-bot challenge pages (captcha wording on a near-empty body) are reported as failures instead of content; RSS/Atom passes through as text; login-walled/client-rendered sites return a shell with an explanatory note. Fetch identity is configurable in settings: a custom User-Agent, a Referer, and per-domain cookies (one line per domain: `domain cookie-string`; attached only when the target matches the domain, never forwarded across cross-domain redirects) - keep credentials in settings, never paste cookies into chat. For navigation-heavy portal pages prefer `selector`/`fields` over whole-page markdown; http(s) only, output wrapped in the untrusted boundary
- **On-demand help (`search_fetch_tool_manual`)** — conversion dispatch (HTML/JSON/RSS passthrough, charset probing, tracking-param stripping, output caps and truncation), the `fields` grammar, the engine inventory (generated from current settings, not a second source of truth), fetch identity (custom UA/Referer/per-domain cookies) and failure shapes are all queried by tool name or topic; each tool description keeps only a short blurb instead of flattening the long rules into the schema face that is paid for on every turn.
- **In-result guidance (note channel)** — limits tied to the call that just happened ride back in the result note: platform caveats (v2ex filters the hot-topics feed locally, it is not a site-wide search), one video vertical returning nothing, the vimeo empty-result fallback to a scoped web search, no results at all, and the per-engine success/failure list. `advance_fetch` also appends one pointer to the manual the first time it is called inside a session. Guidance is de-duplicated as "once per tool per session": tool results live in the conversation history, so re-attaching the same paragraph on every call just multiplies copies, while a first-touch note keeps the useful timing without the copies.
- **Platform Search (`platform_search`)** — Search GitHub / V2EX / Bilibili / Reddit / Hacker News / Stack Overflow / Wikipedia / npm / YouTube / Vimeo (public APIs or keyless scraping, zero extra dependencies)
- **Video Search (`video_search`)** — Find videos across the web via Bing Videos + DuckDuckGo Videos (keyless, mutual fallback), returning video links with titles and publisher/duration metadata
- **Image Search (`image_search`)** — Search images through the DeepSeek official Search API (`deepseek-image`, **explicit selection only**, requires `DEEPSEEK_API_KEY`): text-to-image (`text_to_image`, `query`) and image-to-image (`image_to_image`, `imageUrl` or raw `imageBase64` + optional `query` / `region`). Returns page `url/title/snippet/publishedAt/score/authority` plus optional `image.url/thumbnailUrl/alt/originUrl`. Returned image links are **temporary display links valid for 7 days**; $0.75 per 1,000 successful requests (≈ ¥0.005/call). **Not in the automatic fallback chain or the default image-slot picks** — only an explicit call bills it
- **Clean Integration** — Implements the official `WebSearchProvider` seam interface, coexisting seamlessly with official plugins
- **Block built-in system search** — the "Block built-in system search" toggle (`blockSystemSearch`): when on, `web_search` is force-taken-over by this plugin and the shipped official engines (`deepseek-official`, plus `deepseek-search-api` on rc.2+) are excluded from every engine chain; takes effect on save
- **Lockable SearXNG response language** — `searxngLanguage` (default `auto`): auto detects from the query script (kana→ja, hangul→ko, cyrillic→ru, CJK→zh-CN, falling back to the settings language); picking a concrete value (zh-CN/zh-TW/en/ja/ko/ru/de/fr/es/all) locks it regardless of query; invalid locales are normalized to avoid HTTP 400
- **SearXNG multi-instance union** — with 2+ custom endpoints configured, the first two are queried concurrently; the plugin waits for both responses, merges and deduplicates by URL, and ranks items hit by both instances first; only when both fail does it fall through to the remaining instances sequentially

If this plugin has been helpful, a ⭐ on [GitHub](https://github.com/drscrewdriver/dsh-union-search) would mean a lot — it's the biggest motivation for the developer to keep maintaining it. Thank you!

### 垂直槽模型（slot）与引擎清单（0.40.0）

自 0.40.0 起，引擎标签第四轴由 `kind` 改名为 `slot`（垂直槽），八值闭集：`web` / `news` / `baike`（站内百科）/ `wiki`（外网维基）/ `image` / `video` / `shorts`（短视频）/ `dev`（程序员站点），缺省 `web`。设置页每张引擎卡按槽打标签，可按槽筛选。

**引擎注册表规模**（`pnpm run build` 后由 `engine-tags.test.mjs` 钉死）：

| 口径 | 数量 | 说明 |
|---|---|---|
| `ALL_ENGINES` | **81** | 全部引擎 id（含 HTTP 档 + 浏览器 web 档 + 垂直档） |
| `FREE_ENGINES` | 43 | 免 key 通道 |
| `BROWSER_TIER_ENGINES` | 20 | 走真实浏览器的 web 档 |

**HTTP 垂直槽档**（真实抓取，已接线主线）：

| 引擎 id | 槽 | 通道 | 证据 |
|---|---|---|---|
| `so360-news` / `so360-baike` / `so360-image` | news / baike / image | 360 直连 | E1 |
| `googlenews` | news | 谷歌新闻 RSS | E1 |
| `bilibili` / `sogou-video` | video | 公开接口 / `/vc/np` base32 解真链 | E1 |
| `wikipedia` | wiki | 维基 REST（默认走代理出口） | E1 |
| `stackoverflow` / `csdn` | dev | Stack Exchange API / CSDN JSON（剥追踪参） | E1 |
| `so_51cto` | dev | 反爬壳 → 只登记不发请求 | E3 `blocked` |

**浏览器槽矩阵**（`SLOT_SERP`）：按 R7 证据门禁——无 E1 的格只写骨架与 `blocked`/`pending` 文案、**不写选择器、不注册引擎**（避免幽灵引擎）；拿到 E1 的 ready 格才实例化为 live 引擎并进入 `ALL_ENGINES`（全部显式专用、不进普通 web 自动链）。截至 0.41.90 开发线：**ready 10 格** —— 百度 news/baike/image/video、搜狗 news、360 video（`tv.360kan.com`）、谷歌 video（`udm=vids`）/ shorts（`udm=39`）/ **image（`udm=2`：真机落盘发现 `div.vEWxFf[data-lpage]` 即源页 URL、`img.HsbbGb[alt]` 即标题 → `extractGoogleImageRows`，取源页无需预览点击）** / **news（`tbm=nws`：10 张卡 `div[data-news-cluster-id][data-news-doc-id]`，`a.aJWbwf` 的 `/goto?url=…&gsessionid=…` 壳由 `resolveLinks` 逐条跟随（302 → 发布方真链，默认 5 条）→ `extractGoogleNewsRows`）**；**pending**：无；**blocked**：搜狗 baike（只聚合百度百科）与 image（占位/无关图）；**covered-by-http**：搜狗 video（已由 `sogou-video` HTTP 档承接）。谷歌 video/shorts 的 DOM 证据来自 2026-12-21 二轮 ego 代理出口实测（findings；shorts 另经三十轮真机落盘校准）；谷歌 image 档为七十九轮 headless Edge 经本地代理 HTTP 落盘（udm2.html）并经用户补代理后的 ego 真机复验（findings 七十九轮），用真机摘录 fixture 做离线回归。谷歌 news 档为八十一轮 headless Edge 经本地代理抓到 424,156 字节 `tbm=nws` 页（10 卡），同出口 curl 实测该壳 302 → `https://finance.biggo.com/news/<uuid>` 发布方 URL，同样用真机摘录 fixture 做离线回归。摸底快照见 `docs/verticals-probe.md`（`pnpm run probe:verticals` 生成）。

**跳转壳分类（`classifyResultShell` / `acceptShellKinds`，task_4.13）**：`row-extract` 把结果 URL 归为五类壳——`baidu-link`（`baidu.com/link?url=…`）、`so360-eclk`（`e.so.com/search/eclk?p=…`，广告/统计点击壳）、`sogou-vc-play`（`/vc/np?type=play&link=…`，HTTP 档 `sogou-video` 自己解 base32）、`google-goto`（`/goto?url=…`，不透明）、`google-url`（`/url?q=…`）——默认全部拒收；只有声明 `acceptShellKinds: ["baidu-link", "google-goto"]` 的调用方才会收下对应壳、交给 `resolveLinks` 逐条换真链（解析失败的行仍丢弃，壳绝不外泄）。`so360-eclk` / `sogou-vc-play` / `google-url` 没有浏览器跟随实现，声明了也不收。旧的 `acceptShellPatterns` 正则口保持兼容。

#### 运行时按「类型 × 地区」指定搜索（R8 · 0.41.85）

`advanced_search` 新增两个可选参数，与设置页的标签筛选（`TagFilterBar`，只负责展示）**互相独立**：

- `slot`：一个或多个结果槽，逗号分隔，多个时按给定顺序优先（`web|news|baike|wiki|image|video|shorts|dev`）。
- `network`：`cn`（标签为 `cn` 的引擎，强制直连出口）/ `global`（标签为 `global` 的引擎，强制代理出口）/ `auto`（缺省：两地区都收，cn 候选在前）。

两个都不传（或只传 `network:auto`）时逐字走旧路由，`web_search` 零回归；只传 `network` 等价于 `slot:web`。

**候选解析**：`enabled ∩ ENGINE_TAGS.slot ∈ 请求槽 ∩ ENGINE_TAGS.network ∈ 请求地区`，再依次排除：设置里禁用（`disabledEngines` / `blockSystemSearch` / `browserTierEnabled=false`）、浏览器档未就绪（开关关闭 / trip / `dsh-browser-cdp` 不在位）、缺前置（API key / CLI / 实例池）。

**首选顺序 `PREFERRED_SOURCES[slot][network]`**（纯数据表，导出可测；每条带依据 / 命中率 / 验证码风险 / 时延，`captchaRisk` 直接取 `ENGINE_TAGS.captcha`；没有系统采样的一律写 `unmeasured` / `null`，不编数字）：

| 格 | 顺序（前 → 后） |
|---|---|
| web · cn | bing → baidu_browser → so360 → 其余 cn web（非显式专用档） |
| web · global | exa → tavily → searxng → ddg → …（显式 `network:global` 时只保留有代理出口通路的引擎，见下） |
| news · cn | so360-news → sogou_news_browser（验证码风险高） → baidu_news_browser |
| news · global | googlenews（RSS 2.0；经代理可用，需已有代理候选）→ google_news_browser（`tbm=nws` 浏览器档；`/goto` 壳由 resolveLinks 逐条跟随换真链，默认 5 条；需代理出口） |
| baike · cn | so360-baike → baidu_baike_browser |
| wiki · global | wikipedia（按查询语种选 zh/en） |
| image · cn | so360-image → baidu_image_browser |
| video · cn | sogou-video → bilibili → so360_video_browser → baidu_video_browser |
| image · global | google_image_browser（`udm=2`；需代理出口，无代理候选时以 `egress-unavailable` 排除，不直连） |
| video · global | google_video_browser（`udm=vids`；需代理出口，无代理候选时以 `egress-unavailable` 排除，不直连） |
| shorts · global | google_shorts_browser（`udm=39`；需代理出口，无代理候选时以 `egress-unavailable` 排除，不直连） |
| dev | 无首选表：dev 三档按 R8 决策保持显式点名（`shorts · cn` 也无首选表） |

> `deepseek-image`（0.41.94 新增，付费显式专用）**不列入任何首选表**：image · cn 的默认链仍是 `so360-image → baidu_image_browser`，image · global 仍是 `google_image_browser`，都不会带出它；只有 `advanced_search({engine:"deepseek-image"})` 或 `image_search` 才会计费。

`PREFERRED_SOURCES` 里列出的垂直档（多数原属 `EXPLICIT_ONLY`）**只在明确选择了该格时**才进入自动候选；未列入的 `EXPLICIT_ONLY` 与 `CONTINUATION_ONLY`（`bing_browser`）永不进入自动候选。正常网页搜索的默认链不变。

**自定义默认顺序（`preferredSources`，0.41.85 / task_8.5）**：设置页新增「类型 × 地区 默认顺序」区块（独立于引擎卡片的 `TagFilterBar` 展示筛选），每格可上移 / 下移 / 恢复默认。配置字段为 `preferredSources: Record<"slot|network", string[]>`（如 `"image|cn": ["baidu_image_browser", "so360-image"]`），缺省空表 = 用上表的 `PREFERRED_SOURCES` 顺序。**覆盖只能重排该格默认候选池**：池外的引擎（别的槽 / 别的地区 / 未注册 / 显式专用档 / 非字符串 id）一律忽略，未列出的池内引擎按默认顺序追加；禁用、缺 key、浏览器门控与 `network:global` 出口预检仍逐引擎生效。被覆盖格子在 `no-engine-for-selection` 的 blocked 列表里按生效顺序出现；只有生效顺序与默认不同的格才进入缓存键的 `#ov:` 片段，普通 `web_search` 不受影响。纯函数 `defaultCellCandidates` / `effectiveCellCandidates` / `normalizePreferredOverrides` / `moveCellEngine` / `resetCellOrder` 已导出，单测见 `test/slot-order.test.mjs`。

**地区 = 出口**（`regionEgress`，只作用于本次请求的配置副本，不改全局设置）：

- `cn`：HTTP 层 `resolveEgress` 与浏览器层 `resolveBrowserEgress` 均强制 `direct`，即使 `engineEgress`/`browserEgress` 显式写了 `proxy`；平台层（wikipedia / stackoverflow）同样直连。
- `global`：两层均强制 `proxy`（`NEVER_PROXY_` 硬闸仍优先，但国内档都标 `cn`，不会进 global 候选）；代理候选来自跟随的 cdp 代理 / `httpsProxy` / `browserProxy`。候选为空时浏览器层由 `browserEgressVerdict` 判 `proxy-required`，会话预检直接 `no-engine-for-selection` / `egress-unavailable`，**绝不落回直连**。
- **诚实口径**：只有请求层真正接了出口表的引擎（ddg / ddg-lite / yahoo / yahoojp / naver / seznam / daum / bilibili / googlenews / mwmbl / csdn / sogou-video / wikipedia / stackoverflow 以及海外浏览器档）能作为 `network:global` 候选。API 与 keyless 引擎（exa / tavily / searxng / anysearch / keenable / firecrawl / parallel 等）当前走进程全局 `fetch`（Node 22 不读 `HTTPS_PROXY`），无法保证流量走外部出口——它们被**排除并写明原因 `no-proxy-path`**，而不是假装经过了代理。因此显式 `network:global` 的 web 槽目前候选是 ddg / ddg-lite（+ mwmbl）；exa / tavily 等仍是 `network:auto`（缺省）或显式 `engine:` 点名时的可用引擎，待其抓取层接入代理后再进 global 候选。宿主 browser-fetch 服务的出口问题（task_7.7）另记，本轮未动。

**显式 `engine` 仍 strict 最高优先**，但只在本选择内生效：引擎自身的标签必须与所请求的 `slot`/`network` 相容，否则报 `engine-selection-conflict`（不替换）；`engine:multi` 不能与 `slot`/`network` 同用（`invalid-selection`）；非法值报 `invalid-selection` 并列出合法闭集。

**报错（机器可读 `error.code`）**：

| code | 何时 |
|---|---|
| `invalid-selection` | slot / network 不是闭集内的值，或 `engine:multi` 与选择同用 |
| `engine-selection-conflict` | 显式 engine 的标签与请求的 slot / network 不相容 |
| `no-engine-for-selection` | 该格没有可用候选：文案列出每个被排除引擎及原因（`disabled` / `browser-tier-unavailable` / `missing-prerequisite` / `egress-unavailable` / `no-proxy-path`）+ 该格已知未接线缺口（如 `baike · global` / `wiki · cn` / `web · cn`）。`video · global` / `shorts · global` / `image · global` 已有 live 引擎，缺代理出口时如实写 `egress-unavailable`，不再列未注册缺口。**不回退到 web 或另一地区** |
| `egress-unavailable` | 显式 engine + `network:global`，但没有代理候选或该引擎的请求层无法强制走代理 |

**结果说明**：选择驱动的成功结果会在 `content` 末尾附 `Selection: slot=… network=…; engine used …; candidates a -> b -> c. Excluded: x [reason], …`，实际用了哪家、哪些被拦一目了然。缓存键包含选择，换选择不会撞旧缓存。细则手册主题：`search_fetch_tool_manual("slot-network")`。单测：`test/slot-network.test.mjs`（22 项）+ `test/slot-order.test.mjs`（14 项）+ `test/google-vertical.test.mjs`（13 项：8 项形态样本 + 1 项真机落盘 shorts DOM + 4 项谷歌图片：真机摘录 14 卡→13 唯一源页 / 合成边界 / buildUrl+单次抓取不点预览 / R8 选择）。

#### Runtime selection by type × region (R8 · 0.41.85)

`advanced_search` accepts two new optional arguments. They are independent of the settings-page tag filter (`TagFilterBar`), which is display-only:

- `slot`: one or more result slots, comma-separated; several slots are tried in the order given (`web|news|baike|wiki|image|video|shorts|dev`).
- `network`: `cn` (engines tagged `cn`, forced direct egress) | `global` (engines tagged `global`, forced proxy egress) | `auto` (default: both regions, cn candidates first).

Omitting both, or passing only `network:auto`, keeps the previous routing byte-for-byte (`web_search` zero regression). Passing `network` alone means `slot:web`.

**Candidates**: `enabled ∩ ENGINE_TAGS.slot ∈ requested slots ∩ ENGINE_TAGS.network ∈ requested region`, minus engines disabled in settings (`disabledEngines` / `blockSystemSearch` / `browserTierEnabled=false`), minus browser-tier engines when the browser gate is closed or `dsh-browser-cdp` is unavailable, minus engines missing an API key / CLI / instance prerequisite.

**Preferred order `PREFERRED_SOURCES[slot][network]`** (exported pure data table; every entry carries evidence / hit rate / captcha risk / latency; `captchaRisk` is taken from `ENGINE_TAGS.captcha`; anything not systematically sampled is reported as `unmeasured` / `null` instead of invented numbers):

| Cell | Order (first → last) |
|---|---|
| web · cn | bing → baidu_browser → so360 → remaining cn web engines (non-explicit-only) |
| web · global | exa → tavily → searxng → ddg → … (an explicit `network:global` only keeps engines with a proxy egress path, see below) |
| news · cn | so360-news → sogou_news_browser (high captcha risk) → baidu_news_browser |
| news · global | googlenews (RSS 2.0; works through a proxy, needs a proxy candidate) → google_news_browser (`tbm=nws` browser tier; `/goto` shells resolved one by one through resolveLinks, 5 by default; needs a proxy egress) |
| baike · cn | so360-baike → baidu_baike_browser |
| wiki · global | wikipedia (zh/en chosen by query language) |
| image · cn | so360-image → baidu_image_browser |
| video · cn | sogou-video → bilibili → so360_video_browser → baidu_video_browser |
| image · global | google_image_browser (`udm=2`; needs a proxy egress; without a proxy candidate it is excluded as `egress-unavailable` and never sent direct) |
| video · global | google_video_browser (`udm=vids`; needs a proxy egress; without a proxy candidate it is excluded as `egress-unavailable` and never sent direct) |
| shorts · global | google_shorts_browser (`udm=39`; needs a proxy egress; without a proxy candidate it is excluded as `egress-unavailable` and never sent direct) |
| dev | no preferred list: the three dev engines stay explicit-only by R8 decision (`shorts · cn` has no preferred list either) |

Vertical engines listed in `PREFERRED_SOURCES` (most were `EXPLICIT_ONLY`) become automatic candidates **only when that cell is explicitly selected**. Unlisted `EXPLICIT_ONLY` engines and `CONTINUATION_ONLY` (`bing_browser`) never enter automatic candidates. The default chain of ordinary web search is unchanged.

**Redirect-shell classification (`classifyResultShell` / `acceptShellKinds`, task_4.13)**: `row-extract` classifies result URLs into five shell kinds - `baidu-link` (`baidu.com/link?url=…`), `so360-eclk` (`e.so.com/search/eclk?p=…`, ad/click tracker), `sogou-vc-play` (`/vc/np?type=play&link=…`, decoded by the HTTP `sogou-video` engine itself via base32), `google-goto` (`/goto?url=…`, opaque) and `google-url` (`/url?q=…`) - and rejects all of them by default. Only callers declaring `acceptShellKinds: ["baidu-link", "google-goto"]` accept the matching shells for `resolveLinks` to resolve one by one (rows whose resolution fails are dropped; a shell is never handed out). `so360-eclk` / `sogou-vc-play` / `google-url` have no browser-follow implementation and are never accepted even when declared. The older `acceptShellPatterns` regex hook stays compatible.

**Custom default order (`preferredSources`, 0.41.85 / task_8.5)**: the settings page has a "Slot × network default order" section (separate from the display-only `TagFilterBar` on engine cards) where each cell can be moved up/down or reset. The config field is `preferredSources: Record<"slot|network", string[]>` (e.g. `"image|cn": ["baidu_image_browser", "so360-image"]`); an empty map (default) means the `PREFERRED_SOURCES` order above. **An override only reorders that cell's default candidate pool**: ids outside the pool (other slot / other region / unregistered / explicit-only / non-string) are ignored, and pool engines not listed are appended in default order. Disabled engines, missing keys, the browser-tier gate and the `network:global` egress pre-check are still applied engine by engine. Overridden cells appear in that order in the `no-engine-for-selection` blocked list; only cells whose effective order differs from the default enter the cache key's `#ov:` fragment, so plain `web_search` is unaffected. Pure helpers `defaultCellCandidates` / `effectiveCellCandidates` / `normalizePreferredOverrides` / `moveCellEngine` / `resetCellOrder` are exported; tests live in `test/slot-order.test.mjs`.

**Region = egress** (`regionEgress`, applied only to the per-request config copy, never written back to settings):

- `cn`: both the HTTP layer (`resolveEgress`) and the browser layer (`resolveBrowserEgress`) are forced to `direct`, even if `engineEgress`/`browserEgress` explicitly say `proxy`; the platform layer (wikipedia / stackoverflow) also goes direct.
- `global`: both layers are forced to `proxy` (the `NEVER_PROXY_` hard gates still win, but domestic engines are tagged `cn` and never enter global candidates). Proxy candidates come from the followed cdp proxy / `httpsProxy` / `browserProxy`. When none exists, the browser layer reports `proxy-required` and the request pre-check fails with `no-engine-for-selection` / `egress-unavailable`; it **never falls back to a direct connection**.
- **Honest scope**: only engines whose request layer is wired to the egress table (ddg / ddg-lite / yahoo / yahoojp / naver / seznam / daum / bilibili / googlenews / mwmbl / csdn / sogou-video / wikipedia / stackoverflow and the offshore browser engines) can be `network:global` candidates. API and keyless engines (exa / tavily / searxng / anysearch / keenable / firecrawl / parallel, …) currently use the process-global `fetch` (Node 22 does not read `HTTPS_PROXY`), so their traffic cannot be forced onto an external egress; they are excluded with reason `no-proxy-path` instead of pretending they went through a proxy. Therefore the explicit `network:global` web cell currently lists ddg / ddg-lite (+ mwmbl); exa / tavily stay available under `network:auto` (default) or by naming them with `engine:`, and will enter the global candidates once their fetch layer is proxy-aware. The host browser-fetch egress gap (task_7.7) is tracked separately and was not touched here.

**An explicit `engine` is still strict and highest priority**, but only inside the selection: the engine's own tags must match the requested `slot`/`network`, otherwise the call fails with `engine-selection-conflict` (nothing is substituted); `engine:multi` cannot be combined with `slot`/`network` (`invalid-selection`); invalid values fail with `invalid-selection` and list the valid closed sets.

**Errors (machine-readable `error.code`)**:

| code | When |
|---|---|
| `invalid-selection` | slot / network outside the closed sets, or `engine:multi` combined with a selection |
| `engine-selection-conflict` | the explicit engine's tags do not match the requested slot / network |
| `no-engine-for-selection` | no usable candidate in that cell: the message names every blocked engine with its reason (`disabled` / `browser-tier-unavailable` / `missing-prerequisite` / `egress-unavailable` / `no-proxy-path`) plus the known unwired gaps for the cell (e.g. `baike · global` / `wiki · cn` / `web · cn`). `video` / `shorts` / `image · global` now have live engines; a missing proxy candidate is reported as `egress-unavailable`, not as an unwired gap. **No fallback to web or to the other region** |
| `egress-unavailable` | explicit engine + `network:global`, but there is no proxy candidate or that engine's request layer cannot be forced onto a proxy |

**Result note**: a selection-driven success appends `Selection: slot=… network=…; engine used …; candidates a -> b -> c. Excluded: x [reason], …` to `content`, so the engine actually used and every exclusion are visible. The cache key includes the selection. Details: manual topic `search_fetch_tool_manual("slot-network")`. Tests: `test/slot-network.test.mjs` (22 cases).

### Supported Engines

| id | Engine | Cost | Description |
|---|---|---|---|
| `auto` | Auto Smart Routing | Dynamic | **Smartly routes engines based on query language/time filter** (Chinese queries prioritize Bing/Baidu/Aliyun/AnySearch, English queries prioritize Bing/Exa/Tavily; time filters prioritize time-capable engines), with full fallback |
| `ddg` | DuckDuckGo HTML | Free | Occasional rate limits (anti-bot challenges); recovers automatically |
| `ddg-lite` | DuckDuckGo Lite | Free | Lightweight version; same rate-limit behavior as above |
| `bing` | Bing | Free | **Default engine**, most stable, optimized for Chinese (`zh-CN`) |
| `anysearch` | AnySearch AI | Free | AI search, no key needed (anonymous quota) |
| `searxng` | SearXNG Meta Search | Free | Strictly exclusive instance modes: public pool / local Docker (loopback) / custom list — never cross-falling-back; with 2+ custom endpoints the first two are queried concurrently and merged once both return (cross-hit items ranked first); the response language is auto-detected from the query script (kana→ja, hangul→ko, cyrillic→ru, CJK→zh-CN) with the settings language only as fallback; aggregates web results + wikipedia infobox cards + direct answers; the settings card supports instance probing and one-click "Use as primary" |
| `exa` | Exa | Free | **Usable without a key** (anonymous MCP); configure a key for higher quota |
| `tavily` | Tavily | Free | **Usable without a key** (keyless anonymous); configure a key for higher quota |
| `keenable` | Keenable | Free | **Usable without a key** (anonymous MCP); configure a key for higher quota |
| `firecrawl` | Firecrawl | Free | **Usable without a key** (official keyless anonymous quota); configure a key for higher limits |
| `parallel` | Parallel | Free | **Works without a key** (official MCP anonymous quota); a key raises limits and enables precise time filtering |
| `perplexity` | Perplexity | Paid | Requires `PERPLEXITY_API_KEY` |
| `serpbase` | SerpBase | Paid | Requires `SERPBASE_API_KEY` (serpbase.dev, 100 free queries on signup) |
| `serply` | Serply | Paid | Requires `SERPLY_API_KEY` (serply.io, 2,500 free credits for the first 30 days); Google web results localized to the settings language |
| `degoog` | Degoog | Free | Self-hosted instance pool (`degoogInstances`); no instance = unavailable (skip, no cooldown); per-instance cooldown; time filter |,| `brave_api` | Brave API | Paid (freemium) | `BRAVE_API_KEY` ($5/1,000 calls); `freshness` buckets; coexists with `brave_browser` |,| `serper` | Serper | Paid (freemium) | `SERPER_API_KEY` (signup credits); `X-API-KEY` auth, `tbs` buckets |,| `outcrawl` | Outcrawl | Paid | `OUTCRAWL_API_KEY`; POST + Bearer; no time filter |,| `google` | Google CSE | Paid (100/day) | `GOOGLE_CSE_API_KEY` + `googleCseId` (cx); `dateRestrict` buckets; explicit error when cx is missing |,| `yandex_api` | Yandex API | Paid | `YANDEX_API_KEY` + `yandexFolderId`; `Authorization: Api-Key`; **explicit selection only** |,| `yuanbao` | Tencent Yuanbao WSA | Paid | `YUANBAO_API_KEY`; start/end window; CN direct egress; **explicit selection only** |,| `specstream` | Specstream | Paid | `SPECSTREAM_API_KEY`; Bearer; no time filter; **explicit selection only** |,| `tapline` | Tapline | Paid | `TAPLINE_API_KEY`; `x-api-key`; `freshness` only (never mixed with date_from); **explicit selection only** |,| `tinyfish` | TinyFish | Paid | `TINYFISH_API_KEY`; `after_date` (YYYY-MM-DD) |,| `jina` | Jina Reader | Paid (freemium) | `JINA_API_KEY`; Bearer; no time filter |,| `wechat` | WeChat (Sogou) | Free | Keyless HTML SERP; `/link` signatures are single-use and fall back to the original link; **off by default / explicit only** |,| `toutiao` | Toutiao | Free | Keyless HTML SERP; JSON-island forward+reverse scan for `article_url`; **off by default / explicit only** |,| `agy` | agy (local CLI) | Free (local) | Local CLI, no key; `commandOnPath` gate (`.exe` on win32); 150s timeout; skipped when missing; **not in the auto chain** |
| `deepseek-tools` | DeepSeek Native Search API | Paid | Requires `DEEPSEEK_API_KEY` (same key as `deepseek-official`); hits `POST /v1/tools/search` directly with **no model in the loop** — ~0.3s vs ~5-6s for official on the same query; passes through `rerank_score`/`authority`; endpoint switchable to a self-hosted gateway via `deepseekToolsBaseUrl` (full URL or base both accepted) |
| `deepseek-image` | DeepSeek Official Image Search | Paid | Requires `DEEPSEEK_API_KEY`; **explicit selection only**; `text_to_image` / `image_to_image` (URL or raw base64 + optional query / region); use via `image_search`; returns temporary image links valid for 7 days; $0.75 per 1,000 successful requests (≈ ¥0.005/call); not in auto fallback or the default image-slot chain |
| `deepseek-official` | DeepSeek Official | Paid | Requires `DEEPSEEK_API_KEY`; official pricing: Search **$0.75 per 1,000 successful requests (≈ ¥0.005 per request)** (as of 2026-10; server-side tool calls through the DSH harness are free until 2026-11-01) — see "DeepSeek official pricing" below |
| `you` | You.com | Paid | Requires `YOUCOM_API_KEY` (you.com/platform/api-keys, free tier on signup) |
| `baidu` | Baidu Qianfan AI Search | Quota | Requires `BAIDU_API_KEY` (Qianfan AI Search, 50 free calls/day then pay-as-you-go); Chinese web-wide, supports time filtering |
| `kimi` | Kimi (Moonshot) Web Search | Paid | Requires `MOONSHOT_API_KEY` (basic ~¥0.01/call); returns Chinese results with body chunks |
| `aliyun` | Aliyun Bailian EnhancedSearch | Paid | Requires `DASHSCOPE_API_KEY` (MCP search_pro, ~¥0.03/call, 200 free calls for new users); Chinese web-wide with source hostnames |
| `doubao` | Volcano Web Search (Doubao) | Free quota | Requires `DOUBAO_SEARCH_API_KEY` (open it in the Web Search console; **500 free queries/month**, pay-as-you-go beyond); strong for fresh Chinese content, supports time/site filters, returns long summaries |
| `zhihu_global` | Zhihu web-wide search (open-platform MCP) | Paid | Requires `ZHIHU_API_KEY`; supports the time filter (`publish_time`); skipped automatically when no key is set |
| `zhihu_site` | Zhihu site search (open-platform MCP) | Paid | Requires `ZHIHU_API_KEY`; time filtering not verified, so it is not offered |
| `openai` | OpenAI built-in web search | Paid | Requires `OPENAI_API_KEY`; uses the Responses API `web_search` tool and returns a cited answer. **Billed per search, explicit selection only** (never picked by the fallback chain or Auto); default `gpt-6-luna`, model/endpoint configurable (`openaiModel` / `openaiBaseUrl`) |
| `gemini` | Gemini grounding with Google Search | Paid | Requires `GEMINI_API_KEY` (falls back to `GOOGLE_API_KEY`); uses the recommended **Interactions API** (`POST /v1beta/interactions`, `tools:[{type:"google_search"}]`) and reads citations from `steps[].content[].annotations`. **Billed per search, explicit selection only**; default `gemini-3.8-flash`, model/endpoint configurable (`geminiModel` / `geminiBaseUrl`) |
| `claude` | Claude server-side web_search | Paid | Requires `ANTHROPIC_API_KEY`; results come from `web_search_tool_result`. **Billed per search, explicit selection only**; default `claude-sonnet-5-5`, model/endpoint configurable (`claudeModel` / `claudeBaseUrl`) |

- **Default engine is `bing`** (free and most stable), ready to use out of the box after installation.
- **Auto-failover**: any engine failure (rate-limited free engine, or missing/invalid paid key, network error) automatically tries the next engine — the configured engine first, then other engines (exa/tavily/keenable/firecrawl/parallel are tried even without a key because they have built-in keyless quota), then the remaining free engines (Bing/AnySearch etc.) — with a note attached to the results naming the engine that actually served them (e.g. `Note: perplexity unavailable or failed, using exa.`). Search never fails outright because of engine issues.
- **Official Links in Settings**: Free engines display "Visit Website →", while paid engines display "Get API Key →" (opens in a new tab):
  - Exa: <https://dashboard.exa.ai/api-keys>
  - Tavily: <https://app.tavily.com/home>
  - Keenable: <https://keenable.ai/login>
  - Parallel: <https://platform.parallel.ai>
  - Perplexity: <https://www.perplexity.ai/settings/api>
  - SerpBase: <https://serpbase.dev>
  - Serply: <https://serply.io> (API docs: <https://serply.io/docs>)
  - DeepSeek: <https://platform.deepseek.com/api_keys>
  - Doubao / Volcano Web Search: <https://console.volcengine.com/search-infinity/web-search>
  - You.com: <https://you.com/platform/api-keys>

#### Why are some engines free?

- **AnySearch**: its `v1/search` REST endpoint provides anonymous public search quota without registration or an API key. Quota is rate-limited (fine for daily queries), but as one of the free engines with mutual fallback it stays reliable.
- **Exa**: its public MCP endpoint (`mcp.exa.ai/mcp`) supports anonymous requests, so it works without a key; configuring `EXA_API_KEY` grants a higher usage quota.
- **Tavily**: offers keyless anonymous quota via the `x-tavily-access-mode: keyless` header — it works without a key; configuring `TAVILY_API_KEY` switches to the account tier for higher quota and more stable results.
- **Keenable**: without a key it is called via its public MCP endpoint (`api.keenable.ai/mcp`); configuring `KEENABLE_API_KEY` switches to the REST API (`api.keenable.ai/v1/search`) for higher quota and organization-scoped rate limits.
- **Firecrawl**: its `/v2/search` endpoint works **without a key** out of the box (the official docs state "No API key needed to get started", with anonymous rate limits); configuring `FIRECRAWL_API_KEY` raises the limits. Supports `tbs` time filtering (`qdr:h/d/w/m/y` and custom date ranges).
- **Parallel**: works without a key via its official MCP anonymous quota; configuring `PARALLEL_API_KEY` switches to the official Search API for higher quota and precise time filtering.

#### About the Parallel engine

- **Two access paths**: keyless → official MCP anonymous quota (no date parameter; the time window is written into the objective as a soft freshness hint); with `PARALLEL_API_KEY` → official Search API (`source_policy.after_date` precise filtering, higher quota).
- **Quality profile**: a search API aimed at AI/developer use, with good recall on English technical/developer queries (API docs, technical references) — the maintainer of upstream dsh-free-search independently reproduced and confirmed this; treat it as a reference point.
- **Limitation**: its endpoint is sensitive to network egress — direct connections from mainland China tend to time out, so a working proxy is usually required.
- **Current positioning**: Auto's default English route still prefers Bing/Exa/Tavily; Parallel participates as a fallback-chain member (tried even without a key) and is not moved to the front by default. To pin it, select `parallel` explicitly or use `/union-search-engine parallel`.

#### DeepSeek official pricing (2026-10, per the official pricing page)

Search and Fetch are standalone APIs billed per request (separate from model token fees):

| API | Unit | Price |
|---|---|---|
| Search (web search) | per 1,000 successful requests | $0.75 (≈ ¥0.005 ≈ half a cent per request @FX 7.1) |
| Fetch (webpage fetch) | per 1,000 successful requests | $0.75 (≈ ¥0.005 ≈ half a cent per request @FX 7.1) |

> Note: when the DeepSeek API is used through DeepSeek Harness / Claude Code / Codex, server-side tool calls already hit the Search and Fetch APIs; **these are currently free and per-request billing starts at 00:00 Beijing time on 2026-11-01**. This plugin's `deepseek-official` engine follows the same rate card — one reason the "Block built-in system search" toggle exists: if you don't want to pay for the shipped search, just stay on the free engines.

Model token pricing (per 1M tokens, off-peak / peak, USD):

| Model | Input (cache hit) | Input (cache miss) | Output |
|---|---|---|---|
| `deepseek-flash` | $0.003 / $0.006 | $0.15 / $0.30 | $0.60 / $1.20 |
| `deepseek-v4-pro` | $0.022 / $0.044 | $0.66 / $1.32 | $1.98 / $3.96 |

Peak hours are 01:00–04:00 and 06:00–10:00 UTC Monday–Friday (excluding Chinese public holidays); all other hours are off-peak at half the peak rates. Source: <https://api-docs.deepseek.com/quick_start/pricing>.

### Installation

#### Host version range (two-sided `>=0.1.0-rc.2 <0.4.0-0`)

`engines.dsh` is the **two-sided range** `>=0.1.0-rc.2 <0.4.0-0` (previously `>=0.1.0-rc.2 <0.3.0-0`). The trailing `-0` is semver's pre-release lower comparator: it blocks `0.4.0`'s **pre-releases** (`0.4.0-alpha.1` and friends) as well, so the whole 0.3 line (`0.3.0-alpha.1` / `0.3.0-rc.1` / `0.3.0`) is admitted while 0.4 is explicitly not promised. An open range `>=0.1.0-rc.2` was tried briefly, only to stop host-farm rejecting the install outright (`is incompatible with dsh`); adding `<0.4.0-0` satisfies that just as well and does not claim 0.4 works.

This package's tool face is six tools registered through the single-argument `register(tool)`, with no `when` and no `AgentToolRegistry`, so the 0.2.3-alpha.3 registration-surface change (`register(tool)` + `include(registry)`) does not affect it — the 0.3 line needs no gating fix here.

The cost, stated plainly: the **client half** (settings card, engine panel) is untested on 0.3, so `dshReleases` marks `0.3.0-alpha.1` / `0.3.0-rc.1` / `0.3.0-rc.2` as `experimental`; the five `@deepseek-ai/dsh-client-ui-*` / `dsh-settings` / `dsh-tools` peers remain an **enumerated per-version whitelist** whose tail **already includes `0.3.0-rc.2`** (`0.4` is not enumerated) by design.

```sh
# npm (recommended, 0.10.15+ — unified unscoped name)
dsh plugin --profile web add dsh-union-search

# or from source / a packed tgz
git clone https://github.com/drscrewdriver/dsh-union-search.git
dsh plugin --profile web add /path/to/dsh-union-search
```

Note: the canonical package name is now the unscoped `dsh-union-search`; the scoped `@drscrewdriver/dsh-union-search` is unmaintained as of 0.10.15.
DSH identifies a package's client half by "bundle row name == the manifest `name`" (`dsh-client-modules`: `locatePkgJson -> nearestPackage`),
so upgrading from a historic scoped install means removing it and re-adding by the bare name; settings persisted under the entry id
(API keys / engine toggles) reset on that swap and need re-configuring (maintenance decision confirmed 2026-10-24).

Then restart:

```sh
dsh web
```

#### Takeover behavior and verification

The plugin **takes over search at runtime** once loaded (it does not touch the config layer):

- When `web.searchProvider` is unset, or still a shipped default official provider, it switches to this plugin's provider (id: `ddg`); since 0.2.1-rc.2 there are two shipped ids — `deepseek-official` (Messages server-side web_search) and `deepseek-search-api` (the new built-in Search/Fetch standalone API) — and both are recognized and taken over; **since 0.2.2-rc.5 the host no longer writes a default into the config** but selects by model route (see the rc.5 note below), so "unset" is the normal state and the takeover still applies;
- If you (or another plugin) explicitly selected a different provider, it does not steal it — it only logs a WARN with a copy-pasteable YAML snippet;
- With the "Block built-in system search" toggle on (`blockSystemSearch: true`), it force-takes-over `web.searchProvider` no matter what it points to, and the `deepseek-official` engine is excluded from every engine chain; takes effect on save, no restart needed.

**It no longer writes `searchProvider: ddg` into the config layer.** A static override used to create a dangling reference: a patch replaces the whole row config, so when the plugin's row was **disabled or skipped** (e.g. switched off in the plugin manager) the config still said `ddg` while nothing registered it, and every search failed with:

```
Error: configured web provider "ddg" is not registered
```

Without that override, a disabled plugin leaves `web.searchProvider` at the shipped default (`deepseek-official`) so search still works through the official provider; when the plugin is enabled the runtime takeover above points it at `ddg`.

> **0.2.1-rc.2 mechanism change**: the host removed the writable runtime selection field and now reads the volatile `web` entry config on every call (unset + multiple usable providers → `WEB_PROVIDER_AMBIGUOUS`). This plugin probes the capability: ≤rc.1 keeps the in-memory takeover (non-persistent); on rc.2+ it pins `web.searchProvider: ddg` into the entry config through the settings service (**persistent**) — if you later disable this plugin, remove that field (or flip the official switch back), otherwise the host fails loudly with `CONFIGURED_MISSING`; as a shortcut, run the bundled cleaner: `node node_modules/dsh-union-search/bin/restore.js --apply` (0.11.6+, scans each profile's `cordis.patch.yml` and removes only the line this plugin pinned; dry-run by default). With `blockSystemSearch` on, `fetchProvider` is also clamped to `http` (web_fetch is kept; the metered `deepseek-fetch-api` is not). If you explicitly picked a third-party fetch provider, it is left alone.

> **0.2.2-rc.5 mechanism change (important — the failure mode changed)**: the host **deleted** the hard-coded `searchProvider: deepseek-search-api` from `- id: web`, keeping only `fetchProvider: http`, and now selects per model-request route when nothing is configured — `deepseek-official` / `deepseek-account` routes get `deepseek-official` (server-side Messages search, not billed per search), every other route and requests outside a model turn get `deepseek-search-api`.
> Three consequences for this plugin: ① the takeover criterion is unaffected (unset → still this plugin's takeover branch, and both shipped ids stay in the whitelist); ② **the pin matters more than before** — if `settings.mutate` never lands (this plugin defers and retries when the settings service is not mounted yet), `web_search` no longer raises `WEB_PROVIDER_AMBIGUOUS`; it **silently** goes to the official provider, so it looks like "the plugin did nothing" with no error at all; ③ the search-provider menu on the settings page gained an "Automatic" entry (empty id), and picking it calls `resetField`, clearing the `searchProvider` override — i.e. it releases this plugin's pin and search returns to the official provider. That is official behaviour, not a bug, but be aware of what the click does.
> Self-check: takeover only succeeded when the log shows `union-search: pinned web entry config searchProvider=ddg`; seeing `settings service not ready` / `could not pin` means it did not land.

#### Takeover residue auto-reclaim (0.16.0)

The root cause of the `CONFIGURED_MISSING` dangling above is that on rc.2+ the only takeover channel, `settings.mutate`, persists into `cordis.patch.yml`. From 0.16.0 the plugin patches both ends of that write, one mechanism per scenario:

- **Plugin disable = auto-clear**: with `autoRestoreOnDispose` (on by default), disabling this plugin un-pins the `searchProvider` / `fetchProvider` rows it wrote into the `web` entry — **it only removes values it wrote itself** (it compares current === pinned before un-setting), so a value you later hand-switched to another provider, or anything this plugin never wrote, is left intact.
- **Unclean previous exit = startup self-check**: for crashes / power loss that skip dispose, the next start runs a self-check before takeover. A hit on **this plugin's legacy id** (e.g. the pre-rename `web-search-free`) is cleared safely; a hit on an **external id that resolves to a registered provider** (a third party you picked on purpose) is left silently alone; a hit on an **unresolvable dangling id** (left by some other uninstalled plugin) logs an ERROR with the repair command but is **not auto-deleted** (removing someone else's config is riskier than warning).
- **Uninstall = run `bin/restore.js --apply` by hand**: after `pnpm remove` the plugin code is gone from disk, so no hook can run — a physical limit of the execution model, not something a toggle can bypass. Turn off takeover on the settings page before uninstalling, or run `node node_modules/dsh-union-search/bin/restore.js --apply` afterwards (since 0.11.6, removes only this plugin's pinned rows, dry-run by default).

The self-check verdict surfaces on the "Block built-in system search" drawer as a takeover-status line (OK / dangling / external). With `autoRestoreOnDispose` off, both the dispose rollback and the self-check clearing are disabled — only detection and the warning remain.

> If you previously added the snippet below by hand to `profiles/<profile>/cordis.patch.yml` *and* the plugin is not enabled, you will see that error — **just remove the snippet** (or re-enable the plugin):

```yaml
# Optional; normally unnecessary — only to force a specific provider.
# Since DSH 0.1.2 a patch REPLACES the whole entry config: keep fetchProvider.
- id: web
  config:
    searchProvider: ddg
    fetchProvider: http
```

- `searchProvider: ddg` — this plugin's **fixed provider id**, not "use the DuckDuckGo engine"; the engine is chosen by the `provider` field in settings (`bing` / `baidu` / `auto` / …).
- `fetchProvider: http` — the official web-fetch provider; keep it when declaring the row by hand.
- To go back to official search: disable this plugin's entry in the plugin manager — no config edit needed.

#### Dependency Note

This plugin intentionally specifies `@deepseek-ai/dsh-settings` and `@deepseek-ai/dsh-tools` as `peerDependencies`: the DSH runtime must use a single instance from the installation tree. Always install the plugin using `dsh plugin --profile <profile> add ...`. Do **not** copy DSH core packages into a profile-local `node_modules`, as duplicate copies can break the tool scheduler.

### Usage

#### Web Settings (Recommended)

After installation, open the config page (DSH 0.1.7-rc.1+):

- Sidebar **Plugins** page → **Installed** group → `union-search` → click the `web-search-free` component row (the row's "configure" entry)

The config page provides:

- **Search engine**: Select an engine from the dropdown; changes take effect immediately upon saving.
- **API keys**: Enter keys for Exa / Tavily / Keenable / Firecrawl / Parallel / Perplexity / DeepSeek (password fields; displayed as "configured" once saved; Exa / Tavily / Keenable / Firecrawl / Parallel work without a key too).
  - **Recommended**: store paid-engine keys in the harness credential center `~/.dsh/.credentials.yaml` (e.g. `DEEPSEEK_API_KEY: sk-...`, same as the official LLM providers — one place for all keys). Resolution order: credentials center > settings page > environment variable; the settings-page fields remain for backward compatibility.
- **Test engine**: Tests the selected engine directly (no fallback chain; paid engines without a key report an explicit error).
- **Use Bing default**: stage a switch back to the stable free Bing engine; `Discard` only cancels unsaved edits
- **Platform search**: check platforms (GitHub / V2EX / Bilibili / Reddit / HN / Stack Overflow / Wikipedia / npm / YouTube / Vimeo) to enable them for the `platform_search` tool (disabled platforms are skipped).
- **EN / 中文**: toggle the interface language (default Chinese).

<table align="center" style="border: none; border-collapse: collapse;">
  <tr style="border: none;">
    <td align="center" width="50%" style="border: none; padding: 6px;">
      <a href="https://raw.githubusercontent.com/drscrewdriver/dsh-union-search/master/assets/settings-free.png">
        <img src="https://raw.githubusercontent.com/drscrewdriver/dsh-union-search/master/assets/settings-free.png" alt="Free Engine Settings" width="100%" />
      </a>
      <br>
      <sub>▲ <b>Free Engine</b> (shows green FREE badge and official website link)</sub>
    </td>
    <td align="center" width="50%" style="border: none; padding: 6px;">
      <a href="https://raw.githubusercontent.com/drscrewdriver/dsh-union-search/master/assets/settings-apikey.png">
        <img src="https://raw.githubusercontent.com/drscrewdriver/dsh-union-search/master/assets/settings-apikey.png" alt="Paid/API Key Engine Settings" width="100%" />
      </a>
      <br>
      <sub>▲ <b>Paid / API Key Engine</b> (shows orange API KEY badge and link to get an API key)</sub>
    </td>
  </tr>
</table>

#### Switching Engines from the Chat (/union-search-engine)

You can also switch the engine right from the chat — no need to open the settings page. Type `/union-search-engine`: a **picker opens with all engines** (the same interaction as `/model` for selecting a model). Click one to switch; the current engine is marked. Equivalent to switching and saving in the settings page, and the language follows the settings page (Chinese/English).

The command only changes the preferred engine; search still goes through `web_search` + the unified fallback chain — even if the preferred engine fails, it automatically switches to others, never failing outright. The system prompt refreshes accordingly.

#### Engine Switches, Fallback Priority and Multi Mode

The settings page has three new blocks (all saved into the entry config):

- **Globally enabled engines**: unchecking an engine excludes it everywhere — the web_search fallback chain, Auto routing, `advanced_search`, `multi_search`, engine tests, **the engine list injected into system prompts**, and the `engines` topic of `search_fetch_tool_manual` (that topic now reports "enabled ids" only instead of dumping every known id). At least one engine must remain enabled.
- **Global fallback priority**: use ↑↓ to reorder. The preferred engine is still tried first; Auto keeps its language/time routing, while a customized order governs engines inside a route group and the remaining fallback chain. Disabled engines stay in the list (marked "disabled") but are skipped; "Reset default order" restores the defaults.
- **`Multi Search` in the engine dropdown**: web_search then queries the top 3 enabled routed/prioritized engines concurrently, merges/deduplicates URLs and prioritizes cross-source hits. This multiplies quota usage; if a multi run fails it automatically falls back to the single-engine chain and says so in the result note.

#### Failure-aware fallback

The fallback chain no longer treats every failure the same way — it classifies them first (issue #36):

- **`quota`** (HTTP 402 / `NO_MORE_CREDITS` / SerpBase free quota exhausted): fail over immediately and put the engine on a **process-wide cooldown**, so later searches stop hammering an engine that cannot succeed;
- **`auth`** (401/403, invalid or missing key): same — cooled for the rest of the session (reload the plugin after fixing the key);
- **`bot-wall`** (e.g. the DDG anti-bot challenge): cools down for a short while (60s by default), then rejoins the chain;
- **`transient`** (timeout / 5xx / network / 429 rate limit): the engine is **retried once** before advancing, so a single blip does not drop a good engine;
- **`invalid-response`** (parse failure / schema change / 0 results): still fails over, but is reported as a plugin-side issue and does not cool the engine down.

The `Note:` line now names the class, e.g. `Note: exa is out of quota, using doubao.`, `Note: perplexity is misconfigured (API key rejected), using doubao.`, `Note: bing failed (transient), using doubao.`. `free_search_test` also reports the class per failed engine (`failureClass`).

Cooldowns are per-process (reloading the plugin or restarting clears them) and apply to the configured preferred engine too: if it is cooling down, this run skips it, fails over and says `is cooling down`. An engine that succeeds is automatically un-cooled.

`fallbackOn` decides which failure classes are **allowed** to trigger a fallback: by default all seven are checked (`quota`, `auth`, `bot-wall`, `low-relevance`, `transient`, `invalid-response`, `unknown`), i.e. today's "search never fails outright". Unchecking a class makes such a failure **stop the search and surface that engine's error** instead of trying another engine (e.g. drop `invalid-response` and a preferred engine that returns nothing/parses badly fails loudly rather than silently handing you a lower-quality engine's results). In a migrated v2 config an empty array `[]` aborts on any failure. Note that **missing keys, disabled engines and unsupported time filters are not failures** and always advance. Legacy configs listing only the old six classes (without `low-relevance`) automatically gain `low-relevance` on first load after upgrade; once it is unchecked and saved in the settings page or config (`fallbackOnVersion: 2`), it stays unchecked. There is a matching checkbox group in the settings page, and you can also write `fallbackOn: [quota, auth, bot-wall, low-relevance, transient, invalid-response, unknown]` in the config.

#### Configuration File

Since DSH 0.1.7-rc.1 the configuration is stored with the profile's plugin entry: the settings page and `/union-search-engine` both write the `config` of the `web-search-free` (`dsh-union-search`) entry in the active profile's `cordis.patch.yml`.

The old `free-search:` section of `~/.dsh/settings.yaml` is **not** imported by the DSH core (`importLegacyDocument` only maps `ui-developer-tools` / `ui-onboarding` / `shell`); the file is renamed to `settings.yaml.imported` after the other sections are imported, and the section's values stay there. The plugin detects that section in `settings.yaml.imported` (or in a still-present `settings.yaml`) at startup and seeds the recognized fields into this entry's `config` **once** (watch for `free-search: migrated N field(s)…` in the startup log). You can also migrate manually by copying the values from `settings.yaml.imported` into the plugin row config.

```yaml
# config of that entry in profiles/<profile>/cordis.patch.yml:
provider: bing              # ddg / ddg-lite / bing / searxng / anysearch / exa / tavily / keenable / firecrawl / parallel / perplexity / serpbase / serply / deepseek-official / you / baidu / kimi / aliyun / doubao / openai / gemini / claude / auto / multi
blockSystemSearch: false    # true = block the built-in official search: force takeover + exclude deepseek-official/search-api from every chain
advanceFetchEnabled: true   # false = advance_fetch calls are rejected (hot)
fetchTakeover: false        # true = register & pin web.fetchProvider = union-search (host >= 0.2.1-rc.2)
browserFetchTier: false     # true = re-fetch login-walled / anti-bot / JS-shell pages through dsh-browser-cdp's logged-in browser (>= 1.15.0); off by default
browserFetchAllowHosts: ""  # browser-tier domain allowlist (comma-separated suffixes, subdomains included); empty = unrestricted (master switch still gates it)
advanceFetchAllowPrivate: false # true = allow advance_fetch to reach loopback/private targets (LAN devices; protocol/redirect gates unchanged)
bridgeRestrictLoopback: false # true = additionally require literal loopback for the settings bridge (reverse proxies stop working); false = admission delegated to the host login auth
advanceFetchUserAgent: ""   # empty = built-in UA; customize for sites that block by User-Agent
advanceFetchReferer: ""     # empty = no Referer; useful for hotlink-protected image hosts/APIs
advanceFetchCookieMap: ""   # one `domain cookie-string` per line (# comments), e.g. weibo.com SUB=xxx; attached only when the target matches the domain, never forwarded across cross-domain redirects
searxngLanguage: auto       # SearXNG response language: auto = detect from query; explicit value = locked tier
fallbackOn: [quota, auth, bot-wall, low-relevance, transient, invalid-response, unknown]   # failure classes allowed to trigger fallback; in v2 [] = abort on any failure (default: all seven)
lang: zh                    # settings UI language (zh / en)
bingMarket: zh-CN           # Bing market
region: cn-zh               # DuckDuckGo region (optional)
searxngInstances:           # Custom SearXNG instances (optional)
  - https://your-instance.example
exaApiKey: ...              # Or configure via the web settings UI
tavilyApiKey: ...           # Or configure via the web settings UI
keenableApiKey: ...         # Or configure via the web settings UI
firecrawlApiKey: ...        # Or configure via the web settings UI
parallelApiKey: ...         # Or configure via the web settings UI
perplexityApiKey: ...
serpbaseApiKey: ...         # Or configure via the web settings UI
serplyApiKey: ...           # Or configure via the web settings UI
deepseekApiKey: ...
```

#### Testing All Engines in One Click

Click *"Test all engines"* at the bottom of the settings card: the host checks every engine sequentially and lists the results; failed engines enter a tick-to-disable suggestion list (checked by default) — untick transient failures, click *"Apply disable"*, then Save. Disabled engines can be restored anytime in the engine checkboxes above.

#### Time Filtering (`advanced_search`)

Ask the agent for *"news from the last week"*, *"releases this month"*, *"updates from the last 3 days"*, or *"posts since July"*, and it will call the `advanced_search` tool with a `timeRange` parameter. It uses the same unified fallback chain, can force a specific `engine`, and returns the same shape as `web_search`.

**The `timeRange` parameter accepts three forms:**

| Form | Example | Meaning |
|---|---|---|
| Fixed tier | `day` / `week` / `month` / `year` | = 1 / 7 / 30 / 365 days |
| Custom relative | `12h`, `3d`, `2mo`, `1y` | last 12 hours / 3 days / 2 months / 1 year |
| Absolute date | `2026-07-01` | results published on or after that date |

**How each engine handles `timeRange`:**

| Engine | Parameter | Precise? | Notes |
|---|---|---|---|
| Exa | `startPublishedDate` | ✅ precise | custom days become an ISO date (N days ago); absolute dates pass through |
| Keenable | `published_after` | ✅ precise | relative values (`12h/3d/2mo/1y`) and absolute dates pass through |
| Tavily | `time_range` | ⚠️ approximate | only fixed tiers; custom days map to the nearest tier |
| Firecrawl | `tbs` | ⚠️ approximate | fixed tiers map to `qdr:d/w/m/y`; absolute dates use `cdr:1,cd_min:M/D/YYYY` (precise) |
| Parallel | `source_policy.after_date` with a key (precise); without a key the MCP path has no date parameter, so the window is written into the objective as a freshness hint (soft filter) | ✅ precise / ⚠️ soft | custom days become an ISO date (N days ago); absolute dates pass through |
| SearXNG | `time_range` | ⚠️ approximate | same as above |
| DuckDuckGo / Lite | `df` | ⚠️ approximate | same as above |
| Bing / AnySearch | — | ❌ ignored | no corresponding parameter |

**Nearest-tier mapping rule**: `≤2 days → day`, `≤14 days → week`, `≤90 days → month`, otherwise `year`. For example, `3d` becomes `day` on Tavily, and `2mo` becomes `month`.

**Engine-chain priority**: when a `timeRange` is present, engines that support time filtering (tavily / exa / keenable / firecrawl / parallel / searxng / ddg / ddg-lite) are moved to the front of the fallback chain, so the filter actually takes effect — even if the preferred engine is bing (which does not support filtering), a filtering-capable engine is tried first.

Example: *"Find DSH news from the last 3 days"* → agent calls `advanced_search` with `timeRange: "3d"`.

#### Multi-Engine Concurrent Search (`multi_search`)

When you need **cross-source verification** to prevent biases or fail-safes from a single engine, the agent can call `multi_search`:

- **Concurrent Execution**: Defaults to querying the top 3 recommended engines for the query type (or an explicit list passed via `engines`). Each engine independently resolves API keys and handles errors (missing keys are skipped without failing the batch).
- **Deduplication & Merge**: Normalizes URLs and ranks items by the number of engines that found them (`seenIn` counts), with cross-hit results placed at the top.
- **Untrusted Boundary**: Enforces the `<untrusted-web-content>` safety wrapper and trims snippets.
- ⚠️ Note: Running multiple engines in parallel consumes more search quota; use on demand when high source diversity is needed.
- **Same-billing upstream dedup (0.15.0)**: `deepseek-tools` and `deepseek-official` share one `DEEPSEEK_API_KEY` (same account), so naming both in multi mode would **double-bill** it; only the first-named engine now runs, and the skipped one is listed under `dedupedSameBilling` in the result note.

#### Fetch Webpage Content (`web_fetch`)

After searching, the agent can **read full webpage content** (e.g., *"Open the first link and summarize it"*). The `web_fetch` tool is enabled by default (official `dsh-web-fetch-http` provider):

- Automatically follows redirects and decodes HTML to plain text.
- Supports timeout and response size limits.
- **0.2.1-rc.2+ ships a built-in `deepseek-fetch-api` option (Fetch $0.75 per 1,000 requests, metered from 2026-11-01)**: with `blockSystemSearch` on it clamps `web.fetchProvider` back to the free `http` provider (fetch kept, no fetch billings); a third-party fetch provider you picked explicitly is left alone.
- **Fetch-provider takeover (0.12.0, host >= 0.2.1-rc.2)**: turning on `fetchTakeover` registers and pins `web.fetchProvider: union-search`, routing `web_fetch` through this plugin's retrieval stack — ALPN direct fetch plus the host-twin Markdown optimizer, conversion finished plugin-side (kind:text) so the host's truncate-before-convert pipeline (the "big page collapses to just a title" shape, upstream #161) can no longer mangle it; the SSRF address gate, charset decoding and redirect caps apply as well. Turning it off falls back to the free `http` provider; a leftover pin after uninstall/disable is cleaned by `node node_modules/dsh-union-search/bin/restore.js --apply`.
- **Browser upgrade tier (0.13.0, needs dsh-browser-cdp >= 1.15.0 in the same session)**: when `fetchTakeover` is on and a direct fetch hits a login wall (HTTP 401/403), an anti-bot challenge or a JS-rendered shell, the plugin calls browser-cdp's `browser-fetch` service over the cordis bus and re-fetches the rendered DOM from a background tab of the **logged-in agent browser**, then runs it through the same optimizer; results carry a "fetched via user browser (session cookies included)" note. ⚠️ `browserFetchTier` is off by default — fetching injection-driven URLs with your cookies is an identity-leak surface, so pair it with `browserFetchAllowHosts` (pin only the login-walled domains). Missing service or any browser-side error silently falls back to the direct-fetch shape.
- ⚠️ Note: `web_fetch` does not have SSRF protection; the agent could theoretically access internal network addresses. Use as needed.

#### Platform Search (`platform_search`)

Ask the agent to search specific platforms (e.g., *"Search GitHub for deepseek harness"*, *"Find related videos on Bilibili"*, or *"Discussions about dsh on V2EX"*). The `platform_search` tool supports:

| Platform | Purpose |
|---|---|
| `github` | GitHub repository search (public API, free, no key required) |
| `v2ex` | V2EX hot / relevant topics |
| `bilibili` | Bilibili video / content search (public API) |
| `reddit` | Reddit posts / discussions (public JSON API; may be blocked by Reddit anti-bot in some network environments) |
| `hn` | Hacker News tech community discussions (official Algolia API) |
| `stackoverflow` | Stack Overflow Q&A (official public Stack Exchange API) |
| `wikipedia` | Wikipedia articles (zh.wikipedia.org for Chinese; switches to en.wikipedia.org when `lang: en`) |
| `npm` | npm package search (registry official API) |
| `youtube` | YouTube video search (scrapes the results page `ytInitialData`, keyless) |
| `vimeo` | Vimeo video search (scrapes the search page's embedded data; falls back to web search `site:vimeo.com`, keyless) |

These rely on public endpoints or keyless scraping, with zero external dependencies and no API keys. `youtube` / `vimeo` must first be enabled in Settings → Platform search.

#### Video Search (`video_search`)

Ask the agent to find videos: *"find some videos about X"*, *"any tutorials for Y"*. `video_search` searches across the web:

| Source | Notes |
|---|---|
| `bing` | Bing Videos (scrapes the `vrhm` metadata on `bing.com/videos/search`, keyless) |
| `ddg` | DuckDuckGo Videos (vqd + `v.js`, keyless) |

Both sources are tried by default with mutual fallback, returning `url / title / snippet` (publisher, duration, etc.). **Keyless scraping — may break if the site changes its markup**; to search a specific site (YouTube / Vimeo / Bilibili) use `platform_search`.

#### Image Search (`image_search`)

Let the agent search images or reverse-search with an image through the DeepSeek official Search API. The underlying engine `deepseek-image` is **paid and explicit-selection-only** (requires `DEEPSEEK_API_KEY`, shares the key and billing family with `deepseek-tools` / `deepseek-official` — naming several in multi mode keeps only the first):

| Mode | Trigger | Required | Optional |
|---|---|---|---|
| Text-to-image `text_to_image` | `query` only | `query` (non-empty) | `maxResults` (default 10, tool clamps 1–20; engine cap 50) |
| Image-to-image `image_to_image` | `imageUrl` or `imageBase64` | `imageUrl` (http/https, ≤8192 chars, no credentials) **or** `imageBase64` (raw base64, no `data:` prefix, ≤32MiB decoded) — exactly one | `query` (refinement), `region`, `maxResults` |

- `region`: four numbers in `[0,1]` as `xMin,yMin,xMax,yMax` with `xMax > xMin` and `yMax > yMin`; image-to-image only, mapped to the API's `{x_min,y_min,x_max,y_max}`. Passing `region` to text-to-image is rejected.
- Returns `{provider: "deepseek-image", sources}`: each item carries page `url` plus optional `title` / `snippet` / `publishedAt` / `score` / `authority` and optional `image { url, thumbnailUrl, alt, originUrl }`. `image.url` is a **temporary display link valid for 7 days** (410 after expiry) — never persist it.
- Validation happens before any network call: missing key, empty query, both/neither url & base64, invalid URL, `data:` prefix, invalid base64, decoded >32MiB, out-of-range or inverted region all throw and **no fetch is issued**.
- Billing: same as text search — **$0.75 per 1,000 successful requests (≈ ¥0.005/call)**; only HTTP 200 with non-empty results is billed. **Explicit selection only**: never in the automatic fallback chain, `FREE_ENGINES`, the default fallback order, or `PREFERRED_SOURCES`. The default `image` slot chain stays `so360-image → baidu_image_browser` (cn) / `google_image_browser` (global) and does **not** include `deepseek-image` — only `advanced_search({engine:"deepseek-image"})` or `image_search` reaches it.
- `image_search` calls `searchDeepSeekImage` directly, so `advanced_search`'s `slot`/`network` selectors do not apply; when `disabledEngines` contains `deepseek-image` it rejects with an explicit disabled error.

```js
image_search({ query: "Great Wall at sunset" })
image_search({ imageUrl: "https://example.com/cat.jpg", query: "orange cat", region: "0,0,0.5,0.5" })
image_search({ imageBase64: "<raw base64>", maxResults: 5 })
```

### Local Engine Switcher (`tools/`)

The `tools/` directory includes a lightweight, zero-dependency switcher:

- **`启动搜索引擎切换器.cmd`** (Windows) — Double-click to launch a local Node server (`http://127.0.0.1:4789`) and automatically open the engine selector page in your browser.
- **`switch-engine.html`** — The selector UI: displays current engine status and allows one-click switching.
- **`server.mjs`** — The local backend service responsible for reading/writing `~/.dsh/profiles/web/cordis.patch.yml`.
- **`switch-engine.ps1`** — Headless PowerShell script: `powershell -File tools/switch-engine.ps1 -Engine bing`.

Restart `dsh web` after switching to apply changes.

> The settings card mounts into the official `plugins.row.config` component-row slot on the sidebar Plugins page (built into DSH), and configuration reads/writes go through the plugin's own bridge. **No `dsh-web-ui` dependency — the plugin can be used standalone.**

### Proxy Note (for Users in Mainland China)

Engines like DuckDuckGo may require a proxy. Since Node.js `fetch` does not use the system proxy by default, set the following environment variables for the dsh process (Node 24+):

```sh
export NODE_USE_ENV_PROXY=1
export HTTPS_PROXY=http://127.0.0.1:7897   # Your proxy address
export HTTP_PROXY=http://127.0.0.1:7897
```

Windows users: The desktop shortcut already includes this configuration (`set NODE_USE_ENV_PROXY=1&& set HTTPS_PROXY=...`).

### How It Works

- `lib/index.js`: Host side. Implements `WebSearchProvider` (`id` / `available()` / `search()`), unified engine routing + auto-fallback (paid engines first, free as fallback); parses `timeRange` (fixed tiers / relative values / absolute dates) and forwards it to each engine; declares its editable config as volatile fields on the `web-search-free` composition entry and ships its own settings page (`plugins.row.config`); provides the `/api/dsh-union-search-settings` read/write bridge + `raw-search` debug endpoint; registers the `free_search_test`, `platform_search`, `video_search`, `image_search`, `advanced_search`, and `multi_search` tools; dynamically injects the engine list into system prompts (auto-refreshes on settings change).
- `lib/client.js`: Browser side. React configuration card (engine select, key inputs, connectivity test, and Chinese/English toggle), mounted into the official `plugins.row.config` component-row slot on the sidebar Plugins page; registers the `/union-search-engine` popup switch command (`commandUi` popupSelect, the same mechanism as `/model`).
- `cordis.patch.yml`: Plugin loader configuration.

### License

MIT

## 代理与浏览器面板（0.23.0）

设置页新增「代理与浏览器」区块，把两层出口分开管理：

- **HTTP 层代理**（`httpsProxy`）—— 本进程 fetch 的 CONNECT 隧道，**改完立即生效**；
- **浏览器层代理**（`browserProxy`）—— 交给 Chrome 的 `--proxy-server`，**只在该槽浏览器冷启动时生效**；
- 两张 egress 表（HTTP 层 / 浏览器层）逐行 `直连/代理`；国内 8 家硬闸行**不可编辑**、显示「已硬闸直连」；
- **浏览器实例池**：每槽 key / pid / 端口 / proxy / 状态，无头槽可一键「打开浏览器窗口」人工过验证码；
- **探测**：一次同时打直连与代理，回四态（都通 / 只直连通 / 只代理通 / 都不通）。

两层为什么不合并成一个字段、`--proxy-server` 为什么只在冷启动生效、池服务怎么升级为有头——
全部写在 [dsh-browser-cdp 的《浏览器代理与实例池》](https://github.com/drscrewdriver/dsh-browser-cdp/blob/main/docs/proxy-egress-and-pool.md)。

## safeSearch 安全搜索过滤

- 全新配置项 `safeSearch`：`off`（引擎默认，不加参数）/ `moderate` / `strict`
- 作用于 Bing（adlt）、DuckDuckGo HTML（adlt）、DuckDuckGo Lite（adlt）
- 默认 `off`：不额外过滤，保持引擎自身默认行为；需要时在「设置 > 插件 > Union Search」切换

---

## 致谢 / Credits

本插件的前身是 [dsh-free-search](https://github.com/DDDMUC/dsh-free-search)（作者 [DDDMUC](https://github.com/DDDMUC)）。当前的 `dsh-union-search` 是在其代码基础上继续演进的结果：免费引擎骨架、引擎回退链、设置页与缓存等早期设计均源自该项目，后续新增了付费引擎接入、SearXNG 多实例、advance_fetch 等能力。

上游的 358 个提交（v0.2.0 ~ v0.9.11，含各 PR 的合并记录）已在本仓库的 git 历史中清理，改写后的历史自根提交「chore: 历史起点」起算，`v0.9.29` 及之后的标签保留。为免署名随历史一并丢失，以下名单是清理前从 git 历史中提取的作者统计（按被清理的 358 个提交计数）：

| git 署名 | 提交数 | 主要贡献 |
| --- | --- | --- |
| 暮迟 / 暮 / DDDMUC / DDDMUCe / mumucats | 313 | 上游主干维护 |
| qikairo7 / Leo | 18 | 百度 / Kimi / 阿里云中文引擎、uto 智能路由与 multi_search、research 工具与持久缓存（PR #59）、可编辑中英语言池（PR #58 pooling 半）、native web_fetch 质量链（PR #63）、引擎额度分档文档（PR #62）、设置卡改版 |
| repair | 6 | PR #52 合并、stale schemastery 可操作报错（#55） |
| HuanLinOTO | 4 | DSH 0.1.7-rc.1 宿主设置与插件页槽位适配（PR #41） |
| Soulize | 4 | 全局引擎控制与 multi-search 模式选择（PR #48） |
| 晓桀（kirito0000001） | 2 | `free_search_test` 输出 schema 补 engineUsed/note 声明（PR #65） |
| serply（googio@serply.io） | 2 | Serply Google SERP API 付费引擎（PR #52） |
| mouse-value-add | 2 | You.com 引擎 |
| gefsikatsinelou | 2 | SerpBase 谷歌自然结果引擎（#33） |
| dvchd | 2 | `/free-search-engine` 描述注册为函数，恢复 `/` 菜单 |
| xiaozulin（traveller1974） | 1 | deepseek-tools 引擎，native `POST /v1/tools/search`（PR #79） |
| georgeatparallel | 1 | Parallel MCP 响应体读取上限与 SSE 结果解析（PR #78） |
| lingdianshiren | 1 | SearXNG bearer token 鉴权 |

感谢以上全部作者。上游完整提交历史仍可在 [DDDMUC/dsh-free-search](https://github.com/DDDMUC/dsh-free-search) 查阅。

## TUI 终端面（dsh-tui）

dsh-tui 不加载插件的 client 半边（面板/卡片/设置页），也调不到插件自有 RPC；工具调用只显示一行摘要。人可读、人可操作的面只剩宿主斜杠命令。输出约定：单行 ≤100 字符、总行 ≤40、无 ANSI、两空格对齐；写操作默认 dry、加 `--yes` 才执行；`--json` 输出单行 JSON。

| 命令 | 作用 |
|---|---|
| `/ws engines` | 55 个引擎的 on/off 汇总（读 live config） |
| `/ws priority` | 回退优先级候选列表 |
| `/ws off <engine>` | 禁用某引擎（默认 dry，`--yes` 写设置节） |
| `/ws on <engine>` | 重新启用（默认 dry，`--yes`） |

命令由插件自己在宿主侧注册（`ctx.inject(['commands'], …)`）：命令服务缺席的老宿主线上不激活、不报错。

## 引擎标签矩阵（0.24.0）

设置页的引擎启用网格支持按四轴标签筛选（跨轴 AND、轴内 OR）与一键批量启用/禁用。标签真源在
`src/engines/tags.ts`（host/client 共用，已同步由 `test/engine-tags.test.mjs` 钉死），每条带
`evidence` 判定依据（captcha 档位来自历史真机实测，非自动探测）。轴语义：

- **browser**：`browser-free` = 借 dsh-browser-cdp 已登录浏览器访问 SERP（见下一节）；`no-browser` = 纯 HTTP/API 通路。
- **billing**：`free` = 免 key 公开可用；`freemium` = 注册送额度/匿名可用；`paid` = 必需 API key 按量计费。
- **network**：`cn` = 国内直连语义（与 `NEVER_PROXY*` 两张 egress 硬闸表逐字对拍）；`global` = 外网。
- **captcha**：机器人验证强度 `none/low/mid/high`（high = 需人工过一次验证码再用）。

| id | browser | billing | network | captcha |
|---|---|---|---|---|
| ddg | no-browser | free | global | mid |
| ddg-lite | no-browser | free | global | mid |
| bing | no-browser | free | cn | low |
| searxng | no-browser | free | global | low |
| anysearch | no-browser | free | global | none |
| exa | no-browser | freemium | global | none |
| tavily | no-browser | freemium | global | none |
| keenable | no-browser | freemium | global | none |
| firecrawl | no-browser | freemium | global | none |
| parallel | no-browser | freemium | global | none |
| perplexity | no-browser | paid | global | none |
| serpbase | no-browser | freemium | global | none |
| serply | no-browser | freemium | global | none |
| degoog | no-browser | free | global | none |
| brave_api | no-browser | freemium | global | none |
| serper | no-browser | freemium | global | none |
| outcrawl | no-browser | paid | global | none |
| google | no-browser | freemium | global | none |
| yandex_api | no-browser | paid | global | none |
| yuanbao | no-browser | paid | cn | none |
| specstream | no-browser | paid | global | none |
| tapline | no-browser | paid | global | none |
| tinyfish | no-browser | paid | global | none |
| jina | no-browser | freemium | global | none |
| wechat | no-browser | free | cn | high |
| toutiao | no-browser | free | cn | mid |
| agy | no-browser | free | global | none |
| deepseek-tools | no-browser | paid | cn | none |
| deepseek-image | no-browser | paid | cn | none |
| deepseek-official | no-browser | paid | cn | none |
| you | no-browser | freemium | global | none |
| baidu | no-browser | freemium | cn | high |
| kimi | no-browser | paid | cn | none |
| aliyun | no-browser | freemium | cn | none |
| doubao | no-browser | freemium | cn | none |
| zhihu_global | no-browser | paid | cn | none |
| zhihu_site | no-browser | paid | cn | none |
| zhipu | no-browser | paid | cn | none |
| bocha | no-browser | freemium | cn | none |
| metaso | no-browser | freemium | cn | none |
| openai | no-browser | paid | global | none |
| gemini | no-browser | paid | global | none |
| claude | no-browser | paid | global | none |
| grok | no-browser | paid | global | none |
| so360 | no-browser | free | cn | none |
| so360-baike | no-browser | free | cn | none |
| so360-image | no-browser | free | cn | none |
| so360-news | no-browser | free | cn | low |
| baidu_browser | browser-free | free | cn | low |
| so360_browser | browser-free | free | cn | mid |
| sogou_browser | browser-free | free | cn | high |
| yandex_browser | browser-free | free | global | high |
| mojeek_browser | browser-free | free | global | high |
| ecosia_browser | browser-free | free | global | high |
| brave_browser | browser-free | free | global | mid |

注：宿主 `FREE_ENGINES` 表（免 key 调度口径）不含 so360-baike/image/news 三个免 key 子档，
`billing=free` 标签以实际抓取链路为准，两者是包含关系（审计测试只钉 ⊆ 方向）。

## browser-free 依赖与门控（0.24.0）

7 个 `<engine>_browser` 引擎借 **dsh-browser-cdp**（≥1.15.0）的已登录浏览器访问搜索引擎再结构化，
因此有一条硬依赖：必须先安装、且处于启用态。

### 三层判定：只有 L1 参与门控

| 层 | 读什么 | 参与门控 | 不成立的含义 |
|---|---|---|---|
| **L1 运行时**（唯一权威） | `ctx.reflect.get("browser-fetch")` 带 `fetchRenderedHtml` + `internal/service` 推送 | **是** | cdp 未 provide / 未加载 / 不可见 |
| L2 安装 | `profile/node_modules/dsh-browser-cdp/package.json` 版本 | 否（只做文案） | 没装 |
| L3 启用 | `cordis.patch.yml` 该条 `disabled: true` | 否（只做文案） | 被停用 |

对外仍四态 `ready` / `installed-disabled` / `installed-not-loaded` / `not-installed`，
但 `state === "ready"` **当且仅当** L1 成立；`gateOpen = browserTierEnabled && serviceReady`。
判定链是 push 优先、轮询兜底：`internal/service` 事件（`global: true`）翻转，事件没到达时按
0/100/250/500/1000/2000/3000/4000/5000ms 递增重试（首个 ready 即停，**九次全败才 trip**）。

### 一条命令验活（离线，不要鉴权、不看日志）

重启宿主后：

```bash
node node_modules/dsh-union-search/bin/probe-browser-dep.mjs        # 退出码 0 = ready
node node_modules/dsh-union-search/bin/probe-browser-dep.mjs --json # 机器可读
# 装机三向核验（G1 起）：profile 钉版 / 仓库版本+sha / 装机版本+sha，任一不符即非 0 退出
node bin/verify-install.mjs          # 期望三行 PASS；FAIL 会打印可直接复制的修复命令
```

> `verify-install` 的存在理由：0.24.0 的现场故障里，「代码已修好」和「宿主加载的构建」是两件事
> —— profile 钉版对账把构建回退成旧版，日志一切正常。三向核验把这件事变成一条命令，
> 与 `test/version-sync.test.mjs`（源码四处同源）互补：一个管「发出去的版本一致」，
> 一个管「装到机器上的是那份」。

它只读三份落盘件，不联网、不读 `~/.dsh/logs`：

1. `$DSH_HOME/union-search/browser-dep.json` —— 本插件本次 boot 的判定（含 `serviceSource`
   `reflect`/`event`、`attemptMs`、`injectFired`、`mountAt`）；
2. `<egoStateDir>/activation.json` —— dsh-browser-cdp ≥1.21.5 的 provide 结局
   （`provideApi` / `provided[]` / `failed[]`；`egoStateDir` 在 Windows 上是
   `%LOCALAPPDATA%\ego-lite-linux`）；
3. `$DSH_HOME/union-search/deploy-receipt.json` —— 两包部署回执（sha256 + 版本串 + 标记串）。

退出码：`0` ready / `3` installed-not-loaded / `4` installed-disabled / `5` not-installed /
`6` 部署不一致或 `--expect` 不符 / `2` 无判定件。加 `--expect <state>` 可当预检断言用。

### 装机三向核验（钉版 / 发布后必跑）

宿按 profile 钉版对账安装，**「复制成功」不等于「部署生效」**——手工部署后它会静默换回旧版。
这条命令把「这次到底跑的哪份字节」变成一次退出码判定：

```bash
node node_modules/dsh-union-search/bin/verify-install.mjs   # 退出码 0 = pin == repo == installed 且 sha 一致
```

三行输出：`pin`（profile package.json 的依赖版本）、`repo`（仓库版本 + `lib/index.js` sha）、
`installed`（装机版本 + sha）。不一致时退出码 1 并打印修复命令（改 pin → 关宿主 →
`pnpm install --prefer-offline`）；找不到 profile / 仓库产物时退出码 2（环境错误，不与版本不一致混淆）。
`bin/deploy-lib.mjs` 也在复制前跑同一道闸：pin != 仓库版本直接 FAIL。

### 失败唯一归因（六环）

| 现象 | 结论 |
|---|---|
| 无 `browser-dep.json` | 本插件没进 apply（或落盘失败/不是已安装形态） |
| 无 `activation.json` | cdp 未加载（或不是 ≥1.21.5） |
| `activation.provided` 缺 `browser-fetch` 且 `failed` 有值 | cdp 的 provide 抛错 —— 只这一条该改 cdp |
| `injectFired=false` | 宿主没触发 inject（记版本，**不改判定链**） |
| `serviceReady=false` 但 cdp 已 provide | 看判定件的 `serviceSource`（reflect / event） |
| `serviceReady=true` 但 `gateOpen=false` | 总开关被关 / 曾 trip 落盘过 —— 手动重开 |
| 回执 sha256 与现盘不等 | 部署被覆盖（只更新了单包）—— 重跑 `bin/deploy-lib.mjs` |

### 部署与门控行为

1. **安装**：在 profile 目录 `pnpm add dsh-browser-cdp@latest` 后重启宿主；
2. **部署**（仓库侧）：`node bin/deploy-lib.mjs --pkg dsh-browser-cdp && node bin/deploy-lib.mjs --pkg union-search`
   —— 备份 → 复制 → sha256/版本串/标记串三向核对 → 写回执 → 失败自动回滚；
3. **启用**：设置页「Union Search」卡片顶部的 **browser-free 依赖块**实时显示四态——
   `就绪` / `已安装但被禁用`（去「插件」页启用，cordis.patch.yml 行级 `disabled: true`）/
   `已安装但未加载`（重启宿主）/ `未安装`；「重新检测」按钮免缓存重探**并顺带落盘**；
   块内还显示判定证据行（来源 / 落盘时刻 / inject 是否触发）；
4. **门控**：总开关 `browserTierEnabled` 默认开，但启动判定九次全败才**一次性自动关闭**
   （写回配置 + 日志）；依赖恢复后**不会自动复活**，需回设置页手动重新打开。开关关闭期间
   整族浏览器档不进 auto 链/回退链，点名会直接报 `browser tier is off: dsh-browser-cdp is <state>`，
   「测试全部引擎」对浏览器档返回 skipped 不真跑。
