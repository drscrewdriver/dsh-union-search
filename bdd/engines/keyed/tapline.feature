# @bdd-source: src/engines/keyed/tapline.ts
# @bdd-anchor: searchTapline
# @bdd-ladder: 0.41.56
# @bdd-hash: a7b95a39a6a2

Feature: engines/keyed/tapline
  作为本仓维护者
  我需要 src/engines/keyed/tapline.ts 的对外行为被规格化描述
  以便版本切片发布时复核该文件的外部契约是否被无意破坏

  Scenario: 【现状】engines/keyed/tapline 的导出面与锚点一致
    Given 源码文件 "src/engines/keyed/tapline.ts" 存在于当前工作树
    And 其导出面包含 `searchTapline`
    When 运行本仓门禁测试（含 bdd-anchors 核对）
    Then 镜像 bdd/engines/keyed/tapline.feature 的锚点与源码导出一一对应

  Scenario: 【现状】engines/keyed/tapline 的镜像随版本切片发布
    Given 版本阶梯把该文件安排在 0.41.56（rc 首版 0.41.56-rc.1）
    When 该版本发布
    Then 镜像与本切片同 commit 进入发布物
