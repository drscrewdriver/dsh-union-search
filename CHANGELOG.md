## Unreleased — 适配 DSH 0.3：`engines.dsh` 去掉上界

- `engines.dsh`：`>=0.1.0-rc.2 <0.3.0-0` → `>=0.1.0-rc.2`（**开区间**）。上界会让 host-farm 在 0.3.0-alpha.1 上直接判 `is incompatible with dsh`。
- `dsh.compatibility.dshReleases` 增两条：`0.3.0-alpha.1` / `0.3.0-rc.1` = `experimental`（client 半边未实测）。
- **本仓不需要门控修复**：工具面是 6 个单参注册的工具、无 `when`、不用 `AgentToolRegistry`；0.2.3-alpha.3 的注册面换成 `register(tool)` + `include(registry)` 对它无影响。对照 `dsh-browser-cdp`（38 个工具、按 `when` 逐会话收窄）就必须改。
- **枚举式 peer 未改动**：`@deepseek-ai/dsh-client-ui-commands` / `-plugin-manager` / `-renderer`、`dsh-settings`、`dsh-tools` 仍是逐版本白名单（截至 `0.2.2-rc.5`），**不含 0.3**。这是有意留白的诚实声明：0.3 线的这几个 peer 没有对应版本可枚举，装了也只在 client 半边有风险。
- 新增 `test/host-range.test.mjs`（4 例，已并入 `npm test` 清单）：自带 semver 比较断言开区间语义（`0.1.0-rc.1 ✘ / 0.1.0-rc.2 ✔ / 0.2.3-alpha.3 ✔ / 0.3.0-alpha.1 ✔ / 0.3.0 ✔ / 0.4.0-alpha.1 ✔`），并锁住枚举 peer 不被顺手改脏。
- 回退即红：把 range 改回带 `<0.3.0-0` → `pass 2 / fail 2`；恢复 → `pass 4 / fail 0`。门禁：`pnpm install --frozen-lockfile` / `build` / `typecheck` 绿，`pnpm test` 656 passed。

## 0.41.4 — 严格模式误判 + 相关性守卫双向失效 + bing 降级兜底