# @bdd-source: src/engines/selection.ts
# @bdd-anchor: SelectionNetwork
# @bdd-anchor: SlotNetworkSelection
# @bdd-anchor: selectionError
# @bdd-anchor: parseSlotNetworkSelection
# @bdd-anchor: engineMatchesSelection
# @bdd-anchor: selectionCacheKey
# @bdd-ladder: 0.41.86
# @bdd-hash: 91e57482db34

Feature: engines/selection
  作为本仓维护者
  我需要 src/engines/selection.ts 的对外行为被规格化描述
  以便版本切片发布时复核该文件的外部契约是否被无意破坏

  Scenario: 【现状】engines/selection 的导出面与锚点一致
    Given 源码文件 "src/engines/selection.ts" 存在于当前工作树
    And 其导出面包含 `SelectionNetwork`、`SlotNetworkSelection`、`selectionError`、`parseSlotNetworkSelection`、`engineMatchesSelection`、`selectionCacheKey`
    When 运行本仓门禁测试（含 bdd-anchors 核对）
    Then 镜像 bdd/engines/selection.feature 的锚点与源码导出一一对应

  Scenario: 【现状】engines/selection 的镜像随版本切片发布
    Given 版本阶梯把该文件安排在 0.41.86（rc 首版 0.41.86-rc.1）
    When 该版本发布
    Then 镜像与本切片同 commit 进入发布物
