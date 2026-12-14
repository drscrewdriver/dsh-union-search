# @bdd-source: src/engines/free/so360.ts
# @bdd-anchor: extractSo360Web
# @bdd-anchor: so360SearchUrl
# @bdd-anchor: searchSo360
# @bdd-anchor: searchSo360Baike
# @bdd-anchor: extractSo360Image
# @bdd-anchor: searchSo360Image
# @bdd-ladder: 0.41.30
# @bdd-hash: f7dde9841b0e

Feature: engines/free/so360
  作为本仓维护者
  我需要 src/engines/free/so360.ts 的对外行为被规格化描述
  以便版本切片发布时复核该文件的外部契约是否被无意破坏

  Scenario: 【现状】engines/free/so360 的导出面与锚点一致
    Given 源码文件 "src/engines/free/so360.ts" 存在于当前工作树
    And 其导出面包含 `extractSo360Web`、`so360SearchUrl`、`searchSo360`、`searchSo360Baike`、`extractSo360Image`、`searchSo360Image`
    When 运行本仓门禁测试（含 bdd-anchors 核对）
    Then 镜像 bdd/engines/free/so360.feature 的锚点与源码导出一一对应

  Scenario: 【现状】engines/free/so360 的镜像随版本切片发布
    Given 版本阶梯把该文件安排在 0.41.30（rc 首版 0.41.30-rc.1）
    When 该版本发布
    Then 镜像与本切片同 commit 进入发布物
