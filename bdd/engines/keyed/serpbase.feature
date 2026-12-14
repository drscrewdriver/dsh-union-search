# @bdd-source: src/engines/keyed/serpbase.ts
# @bdd-anchor: SERPBASE_LOCALE
# @bdd-anchor: searchSerpbase
# @bdd-ladder: 0.41.52
# @bdd-hash: ab65760ba407

Feature: engines/keyed/serpbase
  作为本仓维护者
  我需要 src/engines/keyed/serpbase.ts 的对外行为被规格化描述
  以便版本切片发布时复核该文件的外部契约是否被无意破坏

  Scenario: 【现状】engines/keyed/serpbase 的导出面与锚点一致
    Given 源码文件 "src/engines/keyed/serpbase.ts" 存在于当前工作树
    And 其导出面包含 `SERPBASE_LOCALE`、`searchSerpbase`
    When 运行本仓门禁测试（含 bdd-anchors 核对）
    Then 镜像 bdd/engines/keyed/serpbase.feature 的锚点与源码导出一一对应

  Scenario: 【现状】engines/keyed/serpbase 的镜像随版本切片发布
    Given 版本阶梯把该文件安排在 0.41.52（rc 首版 0.41.52-rc.1）
    When 该版本发布
    Then 镜像与本切片同 commit 进入发布物
