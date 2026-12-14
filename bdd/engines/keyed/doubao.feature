# @bdd-source: src/engines/keyed/doubao.ts
# @bdd-anchor: doubaoTimeRange
# @bdd-anchor: DOUBAO_ERROR_HINTS
# @bdd-anchor: searchDoubao
# @bdd-ladder: 0.41.42
# @bdd-hash: 788cd24458db

Feature: engines/keyed/doubao
  作为本仓维护者
  我需要 src/engines/keyed/doubao.ts 的对外行为被规格化描述
  以便版本切片发布时复核该文件的外部契约是否被无意破坏

  Scenario: 【现状】engines/keyed/doubao 的导出面与锚点一致
    Given 源码文件 "src/engines/keyed/doubao.ts" 存在于当前工作树
    And 其导出面包含 `doubaoTimeRange`、`DOUBAO_ERROR_HINTS`、`searchDoubao`
    When 运行本仓门禁测试（含 bdd-anchors 核对）
    Then 镜像 bdd/engines/keyed/doubao.feature 的锚点与源码导出一一对应

  Scenario: 【现状】engines/keyed/doubao 的镜像随版本切片发布
    Given 版本阶梯把该文件安排在 0.41.42（rc 首版 0.41.42-rc.1）
    When 该版本发布
    Then 镜像与本切片同 commit 进入发布物
