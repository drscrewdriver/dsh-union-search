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
