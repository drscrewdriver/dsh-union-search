# @bdd-source: src/client/proxy-panel.ts
# @bdd-anchor: PROXY_COPY
# @bdd-anchor: EGRESS_HTTP_HARD_GATE
# @bdd-anchor: EGRESS_HTTP_DEFAULT_PROXY
# @bdd-anchor: EGRESS_BROWSER_HARD_GATE
# @bdd-anchor: EGRESS_BROWSER_DEFAULT_PROXY
# @bdd-anchor: PoolSlotView
# @bdd-ladder: 0.41.14
# @bdd-hash: a63b3a083f23

Feature: client/proxy-panel
  作为本仓维护者
  我需要 src/client/proxy-panel.ts 的对外行为被规格化描述
  以便版本切片发布时复核该文件的外部契约是否被无意破坏

  Scenario: 【现状】client/proxy-panel 的导出面与锚点一致
    Given 源码文件 "src/client/proxy-panel.ts" 存在于当前工作树
    And 其导出面包含 `PROXY_COPY`、`EGRESS_HTTP_HARD_GATE`、`EGRESS_HTTP_DEFAULT_PROXY`、`EGRESS_BROWSER_HARD_GATE`、`EGRESS_BROWSER_DEFAULT_PROXY`、`PoolSlotView`
    When 运行本仓门禁测试（含 bdd-anchors 核对）
    Then 镜像 bdd/client/proxy-panel.feature 的锚点与源码导出一一对应

  Scenario: 【现状】client/proxy-panel 的镜像随版本切片发布
    Given 版本阶梯把该文件安排在 0.41.14（rc 首版 0.41.14-rc.1）
    When 该版本发布
    Then 镜像与本切片同 commit 进入发布物
