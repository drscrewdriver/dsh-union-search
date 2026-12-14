# @bdd-source: src/util/http.ts
# @bdd-anchor: AlpnFetchResponse
# @bdd-anchor: alpnHttpsAgent
# @bdd-anchor: httpsLikeFetch
# @bdd-anchor: proxyHealthKey
# @bdd-anchor: resetProxyHealth
# @bdd-anchor: usableProxies
# @bdd-ladder: 0.41.78
# @bdd-hash: a020da6a1723

Feature: util/http
  作为本仓维护者
  我需要 src/util/http.ts 的对外行为被规格化描述
  以便版本切片发布时复核该文件的外部契约是否被无意破坏

  Scenario: 【现状】util/http 的导出面与锚点一致
    Given 源码文件 "src/util/http.ts" 存在于当前工作树
    And 其导出面包含 `AlpnFetchResponse`、`alpnHttpsAgent`、`httpsLikeFetch`、`proxyHealthKey`、`resetProxyHealth`、`usableProxies`
    When 运行本仓门禁测试（含 bdd-anchors 核对）
    Then 镜像 bdd/util/http.feature 的锚点与源码导出一一对应

  Scenario: 【现状】util/http 的镜像随版本切片发布
    Given 版本阶梯把该文件安排在 0.41.78（rc 首版 0.41.78-rc.1）
    When 该版本发布
    Then 镜像与本切片同 commit 进入发布物
