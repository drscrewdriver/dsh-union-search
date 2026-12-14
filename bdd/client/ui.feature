# @bdd-source: src/client/ui.ts
# @bdd-anchor: BRIDGE_PREFIX
# @bdd-anchor: NS
# @bdd-anchor: I18N
# @bdd-anchor: tt
# @bdd-anchor: PLUGIN_VERSION
# @bdd-anchor: ENGINES
# @bdd-ladder: 0.41.16
# @bdd-hash: 9fe9671d5cf3

Feature: client/ui
  作为本仓维护者
  我需要 src/client/ui.ts 的对外行为被规格化描述
  以便版本切片发布时复核该文件的外部契约是否被无意破坏

  Scenario: 【现状】client/ui 的导出面与锚点一致
    Given 源码文件 "src/client/ui.ts" 存在于当前工作树
    And 其导出面包含 `BRIDGE_PREFIX`、`NS`、`I18N`、`tt`、`PLUGIN_VERSION`、`ENGINES`
    When 运行本仓门禁测试（含 bdd-anchors 核对）
    Then 镜像 bdd/client/ui.feature 的锚点与源码导出一一对应

  Scenario: 【现状】client/ui 的镜像随版本切片发布
    Given 版本阶梯把该文件安排在 0.41.16（rc 首版 0.41.16-rc.1）
    When 该版本发布
    Then 镜像与本切片同 commit 进入发布物
