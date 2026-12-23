# @bdd-source: src/engines/failure-classes.ts
# @bdd-anchor: FAILURE_CLASS_META
# @bdd-anchor: FAILURE_CLASSES
# @bdd-anchor: DEFAULT_FALLBACK_ON
# @bdd-anchor: FALLBACK_ON_VERSION
# @bdd-anchor: normalizeFallbackOn
# @bdd-anchor: migrateFallbackOn
# @bdd-ladder: 0.41.92
# @bdd-hash: 59befb11ee6b

Feature: engines/failure-classes
  作为本仓维护者
  我需要 src/engines/failure-classes.ts 的对外行为被规格化描述
  以便版本切片发布时复核该文件的外部契约是否被无意破坏

  Scenario: 【现状】engines/failure-classes 的导出面与锚点一致
    Given 源码文件 "src/engines/failure-classes.ts" 存在于当前工作树
    And 其导出面包含 `FAILURE_CLASS_META`、`FAILURE_CLASSES`、`DEFAULT_FALLBACK_ON`、`FALLBACK_ON_VERSION`、`normalizeFallbackOn`、`migrateFallbackOn`
    When 运行本仓门禁测试（含 bdd-anchors 核对）
    Then 镜像 bdd/engines/failure-classes.feature 的锚点与源码导出一一对应

  Scenario: 【现状】engines/failure-classes 的镜像随版本切片发布
    Given 版本阶梯把该文件安排在 0.41.92（rc 首版 0.41.92-rc.1）
    When 该版本发布
    Then 镜像与本切片同 commit 进入发布物
