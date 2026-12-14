# @bdd-source: src/engines/free/verticals.ts
# @bdd-anchor: cleanCsdnUrl
# @bdd-anchor: extractCsdn
# @bdd-anchor: searchCsdn
# @bdd-anchor: searchSo51Cto
# @bdd-anchor: searchWikipediaVertical
# @bdd-anchor: searchStackOverflowVertical
# @bdd-ladder: 0.41.33
# @bdd-hash: d8f1c512a3f3

Feature: engines/free/verticals
  作为本仓维护者
  我需要 src/engines/free/verticals.ts 的对外行为被规格化描述
  以便版本切片发布时复核该文件的外部契约是否被无意破坏

  Scenario: 【现状】engines/free/verticals 的导出面与锚点一致
    Given 源码文件 "src/engines/free/verticals.ts" 存在于当前工作树
    And 其导出面包含 `cleanCsdnUrl`、`extractCsdn`、`searchCsdn`、`searchSo51Cto`、`searchWikipediaVertical`、`searchStackOverflowVertical`
    When 运行本仓门禁测试（含 bdd-anchors 核对）
    Then 镜像 bdd/engines/free/verticals.feature 的锚点与源码导出一一对应

  Scenario: 【现状】engines/free/verticals 的镜像随版本切片发布
    Given 版本阶梯把该文件安排在 0.41.33（rc 首版 0.41.33-rc.1）
    When 该版本发布
    Then 镜像与本切片同 commit 进入发布物
