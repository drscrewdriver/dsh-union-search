# @bdd-source: src/engines/model/gemini.ts
# @bdd-anchor: GEMINI_DEFAULT_MODEL
# @bdd-anchor: GEMINI_DEFAULT_BASE_URL
# @bdd-anchor: geminiInteractionsUrl
# @bdd-anchor: searchGemini
# @bdd-ladder: 0.41.64
# @bdd-hash: a4ee52ee80cd

Feature: engines/model/gemini
  作为本仓维护者
  我需要 src/engines/model/gemini.ts 的对外行为被规格化描述
  以便版本切片发布时复核该文件的外部契约是否被无意破坏

  Scenario: 【现状】engines/model/gemini 的导出面与锚点一致
    Given 源码文件 "src/engines/model/gemini.ts" 存在于当前工作树
    And 其导出面包含 `GEMINI_DEFAULT_MODEL`、`GEMINI_DEFAULT_BASE_URL`、`geminiInteractionsUrl`、`searchGemini`
    When 运行本仓门禁测试（含 bdd-anchors 核对）
    Then 镜像 bdd/engines/model/gemini.feature 的锚点与源码导出一一对应

  Scenario: 【现状】engines/model/gemini 的镜像随版本切片发布
    Given 版本阶梯把该文件安排在 0.41.64（rc 首版 0.41.64-rc.1）
    When 该版本发布
    Then 镜像与本切片同 commit 进入发布物
