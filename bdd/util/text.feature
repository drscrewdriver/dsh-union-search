# @bdd-source: src/util/text.ts
# @bdd-anchor: fromCodePointSafe
# @bdd-anchor: decodeEntities
# @bdd-anchor: cutSafe
# @bdd-anchor: cleanSnippet
# @bdd-anchor: UNTRUSTED_BOUNDARY_OPEN
# @bdd-anchor: UNTRUSTED_BOUNDARY_CLOSE
# @bdd-ladder: 0.41.80
# @bdd-hash: ee283d5814bf

Feature: util/text
  作为本仓维护者
  我需要 src/util/text.ts 的对外行为被规格化描述
  以便版本切片发布时复核该文件的外部契约是否被无意破坏

  Scenario: 【现状】util/text 的导出面与锚点一致
    Given 源码文件 "src/util/text.ts" 存在于当前工作树
    And 其导出面包含 `fromCodePointSafe`、`decodeEntities`、`cutSafe`、`cleanSnippet`、`UNTRUSTED_BOUNDARY_OPEN`、`UNTRUSTED_BOUNDARY_CLOSE`
    When 运行本仓门禁测试（含 bdd-anchors 核对）
    Then 镜像 bdd/util/text.feature 的锚点与源码导出一一对应

  Scenario: 【现状】util/text 的镜像随版本切片发布
    Given 版本阶梯把该文件安排在 0.41.80（rc 首版 0.41.80-rc.1）
    When 该版本发布
    Then 镜像与本切片同 commit 进入发布物
