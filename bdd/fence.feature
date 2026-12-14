# @bdd-source: src/fence.ts
# @bdd-anchor: HostAdmission
# @bdd-anchor: FenceMode
# @bdd-anchor: isLoopbackRequest
# @bdd-anchor: fenceMode
# @bdd-anchor: readService
# @bdd-anchor: probeHostAdmission
# @bdd-ladder: 0.41.69
# @bdd-hash: c6c484570ed2

Feature: fence
  作为本仓维护者
  我需要 src/fence.ts 的对外行为被规格化描述
  以便版本切片发布时复核该文件的外部契约是否被无意破坏

  Scenario: 【现状】fence 的导出面与锚点一致
    Given 源码文件 "src/fence.ts" 存在于当前工作树
    And 其导出面包含 `HostAdmission`、`FenceMode`、`isLoopbackRequest`、`fenceMode`、`readService`、`probeHostAdmission`
    When 运行本仓门禁测试（含 bdd-anchors 核对）
    Then 镜像 bdd/fence.feature 的锚点与源码导出一一对应

  Scenario: 【现状】fence 的镜像随版本切片发布
    Given 版本阶梯把该文件安排在 0.41.69（rc 首版 0.41.69-rc.1）
    When 该版本发布
    Then 镜像与本切片同 commit 进入发布物
