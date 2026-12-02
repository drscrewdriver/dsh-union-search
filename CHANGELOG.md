# Changelog

## 0.24.2 (2026-12-02)
**正式版 = 0.24.2-rc.1 同一构建**（仅版本号 rc→正式，无源码改动）。验收证据见下节 rc.1 与本计划 checklist 的 Must Pass 全绿。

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