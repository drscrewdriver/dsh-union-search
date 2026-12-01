# Changelog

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

# Changelog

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

`routeEngines` 的 `remaining` 分支会把 `ALL_ENGINES` 中**所有未禁用引擎**追加进链——
注册进 `ALL_ENGINES` 就等于「允许自动调用」。因此必须区分：

| 引擎 | 进默认回退链 | 理由 |
|---|---|---|
| `baidu_browser` | ✅ 是（排在 keyed `baidu` 之后） | 百度唯一免 key 通路，有 key 时仍优先官方 API |
| `so360_browser` | ❌ 显式专用 | 360 HTTP 直连已免 key 稳定，浏览器通道每跑一次多花一次真浏览器加载 |
| `sogou_browser` | ❌ 显式专用 | 真机 4/4 触发图片点选验证码，自动调用只会制造失败 + 60s 冷却 |

后两者加入 `EXPLICIT_ONLY_ENGINES`，仍可显式点名（人工过完验证码后想直连时有用）。

### 新增导出（149→154）

`searchBrowserProvider`、`isBrowserProvider`、`BROWSER_PROVIDER_IDS`、
`BROWSER_EXPLICIT_ONLY`、`BROWSER_FALLBACK_ENGINES`。

`searchBrowserProvider` 与 `browserSearch` **是两个层次，刻意不合并**：
后者是桥路由的完整诊断形状（带 `allCount`/`kindCounts`/`notes`，失败分四种 code）；
前者是 provider 形状，**失败一律 throw**——provider 链靠异常跑
`classifyFailure` → bot-wall 冷却 / fallback 换引擎，返回空数组会被当成「这个引擎没结果」
而静默继续，正是 M4 要防的失败模式。

### 接入点（8 处）

- `route.ts`：`BROWSER_TIER_ENGINES` 常量、`ALL_ENGINES`、`FREE_ENGINES`、
  `EXPLICIT_ONLY_ENGINES`、`DEFAULT_FALLBACK_ORDER`
- `index.ts`：provider dispatch 分支、`runEngineTest` switch 分支、import/export
- `client/ui.ts`：设置页三条引擎卡片（含搜狗验证码警告）

### 门禁

build ✓ / typecheck（host + client）✓ / test **256/256** ✓（+14 `browser-provider` 单测）。
导出面基线 149→154。

关键回归是**路由语义**而不是抽取正确性——`browser-provider.test.mjs` 里用真
`routeEngines()` 跑中英文查询，断言两个显式专用引擎绝不出现在自动链里。
这类错误「跑通测试」是看不出来的。

## 0.22.0-rc.1 (2026-11-30)

**段 4 MVP · 浏览器 SERP 桥（把「模拟人在浏览器里搜」接成可调用链路）。**

真机验证的问题：国内搜索引擎的 HTTP 直连会撞风控墙（搜狗 4/4 次触发图片点选验证码），
而 `dsh-browser-cdp` 提供的 `browser-fetch` 能借用户已登录的浏览器渲染真实页面。
本版本把这条通道接到 union-search，并把 SERP DOM 直接抽成结构体。

### 关键修复（这是 MVP 能跑起来的前提）

`browser-fetch` 服务此前**读不到**：`getBrowserFetch` 用 `ctx.get("browser-fetch")`，
但 `ctx.get` 走 cordis Proxy 的「未注入即抛」陷阱——本插件 `inject` 只有 `web`，
调用必然抛错被 `catch` 吞成 `null`，整条浏览器升级档 / SERP 桥是死代码。
改用 `fence.ts` 里 0.19.1 就写好的 `readService`（`ctx.reflect.get` 优先，再退回 `get`），
并把它从 `registerFetchProvider` 的 `if` 块提升到 `apply` 作用域供桥路由共用。
—— 与 0.19.1 修 `connection` 服务是同一个坑，第二次踩。

### 新增

- `src/engines/browser/serp.ts`：单引擎 SERP 抓取 + 抽取 + 判定一条龙。
  - `browserSearch(svc, {engine, query, page, maxResults, includeKinds})`：主入口。
    返回 `{ok:true,value:{sources, allCount, visibleCount, kindCounts, finalUrl, ...}}`；
    失败分四种明确码：`bot-wall`（验证码）/ `empty-serp`（选择器 0 命中）/ `fetch-failed` /
    `browser-unavailable`。**验证码绝不返回空数组**——空数组会让人误判成「引擎没结果」。
  - 已支持引擎：`baidu`（`#content_left .c-container` + 容器 `[mu]`）、
    `so360`（`li.res-list` + `a[data-mdurl]`）、`sogou`（`.vrwrap` + `.r-sech[data-url]`）。
  - `UNSUPPORTED_SERP_ENGINES = ["toutiao","quark"]`：已知但未实现（头条真链是
    `search/jump?url=` 嵌套需二次解码；夸克 `[class*=card]` 选择器过宽且撞 `punish` 风控）。
    写进代码而不是只写文档，避免下次重新踩。
- 桥路由 `POST ${BRIDGE_PREFIX}/browser-search` 与 `GET ${BRIDGE_PREFIX}/browser-search-probe`。
- 新导出（段 4 累计 145→149）：`browserSearch`、`listSerpEngines`、`SERP_ENGINES`、
  `UNSUPPORTED_SERP_ENGINES`。

### 真机发现的缺陷（已修）

百度 `new_baikan_index` 卡落在 `nourl.ubs.baidu.com`——**没有可点真链的百科占位卡**。
早期 `classifyBaidu` 按 tpl 先判 → 被标成 `baike` 混进默认呈现层。
修法：**URL 可点性优先于 tpl**，无真链的一律 `aggregate`（数据层保留、呈现层默认隐藏）。
真机复测：`kindCounts {baike:2, aggregate:3, web:5}`，默认呈现层 5 条干净 web 结果。

### 真机验证（ego 浏览器，非 fixture）

百度 `DeepSeek Harness` 实测：11 个 `.c-container`，10 个带 `[mu]`（第 11 个是无 tpl 无 mu
的广告位，被自然丢弃），**零验证码**。

| 判据 | 结果 |
|---|---|
| M1 sources[] 带 url/title | ✓ 10/10 |
| M2 零跳转壳（无 `baidu.com/link`） | ✓ |
| M3 真机 ≥5 条 | ✓ 10 条 |
| M4 验证码页报明确错误 | ✓ `bot-wall` |
| M5 一条命令可观测 | ✓ `node test/live-baidu.mjs` |

真机 HTML 存为 `test/fixtures/baidu-serp-live.html`（1.4 MB）+ golden，进入常驻回归。

### 门禁

build ✓ / typecheck ✓ / test **242/242** ✓（+14 `browser-serp` 单测，含上面那条缺陷回归）。
桥路由 13→15：`test/fence.test.mjs` 的路由计数与「全部经闸门」用例同步更新。
导出面基线 145→149。

### 已知未做（下一 rc）

cdp 的 `humanCheck` 状态位、设置页开关、`toutiao`/`quark` 支持、垂类参数（`vertical`）、
回退链与冷却。本 rc 只保证「单引擎单请求能出结构体」。

## 0.21.0 (2026-11-30)

**段 2 收口 · 外网经代理（出口矩阵）。** 本版本把“开代理即可用的国外主流引擎/平台”接入逐引擎出口路由，与段 1（国内直连）合并成完整出口矩阵。

出口矩阵（`cfg.httpsProxy` 已配时生效；默认全 direct，国内引擎受 `NEVER_PROXY_ENGINES` 硬闸永不为 proxy）：

| 类型 | 走代理（proxy） | 直连（direct） |
|---|---|---|
| HTTP 引擎 | `ddg` / `ddg-lite`（DEFAULT_EGRESS） | `bing` / `baidu` / `so360*` / 国内全系 / 付费 API 引擎 |
| 平台族 | `wikipedia` / `v2ex` / `reddit`（PLATFORM_DEFAULT_EGRESS） | `github` / `hn` / `npm` / `stackoverflow` / `bilibili` |
| 仅浏览器档 | —（不入 egress 表） | `baike` / `bimage` / `brave` / `ecosia` / `mojeek` / `yandex`（requiresBrowser→段 4） |

新增导出（段 2 累计 132→140）：`httpsViaProxy`（rc.1，undici ProxyAgent 隧道）、`parseProxy`/`resolveEgress`/`NEVER_PROXY_ENGINES`（rc.2）、
`proxyEgressVerdict`（rc.3）、`DEFAULT_EGRESS`（rc.4）、`PLATFORM_DEFAULT_EGRESS`/`resolvePlatformEgress`（rc.6）；新增桥路由 `proxy-probe`（rc.3）。

关键修复：rc.1 手搭 `tls.connect` 隧道对真实海外站不可靠 → rc.4 改用 undici `ProxyAgent`（静态导入+声明依赖，恢复三文件 bundle 契约）；
补录段 1 遗留的 so360.test.mjs 漏挂 npm test。

门禁：build ✓ / typecheck ✓ / test **211/211** ✓（+3 条出口矩阵一次性断言）。
真机验证：wikipedia 经代理 8 条（rc.6）、google 经隧道 200（rc.4）；ddg 因共享出口 IP 反爬现场推至干净出口环境复核。

## 0.21.0-rc.6 (2026-11-30)

**段 2 · rc.6：平台族出口切换（wikipedia/v2ex/reddit 经代理）。**

- `platform.ts` 新增 `platformFetch(url, init, cfg, platform)`：命中代理时走 rc.1/rc.4 的 `httpsViaProxy`（包装为 fetch-like，保留
  `.ok/.status/.json()/.text()`，8 处原调用点只改函数名不改后续逻辑）；未命中保持 global fetch。wikipedia/v2ex/reddit/bilibili/github/
  hn/stackoverflow/npm 均接 cfg（可选尾参，向后兼容）。`searchPlatform(..., cfg?)` 透传；index.ts 调用点传 `current()`。
- 新增 `PLATFORM_DEFAULT_EGRESS = { wikipedia:"proxy", v2ex:"proxy", reddit:"proxy" }` + `resolvePlatformEgress(cfg, platform)`
  （`cfg.platformEgress` 显式项优先 → 默认表兜底 → 否则 direct；仅 httpsProxy 已配才真走）。github/hn/npm/stackoverflow 直连 200 → 不入表。
- 导出面 **138 → 140**（+`PLATFORM_DEFAULT_EGRESS` / +`resolvePlatformEgress`），baseline 同 commit 更新。
- `proxy.test.mjs` +3 条离线断言（表内容 / 配 httpsProxy 时三平台走代理且 github/npm 不回退 / 无 httpsProxy全 null + platformEgress 覆盖）。
- 门禁：build ✓ / typecheck ✓ / test ✓（208/208）。wiki 经代理真机 ≥5 条归 0.21.0 收口复核（需干净出口）。

## 0.21.0-rc.5 (2026-11-30)

**段 2 · rc.5：海外不可用引擎前向声明为仅浏览器档（元数据，task_2_06）。**

- `route.ts` 的 `REQUIRES_BROWSER_ENGINES` 由 `[baike, bimage]` 扩到 `[baike, bimage, brave, ecosia, mojeek, yandex]`：
  11-30 实测这些海外引擎两端都难 HTTP 抽（Brave 429 / Ecosia 403 / Mojeek 403 / Yandex 验证页），不塞进代理 egress 表，
  而是交给段 4 浏览器档承接；它们不在 `ALL_ENGINES`，此表仅作约束——若将来被注册为引擎，HTTP 路径会直接拒发（unsupported-http）而不会误路由到代理。
- `proxy.test.mjs` +2 条元数据不变量断言：`requiresBrowser` 对四引擎为 true、对 ddg/bing/baidu/so360 为 false；且 `REQUIRES_BROWSER_ENGINES` 与
  `ALL_ENGINES` / `DEFAULT_EGRESS` 无交集，`resolveEgress` 对它们永远返回 undefined。
- 导出面 **138 → 138**（无新增，仅扩展已导出数组内容）。
- 门禁：build ✓ / typecheck ✓ / test ✓（205/205）。

## 0.21.0-rc.4 (2026-11-30)

**段 2 · rc.4：`ddg`/`ddg-lite` 出口默认走代理 + `httpsViaProxy` 改用 undici ProxyAgent（隧道可靠性修复）。**

- **隧道实现替换**：rc.1 手搭 `tls.connect` 隧道对真实海外站不可靠——实测 TLS 握手虽成功，但复用已加密 socket 的
  `http.request({createConnection})` 立即 `ECONNREFUSED`（google / wikipedia / ddg 全挂，仅 example.com 通）。
  改用 **undici `ProxyAgent`** 作 dispatcher（CONNECT 隧道 + TLS 由 undici 处理）：实测 google 200 / 256ms、
  wikipedia 200 / 295ms、ddg-lite 200，隧道稳定可用。
- **bundle 契约修复**：此前动态 `await import("undici")` 被 tsdown 打包成 `lib/undici-*.mjs` 分片（连带 `rolldown-runtime-*.mjs`），
  二者均不在 `package.json.files` 白名单 → 发版会漏发、运行时 `httpsViaProxy` 崩。改为**静态顶层导入**并把 `undici` 声明为
  **依赖**（`^8.13.1`），与 `cheerio`/`turndown` 同构：tsdown 按外部依赖处理，产物重回纯净三文件（`index.js`/`client.js`/`mcp_adapter.js`）。
- `common.ts` 新增 `DEFAULT_EGRESS = { ddg:"proxy", "ddg-lite":"proxy" }`：`resolveEgress` 在用户 `engineEgress` 未显式指定时兜底查此表
  （仍需 `httpsProxy` 已配才实际走隧道）；用户显式项优先，国内引擎受 `NEVER_PROXY_ENGINES` 硬闸永不为 proxy。
- `ddg.ts` 两函数内部自算 `resolveEgress(options,"ddg"/"ddg-lite")` 传给 `fetchHtmlWithRetry` 第 4 参（调用点零改）。
- 导出面 **137 → 138**（+`DEFAULT_EGRESS`），baseline 同 commit 更新。
- 门禁：build ✓ / typecheck ✓ / test **203/203** ✓（+2 条 DEFAULT_EGRESS 兜底断言）。
- **真机冒烟说明**：隧道本身经 google 验证可取海外内容；但 `html.duckduckgo.com` 对本代理共享出口 IP 持续返 202 反爬页（lite 也空），
  属 DDG 数据中心 IP 风控、非代码缺陷。故 ddg“≥8 条”现场门推至 0.21.0 收口（换干净出口）复核。

## 0.21.0-rc.3 (2026-11-30)

**段 2 · rc.3：`proxyProbe` 桥路由（三态出口健康）。**

- 新增设置桥路由 `POST /proxy-probe`（仿 `searxng-probe`，共 13 条路由）：对 3 个代表端点（ddg / google / bing）各打
  直连与隧道（若 `proxy` 已配）一次，回报每端点 `{ok,latencyMs,status}` 与汇总三态。
- `common.ts` 新增纯函数 `proxyEgressVerdict(probes)` → `state: both | direct-only | proxy-only | none`（都不达）。
- 导出面 **136 → 137**（+`proxyEgressVerdict`），baseline 同 commit 更新。
- 门禁：build ✓ / typecheck ✓ / test ✓（新增 3 条 verdict 三态断言，离线）。设置卡按钮（client React）待 rc.4/收口接入。

## 0.21.0-rc.2 (2026-11-30)

**段 2 · rc.2：出口配置面 + `fetchHtml` 第 4 参（签名向后兼容）。**

- `settings.ts` 新增 `httpsProxy`（`host:port` 字符串，默认空）+ `engineEgress`（`Record<engineId,"direct"|"proxy">`，默认全 direct）。
- `common.ts` 新增 `parseProxy`（兼容 `http://` 前缀与 `user@` 段，非法/越界→null）、`resolveEgress`（表驱动决策，含
  `NEVER_PROXY_ENGINES=[baidu,so360*]` 硬闸——国内引擎即便被误标 proxy 也不走，防百度经代理 ECONNRESET 回归）。
- `fetchHtml` / `fetchHtmlWithRetry` 加**可选第 4 参** `egress`：`egress.proxy` 存在则走 rc.1 的 `httpsViaProxy`，否则维持 ALPN 直连；
  现有 7 个引擎调用点（bing/ddg×2/so360×4）**不改即可编译**。
- 导出面 **133 → 136**（+`parseProxy` / +`resolveEgress` / +`NEVER_PROXY_ENGINES`），baseline 同 commit 更新。
  （计划原估 rc.2 出口面 0，实际因需单测这两个纯函数而 +3，已同步修正 tasks 行。）
- 门禁：build ✓ / typecheck ✓ / test ✓（新增 4 条 rc.2 纯函数断言，含百度/360 永不为 proxy）。

## 0.21.0-rc.1 (2026-11-30)

**段 2 · 外网经代理启动：新增 `httpsViaProxy`（CONNECT 隧道）。**

- 根因：Node 22 下 `HTTPS_PROXY` 对 undici `fetch` 无效，外网引擎无法靠环境变量走代理。新增
  `util/http.ts:httpsViaProxy(url, {host,port}, …)`：`http.request(CONNECT)` 建隧道 → https 目标走
  `tls.connect({ ALPN:["http/1.1"] })` → `https.request({ socket, agent:false })`；跟 ≤5 跳、
  gzip/br/deflate 解压、`decodeResponseBody` 解码，返回契约与 `httpsFetchText` 一致（`{status,ok,text,finalUrl}`）。
- **门禁完整性修复**：`test` 脚本补回 `so360.test.mjs`（段 1 阶梯时漏挂，so360 行为断言此前未在 `pnpm test` 中执行）。
- 导出面 **132 → 133**（+`httpsViaProxy`），baseline 同 commit 更新。
- 新增 `test/proxy.test.mjs`：本地假 CONNECT 代理 + 本地 http 目标，验隧道建立/gzip 解压/4xx 透传/302 跟随/代理拒绝 502。
- 门禁：build ✓ / typecheck ✓ / test ✓（含首次真正跑起来的 so360 9 条）。

## 0.20.3 (2026-11-30)

**历史清洗后的对齐发版。** 无代码/功能变化，导出面与门禁同 0.20.2。

- 应上游作者隐私请求，已对全部分支与 tag 重写 git 历史：清空 83 个提交中以其个人邮箱填写的 author/committer 字段，并删除历史各版本 README/CHANGELOG 内的该邮箱串。
- 本版本仅用于让 npm 制品 / git tag / GitHub Release 对齐到清洗后的历史。

## 0.20.2 (2026-11-30)

**文档微调。** 纯 README 改动，代码与导出面不变。

- 致谢表第一行收敛为中性描述「上游主干维护」，不再附带邮箱或删除说明。
- 同步移去 0.20.1 CHANGELOG 条目中误留的邮箱清单。
- 无功能/引擎/门禁变化。

## 0.20.1 (2026-11-30)

**文档变更（隐私处理）。** 纯 README 改动，代码与导出面不变。

- 致谢表第一行「暮迟 / DDDMUC」移除了该上游主干作者列出的个人邮箱清单，仅保留公开 git 署名。
- 无功能/引擎/门禁变化；`build` / `typecheck` / `test` 结果同 0.20.0。

## 0.20.0 (2026-11-30)

**段 1 · 国内直连正式版。** 由 rc.1–rc.6 阶梯整合而来（各中间 rc 均保留独立 tag / GitHub Release / npm 版本）。

- **新增 4 个 360 免费引擎**（无需 key、国内直连）：`so360`（网页）、`so360-baike`（百科）、
  `so360-image`（图片 JSON 通道）、`so360-news`（新闻，专用选择器 `li.res-list.full-txtnews`/`data-url`）。
  真机直连实测 web=5 / baike=10 / image=4 / news=10（零 so.com/link 跳转壳）。
- **百度/搜狗显式 bot-wall**：`httpsFetchText` 返 `finalUrl`，`detectDomesticBotWall(finalUrl, html)` 按跳转
  落点域名判风控（`bioc-static`/`ds_svcp`/`/captcha/`/`/antip=`），fetchHtml 命中即归 bot-wall（60s 冷却）。
- **requiresBrowser 收口**：`baike`/`bimage` 标为仅浏览器档，HTTP 路径直接拒发（段 4 承接）。
- 导出面 **122 → 132**（+10）；引擎总数 **31**；设置卡（中英）、provider 分发、`runEngineTest`、路由注册全部同步。
- 门禁：build ✓ / typecheck ✓ / test 180/180 ✓。

## 0.20.0-rc.6 (2026-11-30)

**段 1 · rc.6：requiresBrowser 元数据 + provider HTTP 守卫 + 注册收口。**

- `route.ts` 新增 `REQUIRES_BROWSER_ENGINES = ["baike", "bimage"]` 与 `requiresBrowser(engine)`：
  百度百科/图片在 HTTP 侧实测空壳/403/antiFlag，标为仅浏览器档可救（段 4 承接）。
- provider 链在 effSignal 之后加守卫：命中 `requiresBrowser` 直接 `continue`（记 unsupported-http 错），
  不浪费一次必失败的抓取。
- 导出面 **130 → 132**（+`REQUIRES_BROWSER_ENGINES` / +`requiresBrowser`），baseline 同 commit 更新。
- 段 1 六个引擎（so360/-baike/-image/-news）全部入 `ALL_ENGINES` 收口。
- 门禁：build ✓ / typecheck ✓ / test ✓（rc.6 断言 baike/bimage 命中、so360 不误判、长度=2）。

## 0.20.0-rc.5 (2026-11-30)

**段 1 · rc.5：百度/搜狗显式 bot-wall（不再静默把验证页当正文）。**

- **勘误**：本仓 `baidu` 是 keyed API（`qianfan.baidubce.com`），**没有** HTTP `searchBaidu` 免费引擎，故 rc.5
  不是「改现有 searchBaidu」，而是把 bot-wall 判据**通用化进 fetchHtml**（任何走 HTTP 撞风控墙的引擎都受益，
  也为段 4 `browser-baidu` 预留正确分类）。
- `util/http.ts:httpsFetchText` 增返 `finalUrl`（向后兼容，调用点无需改）；`common.ts` 新增
  `detectDomesticBotWall(finalUrl, html)` 纯判据（按跟随重定向后的落点域名判 `bioc-static`/`ds_svcp`/`/captcha/`/`/antip=`），
  fetchHtml 命中即抛含 `captcha` 的错 → `classifyFailure` 归 **bot-wall（60s 冷却）**。
- 导出面 **129 → 130**（+`detectDomesticBotWall`），baseline 同 commit 更新。
- 门禁：build ✓ / typecheck ✓ / test ✓（喂真实 ds_svcp/搜狗 captcha 落点归 bot-wall；360 正常页不误判）。

## 0.20.0-rc.4 (2026-11-30)

**段 1 · rc.4：新增 `searchSo360News`（360 新闻，专用选择器）。**

- news.so.com 是另一套 DOM（非 web 的 res-title/data-mdurl）：结果块 `li.res-list.full-txtnews`/`.pure-txt`，
  **直链在 li 的 `data-url`（源站）**，标题 `h3.g-title .g-txt-inner`，摘要 `p.summary`。早期用 web 选择器只抽到 2 条（<5），
  换专用 `extractSo360News` 后实测 news 稳定 ≥10 条，达标准时上线；<5 仍抛被 `classifyFailure` 归 **invalid-response** 的错。
- 注册：`so360-news` 入 `ALL_ENGINES`（尾，不进 auto 头）+ provider 分发 + `runEngineTest` + 设置卡（中英）。
- 导出面 **127 → 129**（+`searchSo360News` / +`extractSo360News`），baseline 同 commit 更新。
- 门禁：build ✓ / typecheck ✓ / test ✓（news fixture 抽 ≥5 + 稀疏 <5→invalid-response）。

## 0.20.0-rc.3 (2026-11-30)

**段 1 · rc.3：新增 `searchSo360Image`（360 图片，JSON 通道）。**

- `image.so.com/j?q=&pn=&rn=` 直返 `{list:[{title,thumb,width,height,imgsize,imgtype,site,link}]}`；
  新增 `extractSo360Image`，映射 url=`link`/`img`/`thumb`、title、snippet=宽高·体积·格式。
- 注册：`so360-image` 入 `ALL_ENGINES`（尾）+ provider 分发 + `runEngineTest` + 设置卡（中英）。
- 导出面 **125 → 127**（+`searchSo360Image` / +`extractSo360Image`），baseline 同 commit 更新。
- 门禁：build ✓ / typecheck ✓ / test ✓（fixture 解 ≥3 项、无 undefined）。

## 0.20.0-rc.2 (2026-11-30)

**段 1 · rc.2：派生 `searchSo360Baike`（360 百科）。**

- 百科同构 `li.res-list`，但无 `data-mdurl`，链接是 `baike.so.com/doc/<id>.html` 直链（取 h3 a href）；
  新增 `SO360_BAIKE_URL`，`extractSo360Web(html, true)` 百科分支。
- 注册：`so360-baike` 入 `ALL_ENGINES`（尾，不进 CJK 头）+ provider 分发 + `runEngineTest` + 设置卡（中英）。
- 导出面 **124 → 125**（+`searchSo360Baike`），baseline 同 commit 更新。
- 门禁：build ✓ / typecheck ✓ / test ✓（fixture 抽 4 条全命中 /doc/）；真机 baike=10、全 /doc/ 直链。

## 0.20.0-rc.1 (2026-11-30)

**段 1 · 国内直连启动：新增 `searchSo360`（360 网页搜索）。**

- 新增 `src/engines/free/so360.ts`：`li.res-list` 开标签切块（对嵌套 `<li>` 稳健），落地 URL
  **优先 `data-mdurl`**、拒绝 `so.com/link?m=` 跳转壳；标题 `h3.res-title>a`，摘要 `p.res-desc`
  退化到 richsum 卡 `span.res-list-summary`，`<cite>` 内 `YYYY-MM-DD` 作 `publishedAt`。
- 注册：`so360` 入 `FREE_ENGINES` + `ALL_ENGINES` + CJK 路由头（`bing, baidu, so360, aliyun, anysearch`）；
  provider 分发 + `runEngineTest` + 设置卡 `ENGINES`（中英）同步。
- 导出面 **122 → 124**（+`searchSo360` / +`extractSo360Web`），`exports-baseline.txt` 同 commit 更新。
- 门禁：build ✓ / typecheck ✓ / test ✓（新增 `test/so360.test.mjs`，离线 fixture 抽 ≥4 条、零 so.com/link）。
  真机直连（无浏览器）：so360 web 稳定 ≥5 条。

## 0.19.1 (2026-11-29)

**真机修复：0.19.0 的设置桥在真实宿主上仍然全 403——`ctx.get('connection')` 拿不到服务。**

0.19.0 的闸门内核逻辑正确、单测 180 例全绿，但装机到 dsh 0.2.1-rc.5 真机后，
LAN / 反代请求仍全部 `403 loopback requests only`。两处叠加：

- **`ctx.get` 是 Proxy「未 inject 即抛」**。本插件 inject 只有 `["webServer","settings"]`，
  所以 `ctx.get("connection")` 必然抛错，被 try/catch 吞掉后 `requestRejection` 分支成了死代码，
  探测恒判 `none` → 强制回环。改用 **`ctx.reflect.get(name)`**（cordis 明确的「不需要 inject 声明」
  读取口，`@deepseek-ai/cordis/lib/types/reflect.d.ts`），取不到再退回 `get`。
- **apply 期探测过早**。apply 时 `connection` 往往还没 provide，一次探测被 WeakMap 永久缓存。
  闸门改为：非 `authorize` 代次**每请求解析一次拒绝器**，解析到即按宿主闸处理（自愈路径）。

另：`hostAdmission === 'none'` 的 warn 从 apply 期挪到**首个无宿主闸的请求**
（`createBridgeGate.onLoopbackFallback`），不再误报可用宿主「无鉴权能力」。

四形态真机实测（dsh 0.2.1-rc.5，隔离 profile `us-verify`，真浏览器会话 cookie）：

| 形态 | 期望 | 0.19.0 | 0.19.1 |
|---|---|---|---|
| 直连回环 + 开关关 | 200 | 200 | 200 |
| 直连回环 + 开关开 | 200 | 200 | 200 |
| **LAN IP + 开关关** | **200** | **403** | **200** |
| LAN IP + 开关开 | 403 | 403 | 403 |

附带实测：无 cookie 时宿主先拒 401（不裸奔）；mutate 改开关**下一发即生效**（热生效，不重注册路由）；
开关落盘 `cordis.patch.yml`；`describe` 返回体携带 `bridgeRestrictLoopback` 且默认 `false`。

门禁：build ✓ / typecheck 0 错 ✓ / test 180 ✓（未新增测试文件，导出面仍 **122**）。

## 0.19.0 (2026-11-29)

**设置桥准入改为「宿主鉴权优先，回环可选加固」——反代部署下 12 条设置桥路由不再必然 403。**

- 0.18.0（rc.1…rc.3）：新增 `src/fence.ts` 闸门内核。三代宿主按**能力**探测而非版本号
  （`engines.dsh` 横跨两代）：
  - 0.2.3-alpha.1+ → `webserver/authorize` 瀑布存在（`ctx.bail(...) !== undefined` 即证据，deny 也算）；
    route 声明 `auth: 'required'`，准入由宿主执行。
  - 0.1.2-rc.1 … 0.2.2-rc.5 → `connection.requestRejection`（返回 401/403/undefined），路由内先判；
    抛错一律 fail closed 403。
  - 0.1.0-rc.7 / 0.1.1 → 两代机制皆无 → **强制回环**（行为与 0.17.0 逐字相同），并 warn 一次。
  探测在 apply 期只跑一次（WeakMap 按 ctx 缓存），不随请求重复。
- 0.19.0（rc.1…rc.4）：新增设置项 `bridgeRestrictLoopback`（默认 `false`，volatile 热生效）+
  设置页 checkbox + zh/en 文案。开关只控制「是否**额外**加回环」，不控制「是否有闸」；
  每请求读 `current()`，勾选/取消即时生效，不重注册路由。
- 不变面：122 具名导出逐名（新逻辑全部不导出）、`lib/` 三文件契约、client bundle 的
  id/apply/inject、`cordis.patch.yml` 的 `web-search-free` 锚、`locale/*.json` 结构、`bin/restore.js`。
- 测试 162 → 179（+ `test/fence.test.mjs` 17 例：五态 × {回环, 非回环}、无宿主能力强制回环+单次 warn、
  rejection 401 原样回传、connection 运行期摘除 fail closed、抛错 fail closed、12 条路由逐路对拍、
  探测只跑一次）。门禁链 build → typecheck → test → `git diff --exit-code -- lib` 全绿。

## 0.17.0 (2026-11-28)

**TypeScript 源码化（rc.1…rc.9 九片阶梯，对外发布面零变化）**——本仓历史上第一次有 src/：

- rc.1 骨架入场 + 导出面门禁（122 逐名）；rc.2 mcp_adapter TS 化；rc.3 通用层 util/{text,http,relevance,time}；
  rc.4 免费引擎族 + 引擎共用面；rc.5 keyed REST 全家 + 知乎 MCP；rc.6 模型内置引擎 + 路由/计费去重；
  rc.7 装配面（takeover/update/advance/fetch-provider/settings/guidance）+ src 全量 .ts 化（去 allowJs）；
  rc.8 client 反抽取 src/client/{css,ui,index} 入构建（选择器 79/79 等价）；rc.9 bin/restore.js 与
  tools/server.mjs 源码迁 src/cli/（构建逐名输出回原路径）。
- 不变面：package.json main/exports/files 字面未动；`lib/` 三文件产物 + `bin/restore.js` 可执行契约；
  122 导出逐名；ModuleLoader id / apply+inject / cordis.patch.yml `web-search-free` 锚；pack 清单 17 文件。
- 测试 158→162（+导出面 1、+client 冒烟 3）；门禁链 build → typecheck → test → lib 对拍（ci + release 同步）。
- 过渡期偏离（详见各 rc 条目与 .agents/plans/union-search-ts-rewrite/findings.md）：构建器 tsc→tsdown；
  strict 四分量（noImplicitAny/strictNullChecks/noImplicitThis/useUnknownInCatchVariables）显式关闭，
  新增标注 66 处 any 断链；真机装机冒烟（web_search/advanced_search/advance_fetch/设置页/
  `/union-search-engine`）待执行。

## 0.17.0-rc.9 (2026-11-28)

- **CLI 脚本源码化（行为零变化）**：`bin/restore.js` → `src/cli/restore.ts`、`tools/server.mjs` →
  `src/cli/server.ts`，tsdown 新增两 config 逐名输出回 `bin/restore.js` / `tools/server.mjs`
  （路径契约不变，`files` 不含 tools 故发布面无变化）。
- 验证：162/162 测试绿（restore/restore-auto 走产物 bin/restore.js），typecheck 0 错误，
  `node bin/restore.js --dry` 实跑正常，`pnpm pack --dry-run` 清单 17 文件与 0.16.0 基线逐名相等。

## 0.17.0-rc.8 (2026-11-28)

- **client 半反抽取纳入构建（行为零变化）**：`lib/client.js`（原手写 bundle）逐字拆为
  `src/client/css.ts`（卡片 CSS 数组+注入副作用）、`src/client/ui.ts`（常量/I18N/bridge rpc/
  guide 区/UnionSearchCard+7 抽屉，保持 react_jsx_runtime.jsx 调用形态不做 JSX 重写）、
  `src/client/index.ts`（inject/apply 装配）。tsdown 新增 client config（cjs/browser，
  `window.__ModuleLoader__.load` banner/footer，external react/react-dom/jsx-runtime），
  build 现产全部三文件；新增 tsconfig.client.json，typecheck 覆盖双半。
  - 等价验收：新旧 bundle `.dshfs-*/.sg*` 选择器集合 79/79 完全一致（`tools/extract-client-css.mjs`
    可复跑），注册 id `dsh-union-search` 不变，导出面仍只有 apply/inject。
  - 新增 `test/client-smoke.test.mjs`（3 用例：ModuleLoader id 自校 / exports 形状 /
    通用 ctx stub 下 apply 可执行且卡片 CSS 注入生效）。
  - 真机设置页浏览器冒烟（抽屉开合/持久化）留待装机验收（tasks.md 附录）。
- 验证：162/162 测试绿（159+3），typecheck（host+client）0 错误，产物仍 lib/ 三文件。

## 0.17.0-rc.7 (2026-11-28)

- **装配面收口 + src 全量 TS 化（行为零变化）**：
  - 新增 `src/provider-takeover.ts`（classifyPin/computeTakeoverState/rollbackPinnedFields）、
    `src/provider-update.ts`（verifyInstalledVersion/detectInstallMode/compareVersions/fetchLatestVersion）、
    `src/advance.ts`（advance_fetch 全套：宿主 twin turndown/CSS 抽取/SSRF 门/cookie 表）、
    `src/fetch-provider.ts`（providerTextFrom/browserUpgradeNeeded/browserTierFetch/shapeFetchResult）、
    `src/settings.ts`（Config schemastery 声明 + 旧 `free-search:` settings.yaml 迁移 + resolveConfig）、
    `src/guidance.ts`（HELP_TOPICS/TOOL_TOPICS/firstTouchGuidance）。
  - `src/` 下所有过渡期 `.js` 全量重命名为 `.ts`（共 36 个文件），tsconfig **去除 allowJs**；
    tsdown 入口改指 `src/index.ts`，产物仍逐名写回 `lib/index.js`（三文件契约不变）。
  - 过渡期类型闸机偏离（记录于 tsconfig 注释与 findings）：`strict: true` 名义保留，但显式关闭
    `noImplicitAny`/`strictNullChecks`/`noImplicitThis`/`useUnknownInCatchVariables` 四个分量；
    新增标注面 = 64 处 `: any` + 2 处 `as any`（均为声明位断链，零运行时变化），后续收紧计划见 findings。
  - `assertFetchTargetAllowed` 改为 advance.ts 导出 + index `export { … }` 再导出，122 项逐名等价不变。
- 验证：159/159 测试绿，typecheck 0 错误，产物仍 lib/ 三文件，导出 122 逐名相等；index 3682→~2671 行。

## 0.17.0-rc.6 (2026-11-28)

- **模型内置引擎 + 路由/回退策略抽到 `src/engines/`（逐字搬移，过渡期 JS，行为零变化）**：
  - `src/engines/route.js`：`FREE_ENGINES`/`ALL_ENGINES`/`EXPLICIT_ONLY_ENGINES`、失败分类与冷却全套
    （`classifyFailure`/`engineCooldowns`/`applyFailureCooldown`/`FAILURE_CLASS_LABELS`…，issue #36 语义）、
    `TIME_ENGINES`/`SEARCH_MODES`/`DEFAULT_FALLBACK_ORDER`、`normalizeDisabledEngines`/
    `effectiveDisabledEngines`/`normalizeFallbackOrder`/`hasCustomFallbackOrder`/`enabledEngines`/
    `routeEngines`、同计费去重 `SAME_BILLING_FAMILY`/`dedupeSameBilling`（上游 #167）；
  - `src/engines/model/{grok,openai,gemini,claude}.js`：四个模型内置联网引擎，「只在显式选择时
    运行」门槛不变。
  - index 4080→3682 行；产物仍 lib/ 三文件，导出 122 逐名相等。
- 验证：159/159 测试绿（tool-face/egress/relevance 覆盖路由与模型门槛），typecheck 过。

## 0.17.0-rc.5 (2026-11-28)

- **Keyed REST + 知乎 MCP 引擎抽到 `src/engines/keyed/*` + `src/engines/mcp.js`（逐字搬移，过渡期 JS，行为零变化）**：
  exa/tavily/firecrawl/parallel（MCP 会话缓存改模块私有态）/keenable/perplexity/deepseek-official/
  serpbase（SERPBASE_LOCALE 供 serply 复用）/serply/youcom/baidu/kimi/deepseek-tools/aliyun/domestic
  （智谱+Bocha+Metaso+REL_TO_ONE）/doubao；知乎全局/站内 MCP 引擎独立 `mcp.js`（继续走 mcp_adapter，
  未换 fetch）。`snippetCap`/`SNIPPET_MAX_BY_ENGINE` 共用面并入 `src/engines/common.js`。
  import 头由各区段实际引用自动校验生成；index 5422→4080 行。
- 验证：159/159 测试绿（deepseek-tools/notes-channel/credentials/egress 覆盖搬迁面），typecheck 过，
  导出 122 逐名相等（见提交对拍），产物仍 lib/ 三文件。

## 0.17.0-rc.4 (2026-11-28)

- **免费引擎族抽到 `src/engines/`（逐字搬移，过渡期 JS，行为零变化）**：
  - `src/engines/common.js`：端点常量全集（DDG/BING/TAVILY/…/GROK）、UA/语言档案
    （USER_AGENT/ACCEPT_LANG/LANG_PROFILES/MARKET_TO_LANG）、`uniqueSources`/`fetchHtml`/`fetchHtmlWithRetry`；
  - `src/engines/free/ddg.js`（html/lite）、`bing.js`、`searxng.js`（三态实例源+双发综合+语言策略全套）、
    `keyless.js`（AnySearch + Exa MCP）、`platform.js`（8 平台）、`video.js`（Bing/DDG Videos/YouTube/Vimeo）；
  - `ignoredAnysearchKey` 改为 keyless 模块私有态 + `resetIgnoredAnysearchKey()` setter（bridge 两处直接赋值同步改造，
    语义不变：保存 key/写入新 key 解除本进程忽略）。
  - 本片区段本体未改一行（仅声明加 export）；index 6409→5422 行，产物仍 lib/ 三文件，导出 122 逐名相等。
- 验证：159/159 测试绿（egress/relevance/browser-tier/alpn/md/fetch-provider 覆盖搬迁面），typecheck 过。

## 0.17.0-rc.3 (2026-11-28)

- **通用层抽到 `src/util/*`（纯搬移 + 类型化，行为零变化）**：
  - `src/util/text.ts`：`decodeEntities`/`cutSafe`/`fromCodePointSafe`/`cleanSnippet`（含 SNIPPET_NOISE）/
    `stripTags`/`stripBoundaryTags`/`wrapUntrustedBlock`（含 UNTRUSTED_BOUNDARY_*）/`extractDdgUrl`；
  - `src/util/http.ts`：`alpnHttpsAgent`/`httpsLikeFetch`/`httpsFetchText`/`decodeResponseBody`/`hostInAllowlist`
    （网络栈仍 node:https+ALPN，未换 fetch）；
  - `src/util/relevance.ts`：`queryOverlapTokens`/`looksRelevant`/`guardRelevance`（三条件判据逐字保留）；
  - `src/util/time.ts`：`TIME_RANGES`/`DAYS_BY_RANGE`/`KEENABLE_REL`/`SEARXNG_TIME`/
    `isoDaysAgo`/`parseTimeRange`/`approximateTimeRange`。
  - `src/index.js` 改为导入并维持原 `export {}` 清单逐名等价；新增 `any` 0 个（仅两处窄断言）。
  - tsconfig 切 `module ESNext / moduleResolution bundler`（typecheck-only，产物由 tsdown bundle）。
- 验证：159/159 测试绿（egress/relevance/fetch-provider/browser-tier/alpn/md 均覆盖搬迁面），
  导出 122 逐名不变，index 源 6696→6409 行，产物仍 `lib/` 三文件。

## 0.17.0-rc.2 (2026-11-28)

- **`src/mcp_adapter.js` → `src/mcp_adapter.ts`（纯类型化，行为零变化）**：JSON/SSE 双解析、
  `envelope.error` vs `result.isError` 判别、401/403/超时/中断六类错误消息逐字保留（grep 8 处命中）；
  新增 `McpEnvelope`/`McpCallToolResult`/`McpCallOptions` 接口，零新增 `any`；零运行时依赖不变
  （仅 node:https/node:http，未顺手换 fetch）。tsdown 入口改指 `.ts`。
- 验证：159/159 测试绿（deepseek-tools/notes-channel 的 MCP 路径覆盖），导出三名不变，
  typecheck（strict）通过。

## 0.17.0-rc.1 (2026-11-28)

- **源码入场，`lib/` 降级为产物（纯重构，行为零变化）**：`lib/index.js`、`lib/mcp_adapter.js`
  原样迁入 `src/`（过渡期仍为 JS），新增 `tsconfig.host.json`（typecheck-only）与
  `tsdown.config.ts`（host 半双入口 bundle，产物仍逐名写回 `lib/index.js` / `lib/mcp_adapter.js`）。
  `lib/client.js` 本片不纳入构建（rc.8 反抽取）。
  - 构建器选型偏离原计划（tsc 镜像 emit）：`files` 逐名锁定三个 lib 文件且 release workflow
    不跑 build，tsc 按域拆分后会在 `lib/` 产出新文件导致漏发；改用与兄弟仓同构的 tsdown 单文件
    bundle，`./mcp_adapter.js` 显式 external。
  - 新增 `build` / `build:host` / `typecheck` / `pretest` 脚本；`main`/`exports`/`files` 字面未动。
  - 新增导出面门禁 `test/export-surface.test.mjs`（基线 122 项 = 121 项 `export {}` 清单 +
    1 个内联 `export async function assertFetchTargetAllowed`，逐名相等）。
  - CI/release 门禁链扩为 build → typecheck → test → `git diff --exit-code -- lib` 产物对拍
    （`_tools/release-matrix.json` 已同步并重渲染 release.yml）。
  - 验证：159/159 测试绿（基线 158 + 导出面 1），两次构建产物 sha256 相同，导出名单与
    0.16.0 逐名一致，`pnpm pack --dry-run` 清单不变。

## 0.16.0 (2026-11-27)

- **接管残留自动回收（上游 #159）**：根因是 rc.2+ 唯一接管通道 `settings.mutate` 会把
  `web.searchProvider`/`fetchProvider` 钉选落盘到 `cordis.patch.yml`，插件停用/崩溃后该持久值悬空成
  `CONFIGURED_MISSING`。本次采用 **dispose 钩子 + 启动自检双保险**（宿主 0.2.3-alpha.2 探测证实无
  非持久化 pin 通道，故在「写」的两端补救）。
  - **停用自动回滚**：接管写入成功时登记 `ctx.effect` disposer，dispose 时只 `unset` 本插件自己写过的
    字段（回滚前比对当前值 === 写入值）；已被用户改成第三方 id / 已是宿主出厂 id / 字段已不存在 →
    只记日志不动。主路径 `settings.mutate` 的 unset（宿主 config-editor 会把空 config 的钉选行整行
    清掉），抛错回落 `bin/restore.js` 文本状态机；回滚失败打 WARN 不中断 dispose。
  - **启动自检**：接管前读当前钉选，`classifyPin` 五分类（absent/ours/shipped/our-legacy/foreign）；
    `our-legacy`（旧 id 名单，如 `web-search-free`）命中即安全清除；`foreign` 能解析到已注册 provider
    → 静默不动，解析不到 → ERROR 日志给修复命令但不自删。正常态零日志。
  - **新配置 `autoRestoreOnDispose`**（boolean，默认 true，volatile 热生效）：关掉则跳过 dispose 登记与
    自检清除，仅保留检测与 WARN。设置页「屏蔽系统自带搜索」抽屉新增开关 + 接管状态行（正常/悬空残留/
    外部占用三态，走同一对 zh/en 文案）；bridge 新增 `/takeover-status`。
  - **诚实边界**：卸载（`pnpm remove` 后插件代码不存在）任何钩子都无法执行，README 与日志均明写
    需手跑 `bin/restore.js --apply`，不夸大。抽出模块级 `rollbackPinnedFields`/`classifyPin`/
    `computeTakeoverState` 纯函数并导出。
- 新增 `test/restore-auto.test.mjs` 11 用例（已加进 `test` 脚本）；全量 158/158 pass（基线 147）；
  `test/restore.test.mjs` 零改动全绿。`fetchTakeover` 三态 / `blockSystemSearch` / V1 `deepseek-tools`
  / `bin/restore.js` 命令行行为均不变。

## 0.15.0 (2026-11-27)

- **新引擎 `deepseek-tools`**：直连 `POST /v1/tools/search`，无模型参与；同 query 实测 ~0.3s，
  对比 `deepseek-official`（走 /anthropic/v1/messages 模型轮次）约 5-6s，快 ~20×。
  复用现有 `deepseekApiKey` / `DEEPSEEK_API_KEY`，不新增凭据；默认加入回退链且排在
  `deepseek-official` 之前。协议层照 `searchKimi` 骨架（AbortController + 35s 内置超时 +
  组合外部 signal + `redirect:"error"`）；错误分类三档（401/403 key 无效 / 非 2xx 带 status+detail /
  网络异常包装）；`max_results` 钳制 1-20。
- **透传 `rerank_score`→`score`、`authority`→`authority`**：服务端已算好，缺失时不写入该键（不造假值）；
  `summary` 与 `snippet` 两字段名都兼容；multi 合并结果同样保留分数字段。
- **端点可配 `deepseekToolsBaseUrl`**（volatile 热生效）：自建网关场景；完整端点 URL 与 base 两种填法
  都吃（后缀嗅探），空/非法回落官方默认端点；设置页 API Key 抽屉新增输入框（zh/en 双语）。
- **multi 模式同计费上游去重（处理上游 #167）**：`deepseek-tools` 与 `deepseek-official` 归为同一
  计费族，同时点名只发先点名的一路，被跳过项列在结果 note 的 `dedupedSameBilling`；README zh/en 同步。
- 新增 `test/deepseek-tools.test.mjs` 12 用例（已加进 `test` 脚本）；全量 147/147 pass（基线 135）。
- `deepseek-official` / `kimi` 行为零变化；`blockSystemSearch` 仍只剔除出厂两 id，不误伤 `deepseek-tools`。

## 0.14.0 (2026-11-27)

- **设置页按种类抽屉化**（主题线 `0.14.0-rc.1`/`rc.2`）：设置页重组为 7 个可折叠 Section 抽屉，
  开合态以 localStorage 持久，刷新后保持上次的展开/折叠状态。
- **rc.2 修正分组映射漏项**：缓存时长块归入「搜索行为」抽屉。
- 纯设置面（client）改动，引擎与协议层行为零变化；全量测试保持绿。

## 0.13.0 (2026-11-26)

- **fetch provider 浏览器升级档**（主题线 `0.13.0-rc.1`/`rc.2`，跨仓配套 dsh-browser-cdp 1.15.0）：
  - provider 直连结果命中登录墙（HTTP 401/403）/反爬挑战/JS 空壳页特征时，经 cordis 服务总线
    `ctx.get("browser-fetch")` 调 browser-cdp 新服务在已登录 agent 浏览器开后台 tab 重抓渲染 DOM，
    再过同一套抽取/优化器链出 kind:text 成品，尾部附「fetched via user browser (session cookies
    included)」声明；browser-cdp 不在位/服务错误/allowlist 未命中一律静默降级直连形态，不重试。
  - 新配置（均 volatile 热生效）：`browserFetchTier` 默认 **false**（带 cookie 访问注入驱动 URL 是
    身份泄漏面，永不默认开）；`browserFetchAllowHosts` 逗号分隔域名后缀白名单（含子域，空=不限）。
  - 新判据纯函数 `hostInAllowlist` / `browserUpgradeNeeded`（导出+单测）；关闭态与 0.12.0 行为完全一致。
  - 设置面双语开关行 + 白名单输入框（输入框随总开关禁用）；README zh/en 浏览器升级档分节。
  - 新增 `test/browser-tier.test.mjs` 6 用例；全量 135/135 pass。装机双开联调（cdp 1.15.0 + 本 0.13.0）
    留待 profile 验证轮。

## 0.12.0 (2026-11-26)

- **fetch provider 注册（直连档）**（主题线 `0.12.0-rc.1`/`rc.2`，格式优化器依定案留在本仓出口）：
  - rc.1：`ctx.web.registerFetchProvider` 注册 provider id `union-search`，内部复用 advanceFetch
    全栈（SSRF 门→ALPN 直连→charset→宿主同款优化器），返回 `kind:'text'` 成品 markdown—
    —抢在宿主「先 2e5 截断再 HTML→MD」之前完成转换，结构性免疫上游 #161 的坑；advanceFetch
    结果新增 `statusCode` 透传（重定向终点态）；旧宿主无此缝时能力探测跳过不崩。
  - rc.2：新增 `fetchTakeover` 配置（默认关，热生效）：开 → 钉 `web.fetchProvider: union-search`；
    仅 blockSystemSearch → 钳 http（原语义）；关且残留 union-search 钉选 → 回落 http。用户显式
    选的第三方 fetch provider 永不越权覆盖；`available()` 受开关控制，关闭态完全不参与宿主选择
    （不引入 AMBIGUOUS，零行为变化）。设置面双语开关行；bin/restore.js 无条件清
    `fetchProvider: union-search` 悬空残留（第三方值仍只在 --include-fetch 动）。
  - README（zh/en）web_fetch 分节新增 fetch 接管说明与配置示例行；
    `providerTextFrom` 提为导函数，新增 `test/fetch-provider.test.mjs` 4 用例 + restore 新用例，
    全量 129/129 pass。装机冒烟（开开关后宿主日志 pinned … fetchProvider=union-search）留待 profile 验证。

## 0.11.6 (2026-11-26)

- **接管悬空引用随包自愈**（平行移植上游 #159 / 767b5a4 概念，主题线 `0.11.6-rc.1`）：
  新增 `bin/restore.js`（零依赖单文件，卸载/停用后仍可从任意位置 node 直跑）：扫描
  `profiles/*/cordis.patch.yml`，逐行状态机定位 `- id: web` 条目 config 块，只删本插件钉选的
  `searchProvider: ddg` 行（含引号/尾注释形态）；`fetchProvider` 指向宿主内建档默认保留，
  仅 `--include-fetch` 时一并清；`--dry` 默认、`--apply` 落盘，CRLF/LF 行尾风格保持。
  非 web 条目、同条目其他字段、宿主出厂值/第三方 provider 零误伤（用例覆盖）。
- `package.json`：`files` 追加 `bin/restore.js`，新增 `bin` 映射 `dsh-union-search-restore`；
  takeover 代码注释与 README（zh/en）的「手动删字段」指引改指 restore 命令。
- 发布通道：本仓 release.yml 已加 rc 感知（-rc 版本 CI 自动 `--tag rc` + `--prerelease` Release，
  不动 latest/线标签），`v0.11.6-rc.1` 经此通道发布。
- 新增 `test/restore.test.mjs` 5 用例组，全量 124/124 pass。
- 至此平行 bug 修补批（0.11.2~0.11.6）全部闭合：出口卫生 / 相关性守卫 / 升级核实 / ALPN 通道 / 悬空自愈。

## 0.11.5 (2026-11-26)

- **ALPN http/1.1 抓取通道**（平行移植上游 #162 / ec6c1bd，主题线 `0.11.5-rc.1`）：
  部分站点/中间盒会 RST 不带 ALPN 扩展的 TLS 握手（浏览器能开、插件报 socket hang up），
  而 undici fetch 无法声明 ALPNProtocols。新增自建 fetch-like 基元（node:https +
  ALPN ["http/1.1"] + keepAlive）：零新依赖，解压 gzip/deflate(含 raw)/br，字符解码复用
  decodeResponseBody（GBK 老站矩阵不回退）；不自动跟重定向。
  - `fetchHtml`（bing/ddg  scraping 主路）与 `fetchVideoHtml` 切基元，重定向由 httpsFetchText
    内部跟 ≤5 跳；超时/abort 透传/反爬 202 判定三条既有行为不变。
  - `advanceFetch` 环内换 httpsLikeFetch（不跟 redirect），逐跳 SSRF 复检与 cookie 域匹配语义原样保留。
  - `mcp_adapter.httpsPost` 补 ALPN agent（知乎/Exa MCP 端点同治）。
  - 付费引擎 REST 端点（api.exa.ai 等 42 处）不动：正常 API 域名无此握手问题，最小变更。
  - 新增 `test/alpn.test.mjs` 6 用例（agent 配置/gzip/raw-deflate/重定向链+限跳/非 2xx 透传/abort），
    全量 119/119 pass；真机 ALPN 握手差异靠 t12 冒烟覆盖。

## 0.11.4 (2026-11-26)

- **一键升级不再盲信 pnpm 的 exit code**（平行移植上游 #163 / 0b2084e，主题线 `0.11.4-rc.1`）：
  `updatePlugin()` 成功后新增 `verifyInstalledVersion(profileDir)` 核实——读 profile 实装的
  `node_modules/dsh-union-search/package.json`（含 Windows BOM 剥除）与 npm latest 比对：
  - 一致 → 成功文案改为报具体版本号（`upgraded to v<installed>`，不再悬空 "latest"）；
  - 不一致 → `upgrade-stale`，报「请求 vX、实装 vY」并提示 minimumReleaseAge 冷却/读侧滞后成因；
  - 读不到 → `upgrade-unknown`，不再虚报成功。pnpm 11 默认冷却期静默装回旧版、界面仍提示
    「升级完成」的形态就此关闭；两个新 code 经既有错误行样式透传 message，客户端零改动。
  - 新增 `test/upgrade.test.mjs` 3 用例组（正常/BOM/四种坏态），全量 113/113 pass。

## 0.11.3 (2026-11-26)

- **相关性守卫升级**（平行移植上游 5001357 + d019d04 终版判据，主题线 `0.11.3-rc.1`/`rc.2`）：
  - `queryOverlapTokens`：中文单字不再入判据（年/月/日/系/统几乎出现在任何页面，#112 教训），只留二元组。
  - `looksRelevant` 从「任一 token 重叠即放行」升级为三条件：命中源数 ≥1/3、token 重叠度（≥2 个或 ≥50%）、
    存在标题强命中（中文二元组或 ≥4 位 ASCII 词；正文满屏热词但标题不答问的缓存页/导航页就是靠这条拉灭，
    #132 补强）；纯符号/单字查询仍放行不误杀。
  - 覆盖面从仅 bing 扩到 ddg-html / ddg-lite / searxng 出口（新 `guardRelevance` 统一包装：无关批次洗成
    空结果交回退链，并清掉 content 聚合文案残留；searxng 双发/单发四 return 点经 Raw 包裹一次收口）。
    视频类抽取引擎不接（目标就是拉列表，不适用词面判据）。
  - 新增 `test/relevance.test.mjs` 9 用例（bigram 规则/强命中/标题零命中缓存页/符号放行/短 ASCII 后缀/
    源数占比/纯数字/洗空带 content/透传），全量 110/110 pass。

## 0.11.2 (2026-11-26)

- **出口卫生：截断与实体解码的畸形码点防护**（平行移植上游 dsh-free-search #108 系列教训，主题线 `0.11.2-rc.1` 一并落地）：
  - 新增 `cutSafe(text, limit)` 码点安全截断基元（代理对跨界回退到高代理前），接入 `cleanSnippet`（300 上限）与
    `extractBySelector` fields 值（500 上限）；`smartTruncate` 的自建判则收敛到同一基元，行为不变。
  - `decodeEntities` 数字实体分支：`String.fromCharCode` → 范围校验 + `String.fromCodePoint`。此前 `&#128512;` 这类
    星平面实体直接产出孤立代理对（两个半代理拼错字符），越界（>0x10FFFF）、孤立代理区（D800-DFFF）与 `&#0;`
    统一丢空，不再污染会话文本（孤立代理一旦入会话历史，后续请求序列化即不可恢复失败）。纯检测截断（反爬页
    扫描等）保留原生 slice，不影响判定。
  - 新增 `test/egress.test.mjs` 9 用例（跨界/透传/噪声剔除锚点/实体解码四态/解码×截断组合），全量 101/101 pass。
  - 本仓无构建步骤，`lib/index.js` 即源；`cutSafe`/`cleanSnippet`/`decodeEntities` 进 exports 供测试消费。

## 0.11.1 (2026-11-25)

- feat(guide): 「重新查看引导」入口从 footer（卡片末尾）移到设置面最上方、贴士之前，并改为恒定渲染（原为收起后才出现）——与其余八个接了统一引导的插件同形态。跳过标记、十语外壳与三步正文逐字未动（`dsh.guide.union-search.skipped`）。本仓无构建步骤，`lib/client.js` 即源。

## 0.11.0 (2026-11-24)

- feat(guide): 首次使用引导（3 步）——web 设置 UI 顶部三步教学：免费引擎与付费 key 的关系、auto 智能路由与「全局回退优先级」（失败-aware 回退链）、`multi_search` 多源交叉核对。卡片底部恒定「重新查看引导」入口。
- feat(guide): 引导外壳自带十语（zh·en·ja·ko·fr·de·it·ru·es·pt），认不出的语言落 en；步骤正文 zh/en，其余语种回退 en 不留空白。Skip 恒在每一步；Skip 与「开始使用」都写 `dsh.guide.union-search.skipped`。卡片自带 zh/EN 开关时引导跟随该开关，`<html lang>` 只作 fallback。
- 为什么内联而不是共享副本：本仓**没有 src/、没有构建步骤**，`lib/client.js` 就是手维护的源（`window.__ModuleLoader__.load` 工厂）。引导按该文件既有 var/function + 中文注释风格内联在 `//#region guide` 区块；与真源的差异仅在无 TS 类型、无 GUIDE_LOCALES 导出、CSS 用固定色值 + dark media query。
- 该文件行尾归位 LF（HEAD 本是 LF），本次 diff 为纯增量、无既有行被改。
- 全量：92 tests / 92 pass。

## 0.10.25

- **适配 DSH 0.2.2-rc.5 的搜索缝语义变更**：宿主删除了 `- id: web` 里写死的
  `searchProvider: deepseek-search-api`，改为"未配置就按模型请求的路由自选"
  （`deepseek-official` / `deepseek-account` 路由 → `deepseek-official`，其余 → `deepseek-search-api`）。
  接管判据本身不受影响（未设置仍走接管分支，两个出厂 id 仍在白名单），但**失败形态变了**：
  钉选没落地时不再抛 `WEB_PROVIDER_AMBIGUOUS`，而是静默走官方通道。
  据此改写 `settings service not ready` / `could not pin` 两条告警的话术，给出 rc.5
  时代的自证信号（日志里出现 `pinned web entry config searchProvider=ddg` 才算成功），
  并更新 `SHIPPED_SEARCH_PROVIDER_IDS` 上方关于"出厂默认"的注释与 README（zh/en）说明。
- **修 `blockSystemSearch` 承诺的 fetch 钳制**：文档与代码注释一直说开启后会把
  `web.fetchProvider` 钉回免费的 `http`，但实现里从未下发该 op（只出现在 YAML 建议串中）。
  现在开启且 `fetchProvider` 未设置或仍是出厂按次档 `deepseek-fetch-api` 时，随
  `searchProvider` 一起 `settings.mutate`；显式指定的第三方 fetch provider 不动。
- **peer 精确枚举补到 0.2.2-rc.5**：`peerDependencies` 的逐 rc 白名单从 `0.2.2-rc.1`
  延长到 `rc.2 || rc.3 || rc.4 || rc.5`（npm 实查四格俱在版），同步 `pnpm-lock.yaml`
  的 specifier；`dsh.compatibility.dshReleases` 同步登记四格。

## 0.10.24

- 终端面（dsh-tui / Desktop 命令面板同源）：/ws 终端面（engines/priority/on/off，默认 dry）。
