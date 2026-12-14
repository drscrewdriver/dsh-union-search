# @bdd-source: src/engines/free/agy.ts
# @bdd-anchor: AGY_DEFAULT_MODEL
# @bdd-anchor: AGY_TIMEOUT_MS
# @bdd-anchor: commandOnPath
# @bdd-anchor: parseAgyEnvelope
# @bdd-anchor: searchAgy
# @bdd-ladder: 0.41.22
# @bdd-hash: 615fc9fec475

Feature: engines/free/agy
  作为本仓维护者
  我需要 src/engines/free/agy.ts 的对外行为被规格化描述
  以便版本切片发布时复核该文件的外部契约是否被无意破坏

  Scenario: 【现状】engines/free/agy 的导出面与锚点一致
    Given 源码文件 "src/engines/free/agy.ts" 存在于当前工作树
    And 其导出面包含 `AGY_DEFAULT_MODEL`、`AGY_TIMEOUT_MS`、`commandOnPath`、`parseAgyEnvelope`、`searchAgy`
    When 运行本仓门禁测试（含 bdd-anchors 核对）
    Then 镜像 bdd/engines/free/agy.feature 的锚点与源码导出一一对应

  Scenario: 【现状】engines/free/agy 的镜像随版本切片发布
    Given 版本阶梯把该文件安排在 0.41.22（rc 首版 0.41.22-rc.1）
    When 该版本发布
    Then 镜像与本切片同 commit 进入发布物
