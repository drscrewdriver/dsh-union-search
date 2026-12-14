# @bdd-source: src/util/time.ts
# @bdd-anchor: TimeRangeSpec
# @bdd-anchor: TIME_RANGES
# @bdd-anchor: DAYS_BY_RANGE
# @bdd-anchor: KEENABLE_REL
# @bdd-anchor: SEARXNG_TIME
# @bdd-anchor: isoDaysAgo
# @bdd-ladder: 0.41.81
# @bdd-hash: 6b3738323d7d

Feature: util/time
  作为本仓维护者
  我需要 src/util/time.ts 的对外行为被规格化描述
  以便版本切片发布时复核该文件的外部契约是否被无意破坏

  Scenario: 【现状】util/time 的导出面与锚点一致
    Given 源码文件 "src/util/time.ts" 存在于当前工作树
    And 其导出面包含 `TimeRangeSpec`、`TIME_RANGES`、`DAYS_BY_RANGE`、`KEENABLE_REL`、`SEARXNG_TIME`、`isoDaysAgo`
    When 运行本仓门禁测试（含 bdd-anchors 核对）
    Then 镜像 bdd/util/time.feature 的锚点与源码导出一一对应

  Scenario: 【现状】util/time 的镜像随版本切片发布
    Given 版本阶梯把该文件安排在 0.41.81（rc 首版 0.41.81-rc.1）
    When 该版本发布
    Then 镜像与本切片同 commit 进入发布物
