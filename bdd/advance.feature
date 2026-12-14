# @bdd-source: src/advance.ts
# @bdd-anchor: ADVANCE_FETCH_TIMEOUT_MS
# @bdd-anchor: ADVANCE_FETCH_MAX_CHARS_DEFAULT
# @bdd-anchor: ADVANCE_FETCH_MAX_CHARS_LIMIT
# @bdd-anchor: buildHostTwinTurndown
# @bdd-anchor: hostTwinTurndown
# @bdd-anchor: repairBrokenLinks
# @bdd-ladder: 0.41.6
# @bdd-hash: 746d1b5d5bcc

Feature: advance
  作为本仓维护者
  我需要 src/advance.ts 的对外行为被规格化描述
  以便版本切片发布时复核该文件的外部契约是否被无意破坏

  Scenario: 【现状】advance 的导出面与锚点一致
    Given 源码文件 "src/advance.ts" 存在于当前工作树
    And 其导出面包含 `ADVANCE_FETCH_TIMEOUT_MS`、`ADVANCE_FETCH_MAX_CHARS_DEFAULT`、`ADVANCE_FETCH_MAX_CHARS_LIMIT`、`buildHostTwinTurndown`、`hostTwinTurndown`、`repairBrokenLinks`
    When 运行本仓门禁测试（含 bdd-anchors 核对）
    Then 镜像 bdd/advance.feature 的锚点与源码导出一一对应

  Scenario: 【现状】advance 的镜像随版本切片发布
    Given 版本阶梯把该文件安排在 0.41.6（rc 首版 0.41.6-rc.1）
    When 该版本发布
    Then 镜像与本切片同 commit 进入发布物
