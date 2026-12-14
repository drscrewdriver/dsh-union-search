# @bdd-source: src/fetch-provider.ts
# @bdd-anchor: providerTextFrom
# @bdd-anchor: browserUpgradeNeeded
# @bdd-anchor: browserTierFetch
# @bdd-anchor: shapeFetchResult
# @bdd-anchor: safeHost
# @bdd-ladder: 0.41.70
# @bdd-hash: fd350748409a

Feature: fetch-provider
  作为本仓维护者
  我需要 src/fetch-provider.ts 的对外行为被规格化描述
  以便版本切片发布时复核该文件的外部契约是否被无意破坏

  Scenario: 【现状】fetch-provider 的导出面与锚点一致
    Given 源码文件 "src/fetch-provider.ts" 存在于当前工作树
    And 其导出面包含 `providerTextFrom`、`browserUpgradeNeeded`、`browserTierFetch`、`shapeFetchResult`、`safeHost`
    When 运行本仓门禁测试（含 bdd-anchors 核对）
    Then 镜像 bdd/fetch-provider.feature 的锚点与源码导出一一对应

  Scenario: 【现状】fetch-provider 的镜像随版本切片发布
    Given 版本阶梯把该文件安排在 0.41.70（rc 首版 0.41.70-rc.1）
    When 该版本发布
    Then 镜像与本切片同 commit 进入发布物
