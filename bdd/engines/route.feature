# @bdd-source: src/engines/route.ts
# @bdd-anchor: FREE_ENGINES
# @bdd-anchor: BROWSER_TIER_ENGINES
# @bdd-anchor: isBrowserTierEngine
# @bdd-anchor: ALL_ENGINES
# @bdd-anchor: REQUIRES_BROWSER_ENGINES
# @bdd-anchor: requiresBrowser
# @bdd-ladder: 0.41.67
# @bdd-hash: fd1b97a38a42

Feature: engines/route
  作为本仓维护者
  我需要 src/engines/route.ts 的对外行为被规格化描述
  以便版本切片发布时复核该文件的外部契约是否被无意破坏

  Scenario: 【现状】engines/route 的导出面与锚点一致
    Given 源码文件 "src/engines/route.ts" 存在于当前工作树
    And 其导出面包含 `FREE_ENGINES`、`BROWSER_TIER_ENGINES`、`isBrowserTierEngine`、`ALL_ENGINES`、`REQUIRES_BROWSER_ENGINES`、`requiresBrowser`
    When 运行本仓门禁测试（含 bdd-anchors 核对）
    Then 镜像 bdd/engines/route.feature 的锚点与源码导出一一对应

  Scenario: 【现状】engines/route 的镜像随版本切片发布
    Given 版本阶梯把该文件安排在 0.41.67（rc 首版 0.41.67-rc.1）
    When 该版本发布
    Then 镜像与本切片同 commit 进入发布物
