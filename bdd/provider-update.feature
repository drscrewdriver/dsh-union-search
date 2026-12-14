# @bdd-source: src/provider-update.ts
# @bdd-anchor: PLUGIN_VERSION
# @bdd-anchor: NPM_REGISTRY_URL
# @bdd-anchor: PLUGIN_NPM_URL
# @bdd-anchor: PLUGIN_REPO_URL
# @bdd-anchor: fetchLatestVersion
# @bdd-anchor: verifyInstalledVersion
# @bdd-ladder: 0.41.75
# @bdd-hash: 125f880532e2

Feature: provider-update
  作为本仓维护者
  我需要 src/provider-update.ts 的对外行为被规格化描述
  以便版本切片发布时复核该文件的外部契约是否被无意破坏

  Scenario: 【现状】provider-update 的导出面与锚点一致
    Given 源码文件 "src/provider-update.ts" 存在于当前工作树
    And 其导出面包含 `PLUGIN_VERSION`、`NPM_REGISTRY_URL`、`PLUGIN_NPM_URL`、`PLUGIN_REPO_URL`、`fetchLatestVersion`、`verifyInstalledVersion`
    When 运行本仓门禁测试（含 bdd-anchors 核对）
    Then 镜像 bdd/provider-update.feature 的锚点与源码导出一一对应

  Scenario: 【现状】provider-update 的镜像随版本切片发布
    Given 版本阶梯把该文件安排在 0.41.75（rc 首版 0.41.75-rc.1）
    When 该版本发布
    Then 镜像与本切片同 commit 进入发布物
