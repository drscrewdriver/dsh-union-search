// 显式引擎 = 严格请求（0.22.0-rc.6）
// 覆盖：点名引擎失败不静默换引擎 / allowFallback:true 才换 / auto 不受影响
import { test } from 'node:test'
import assert from 'node:assert/strict'
import https from 'node:https'
import { EventEmitter } from 'node:events'
import { Readable } from 'node:stream'
import { apply, clearCooldown, routeEngines, EXPLICIT_ONLY_ENGINES } from '../lib/index.js'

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
  // 必须有 allowFallback 判据。
  // 0.41.4（改动 1）起读取式改为「显式传 allowFallback **或** 首选引擎不是显式点名」：
  // 设置里的首选引擎（cfg.provider）失败后必须走回退链，与系统提示词一致。
  assert.match(src, /const allowFallback = request\.allowFallback === true \|\| !preferredIsExplicit/, '缺少 allowFallback 读取（含 provenance 判据）')
  // others 必须由 allowFallback 三元控制
  assert.match(src, /const others = allowFallback\s*\n?\s*\?/, 'others 未受 allowFallback 控制')
  // 必须存在「显式失败不静默换引擎」的报错分支
  assert.match(src, /no fallback was attempted because you named it explicitly/, '缺少显式失败的明确报错')
  // 报错必须给出可执行的下一步
  assert.match(src, /allowFallback:true to let another engine substitute/, '报错缺少 allowFallback 提示')
})

// 0.41.4（改动 1）：出处必须保留 —— 设置里的首选引擎 ≠ 显式点名。
// 回退这一条即失败：去掉 explicitEngine/preferredIsExplicit，两个来源又会合并成一个 preferred，
// 配置来源重新被当成严格请求（就是本 bug 本身）。
test('源码契约：首选引擎出处被拆开，严格分支只认显式点名', async () => {
  const fs = await import('node:fs')
  const src = fs.readFileSync(new URL('../src/index.ts', import.meta.url), 'utf8')
  // ① 有出处标记
  assert.match(src, /const explicitEngine =/, '缺少 explicitEngine（出处被合并回去了）')
  assert.match(src, /const preferredIsExplicit = explicitEngine !== null/, '缺少 preferredIsExplicit 定义')
  // ② preferred 由 explicitEngine 兜底 cfg.provider，而不是把两者混在一起
  // 0.41.85（R8）：preferred 改为 let —— slot/network 选择驱动时（显式 engine 缺省）在层级判定之后被置为 "auto"，
  // 出处分层本身不变（仍是 explicitEngine ?? cfg.provider ?? "bing"）。
  assert.match(src, /let preferred = explicitEngine \?\? cfg\.provider \?\? "bing"/, 'preferred 未按出处分层')
  // ③ 严格分支带 preferredIsExplicit 判据
  assert.match(src, /if \(preferredIsExplicit && preferred !== "auto"/, '严格分支未加 preferredIsExplicit 判据')
  // ④ 链尾有「配置来源」的诚实文案（不再冒充"你点名的"）
  assert.match(src, /\(configured as your preferred engine\)/, '缺少配置来源的诚实报错文案')
  assert.match(src, /fallback chain exhausted: \$\{tried\}/, '链尾报错未列出已试引擎')
})

// 0.41.4（改动 1）：配置来源必须回退 —— 行为级断言，不只看源码字符串。
// 用桩 ctx 真挂载插件，首选引擎设为必然失败的 baidu（无 key），断言：
//   ① 不抛「no fallback was attempted」；② 实际换过引擎；③ 结果非空。
// 回退这一条（把 preferredIsExplicit 判据去掉）→ 立刻变红。
test('行为契约：配置来源（cfg.provider）的首选引擎失败后必须走回退链', async () => {
  const path = await import('node:path')
  const { fileURLToPath } = await import('node:url')
  const here = path.dirname(fileURLToPath(import.meta.url))
  const mod = await import('file://' + path.join(here, '..', 'lib', 'index.js').replace(/\\/g, '/'))

  const saved = { BAIDU_API_KEY: process.env.BAIDU_API_KEY, WEB_SEARCH_API_KEY: process.env.WEB_SEARCH_API_KEY }
  delete process.env.BAIDU_API_KEY
  delete process.env.WEB_SEARCH_API_KEY

  const permissive = () => {
    const fn = function () { return permissive() }
    return new Proxy(fn, {
      get(t, p) {
        if (typeof p === 'symbol') return Reflect.get(t, p)
        if (p === 'then' || p === 'catch' || p === 'finally') return undefined
        if (p === 'toString' || p === 'valueOf') return () => ''
        return permissive()
      },
      set: () => true,
      has: () => true,
      apply: () => permissive(),
    })
  }

  let provider = null
  const sctx = {
    effect: (fn) => { try { fn() } catch {} return () => {} },
    tools: { register: () => () => {} },
    systemPrompt: { section: () => () => {}, getSectionOrder: () => 100 },
    logger: { info() {}, warn() {}, error() {}, debug() {} },
    web: {
      config: {},
      listProviders: () => [],
      registerSearchProvider: (p) => { provider = p; return () => {} },
      registerFetchProvider: () => () => {},
    },
  }
  const ctx = new Proxy(sctx, {
    get(obj, prop) {
      if (prop === 'inject') return () => () => {}
      if (prop === 'get') return (name) => (name === 'credentials' ? null : permissive())
      if (prop === 'reflect') return { get: () => undefined }
      if (prop in obj) return obj[prop]
      return permissive()
    },
  })

  try {
    try { mod.apply(ctx, { provider: 'baidu' }) } catch {}
    assert.ok(provider, 'provider 未注册')

    let thrown = null
    let res = null
    try { res = await provider.search({ query: 'ntstatus 0xE0000008' }) } catch (error) { thrown = error }

    const msg = String(thrown?.message ?? '')
    assert.ok(!/no fallback was attempted because you named it explicitly/.test(msg),
      `配置来源被当成显式点名，回退链没跑：${msg}`)
    assert.equal(thrown, null, `配置来源失败后仍抛错（回退链未兜住）：${msg}`)
    const used = res?.provider ?? res?.engine
    assert.notEqual(used, 'baidu', '没有换引擎：baidu 无 key 不可能成功，说明桩失效或未回退')
    assert.ok((res?.sources?.length ?? 0) > 0, '回退成功但结果为空')
  } finally {
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k]; else process.env[k] = v
    }
  }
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

test('Auto prefers keyless Parallel only for English developer lookups and falls back to Bing', async t => {
  const calls = []
  const config = { provider: 'auto', cache: false, cacheTtl: 5 }
  const saved = process.env.PARALLEL_API_KEY
  delete process.env.PARALLEL_API_KEY
  t.after(() => {
    if (saved !== undefined) process.env.PARALLEL_API_KEY = saved
    clearCooldown('parallel')
  })
  let limited = false
  t.mock.method(globalThis, 'fetch', async url => {
    calls.push(new URL(url).hostname)
    const text = JSON.stringify({ results: [{ url: 'https://example.org/doc' }] })
    return limited ? new Response('', { status: 429 }) : Response.json({ result: { content: [{ type: 'text', text }] } })
  })
  t.mock.method(https, 'request', (url, opts, cb) => {
    calls.push(url.hostname)
    const query = url.searchParams.get('q')
    const html = '<li class="b_algo"><h2><a href="https://example.org/">' + query + '</a></h2></li>' + ' '.repeat(600)
    return Object.assign(new EventEmitter(), { setTimeout() {}, end() {
      cb(Object.assign(Readable.from([Buffer.from(html)]), { statusCode: 200, headers: {} }))
    } })
  })
  let provider
  const web = { registerSearchProvider(p) { provider = p }, registerFetchProvider() {}, searchProviderId: 'ddg', fetchProviderId: 'existing' }
  apply({ web, get() {}, inject() {}, effect() {}, logger: { info() {}, warn() {}, debug() {}, error() {} } }, config)
  const query = 'Python asyncio TaskGroup documentation'
  const check = async (args, ...hosts) => {
    calls.length = 0
    await provider.search({ query, maxResults: 5, ...args })
    assert.deepEqual(calls, hosts)
  }
  const bing = 'www.bing.com', parallel = 'search.parallel.ai'
  await check({}, parallel)
  await check({ slot: 'web', network: 'cn' }, bing)
  await check({ query: 'Python API 文档' }, bing)
  await check({ query: 'Rust removal from a bicycle' }, bing)
  await check({ engine: 'bing' }, bing)
  config.provider = 'bing'
  await check({}, bing)
  config.provider = 'auto'
  config.disabledEngines = ['parallel']
  await check({}, bing)
  config.disabledEngines = []
  config.fallbackOrder = ['bing', 'exa']
  await check({}, bing)
  config.fallbackOrder = []
  config.cache = true
  await check({}, parallel)
  await check({})
  await check({ engine: 'bing' }, bing)
  config.parallelApiKey = 'fixture'
  await check({}, bing)
  config.cache = false
  delete config.parallelApiKey
  limited = true
  await check({}, parallel, bing)
  await check({}, bing)
})
