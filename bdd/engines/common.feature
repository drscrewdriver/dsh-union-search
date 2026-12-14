# @bdd-source: src/engines/common.ts
# @bdd-anchor: DDG_HTML_URL
# @bdd-anchor: DDG_LITE_URL
# @bdd-anchor: BING_URL
# @bdd-anchor: TAVILY_URL
# @bdd-anchor: FIRECRAWL_URL
# @bdd-anchor: PARALLEL_URL
# @bdd-ladder: 0.41.21
# @bdd-hash: 20c35379e1bb

Feature: engines/common
  作为本仓维护者
  我需要 src/engines/common.ts 的对外行为被规格化描述
  以便版本切片发布时复核该文件的外部契约是否被无意破坏

  Scenario: 【现状】engines/common 的导出面与锚点一致
    Given 源码文件 "src/engines/common.ts" 存在于当前工作树
    And 其导出面包含 `DDG_HTML_URL`、`DDG_LITE_URL`、`BING_URL`、`TAVILY_URL`、`FIRECRAWL_URL`、`PARALLEL_URL`
    When 运行本仓门禁测试（含 bdd-anchors 核对）
    Then 镜像 bdd/engines/common.feature 的锚点与源码导出一一对应

  Scenario: 【现状】engines/common 的镜像随版本切片发布
    Given 版本阶梯把该文件安排在 0.41.21（rc 首版 0.41.21-rc.1）
    When 该版本发布
    Then 镜像与本切片同 commit 进入发布物
