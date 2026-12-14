# @bdd-source: src/settings.ts
# @bdd-anchor: Config
# @bdd-anchor: LEGACY_MIGRATABLE_KEYS
# @bdd-anchor: dshHomeDir
# @bdd-anchor: parseLegacyScalar
# @bdd-anchor: parseLegacyFreeSearchSection
# @bdd-anchor: readLegacyFreeSearchSection
# @bdd-ladder: 0.41.77
# @bdd-hash: 1d2d613e5a50

Feature: settings
  作为本仓维护者
  我需要 src/settings.ts 的对外行为被规格化描述
  以便版本切片发布时复核该文件的外部契约是否被无意破坏

  Scenario: 【现状】settings 的导出面与锚点一致
    Given 源码文件 "src/settings.ts" 存在于当前工作树
    And 其导出面包含 `Config`、`LEGACY_MIGRATABLE_KEYS`、`dshHomeDir`、`parseLegacyScalar`、`parseLegacyFreeSearchSection`、`readLegacyFreeSearchSection`
    When 运行本仓门禁测试（含 bdd-anchors 核对）
    Then 镜像 bdd/settings.feature 的锚点与源码导出一一对应

  Scenario: 【现状】settings 的镜像随版本切片发布
    Given 版本阶梯把该文件安排在 0.41.77（rc 首版 0.41.77-rc.1）
    When 该版本发布
    Then 镜像与本切片同 commit 进入发布物
