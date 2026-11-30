// 显式引擎 = 严格请求（0.22.0-rc.6）
// 覆盖：点名引擎失败不静默换引擎 / allowFallback:true 才换 / auto 不受影响
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { routeEngines, EXPLICIT_ONLY_ENGINES } from '../lib/index.js'

// 直接测路由层：显式引擎在 chain 里是否独占
test('路由层：显式引擎不带 fallback 时链里只有它自己（strict 语义的地基）', () => {
  // routeEngines 是 auto 路由用的；显式链由 index.ts 拼装。
  // 这里验证的是前提：其他引擎确实存在于 enabled 集合里，
  // 所以「strict 生效」不是因为没有可回退项，而是因为我们主动没拼进去。
  const autoChain = routeEngines('test', {})
  assert.ok(autoChain.length > 1, 'auto 链应有多引擎（否则 strict 测试无意义）')
})

test('EXPLICIT_ONLY_ENGINES 仍被排除在 auto 链外（不被本轮改动影响）', () => {
  const chain = routeEngines('深度求索', {})
  for (const id of EXPLICIT_ONLY_ENGINES) {
    assert.ok(!chain.includes(id), `${id} 不该进 auto 链`)
  }
})

// 行为契约（源码级）：确认严格分支与 allowFallback 分支都存在
test('源码契约：显式引擎的链默认不追加 others，allowFallback 才追加', async () => {
  const fs = await import('node:fs')
  const src = fs.readFileSync(new URL('../src/index.ts', import.meta.url), 'utf8')
  // 必须有 allowFallback 判据
  assert.match(src, /const allowFallback = request\.allowFallback === true/, '缺少 allowFallback 读取')
  // others 必须由 allowFallback 三元控制
  assert.match(src, /const others = allowFallback\s*\n?\s*\?/, 'others 未受 allowFallback 控制')
  // 必须存在「显式失败不静默换引擎」的报错分支
  assert.match(src, /no fallback was attempted because you named it explicitly/, '缺少显式失败的明确报错')
  // 报错必须给出可执行的下一步
  assert.match(src, /allowFallback:true to let another engine substitute/, '报错缺少 allowFallback 提示')
})

// 0.22.0-rc.7 补漏：timeRange 分支同样受 allowFallback 控制
// 背景：rc.6 只堵了 `else`（无 timeRange）分支，`if (timeRange)` 分支仍无条件拼
// [otherTime, noTime]。而 baidu_browser/so360_browser/sogou_browser 不在 TIME_ENGINES
// 里 → 落进 noTime 排最后 → `engine=baidu_browser` + timeRange 会先跑 exa 并成功，
// 静默替换用户点名的引擎。
test('源码契约：timeRange 分支也受 allowFallback 控制（rc.7 补漏）', async () => {
  const fs = await import('node:fs')
  const src = fs.readFileSync(new URL('../src/index.ts', import.meta.url), 'utf8')
  // 两个分支各自读一次 allowFallback（不是共用外层变量）
  const reads = src.match(/const allowFallback = request\.allowFallback === true/g) || []
  assert.ok(reads.length >= 2, `timeRange 分支未读取 allowFallback（只找到 ${reads.length} 处）`)
  // timeRange 分支的严格模式只能包含点名的那个引擎
  assert.match(src, /chain = preferredFirst;/, '缺少 timeRange 严格模式（chain = preferredFirst）')
  // 严格模式下不得再把 otherTime/noTime 拼进去：
  // 在 timeRange 块内部，拼接语句必须位于 `if (allowFallback) {` 之后、
  // 且 timeRange 块里必须出现 `} else {` + `chain = preferredFirst;` 这一对。
  const block = src.slice(
    src.indexOf('if (timeRange) {'),
    src.indexOf('chain = [...preferredFirst, ...others]'),
  )
  assert.ok(block.length > 0, '未找到 timeRange 块')
  const openIdx = block.indexOf('if (allowFallback) {')
  const concatIdx = block.indexOf('chain = [...preferredFirst, ...otherTime, ...noTime];')
  const strictIdx = block.indexOf('chain = preferredFirst;')
  assert.ok(openIdx >= 0, 'timeRange 块内缺少 allowFallback 分支')
  assert.ok(concatIdx > openIdx, 'otherTime/noTime 拼接必须在 allowFallback 分支内')
  assert.ok(strictIdx > concatIdx, '缺少严格模式分支（chain = preferredFirst）')
})

test('TIME_ENGINES 不含任何 browser 系引擎（这就是漏的成因，防止有人误加）', async () => {
  const { TIME_ENGINES } = await import('../lib/index.js')
  for (const id of ['baidu_browser', 'so360_browser', 'sogou_browser']) {
    assert.ok(!TIME_ENGINES.includes(id), `${id} 不该进 TIME_ENGINES（browser SERP 不支持时间过滤）`)
  }
})
