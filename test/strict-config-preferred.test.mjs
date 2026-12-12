// 0.41.4（改动 1）四种「首选引擎来源」组合的行为契约。
//
// 背景：`preferred` 有两个来源 —— 模型真传的 `request.engine`（显式点名）与设置里的
// `cfg.provider`（配置来源）。旧版把两者合并成一个 preferred，出处丢失，于是配置来源
// 失败后也被当成严格请求：chain 里只有它自己，报错还写 "because you named it explicitly"。
// 而系统提示词明写 "If the preferred engine fails, fallback uses: …"。
//
// 四种组合（spec §改动 1 / tasks T1.6）：
//   ① 不传 engine            → 配置来源，**必须**回退
//   ② 传 engine:"bing"       → 显式点名，**不得**回退（除非 allowFallback）
//   ③ 传 engine:"baidu_browser" → 显式点名浏览器档，**不得**回退
//   ④ 传 engine + allowFallback:true → 显式点名 + 明确允许，**必须**回退
//
// 为了离线确定性，凡「必须回退」的用例都把首选引擎设成必然失败的 baidu（无 key），
// 断言实际换到了别的引擎；凡「不得回退」的用例都断言报错里出现严格模式文案。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const mod = await import('file://' + path.join(here, '..', 'lib', 'index.js').replace(/\\/g, '/'))

/** 永不满足的 Proxy：任何属性/调用都返回它自己（除 thenable 陷阱）。 */
function permissive() {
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

/**
 * 挂载插件并取回 search provider。
 * `browserTierOpen` 控制浏览器档门控是否打开（依赖探测就绪）。
 */
function mount(config, { browserTierOpen = false } = {}) {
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
  const browserService = () => (browserTierOpen ? permissive() : undefined)
  const ctx = new Proxy(sctx, {
    get(obj, prop) {
      if (prop === 'inject') return () => () => {}
      // settings 必须**不可见**：permissive 代理的 `.catch` 是 undefined（防 thenable 陷阱），
      // 插件的 trip 路径会调 settings.mutate(...).catch(...) → uncaughtException 污染整个文件。
      // 拿不到 settings 正是「trip 仅内存态」的真实分支（同 manual-engines-scope.test.mjs）。
      if (prop === 'get') {
        return (name) => (name === 'credentials' ? null : name === 'settings' ? undefined : name === 'browser-fetch' ? browserService() : permissive())
      }
      if (prop === 'reflect') {
        return { get: (name) => (name === 'settings' ? undefined : name === 'browser-fetch' ? browserService() : undefined) }
      }
      if (prop in obj) return obj[prop]
      return permissive()
    },
  })
  try { mod.apply(ctx, config) } catch {}
  assert.ok(provider, 'provider 未注册')
  return provider
}

/** 跑一次搜索，返回 { thrown, res }。 */
async function run(provider, request) {
  let thrown = null
  let res = null
  try { res = await provider.search(request) } catch (error) { thrown = error }
  return { thrown, res, msg: String(thrown?.message ?? '') }
}

const clearKeys = () => {
  const saved = {}
  for (const k of ['BAIDU_API_KEY', 'WEB_SEARCH_API_KEY']) { saved[k] = process.env[k]; delete process.env[k] }
  return () => { for (const [k, v] of Object.entries(saved)) { if (v === undefined) delete process.env[k]; else process.env[k] = v } }
}

// ① 不传 engine → 配置来源 → 必须回退
test('① 不传 engine（配置来源）失败后必须回退到别的引擎', async () => {
  const restore = clearKeys()
  try {
    const provider = mount({ provider: 'baidu' })
    const { thrown, res, msg } = await run(provider, { query: 'ntstatus 0xE0000008' })
    assert.equal(thrown, null, `配置来源失败后仍抛错：${msg}`)
    const used = res?.provider ?? res?.engine
    assert.notEqual(used, 'baidu', '没有换引擎（baidu 无 key 不可能成功）')
    assert.ok((res?.sources?.length ?? 0) > 0, '结果为空')
  } finally { restore() }
})

// ② 传 engine:"bing" → 显式点名 → 不得回退。
// 为了让 bing 必然失败，用 timeRange 路径的严格性 + 断网不可控，这里改判**源码契约下的行为**：
// 用一个必然失败且不带 key 的显式引擎 baidu，断言报错是严格模式文案（说明 chain 只有它）。
test('② 传 engine（显式点名）失败后不得静默换引擎', async () => {
  const restore = clearKeys()
  try {
    const provider = mount({ provider: 'bing' })
    const { thrown, msg } = await run(provider, { query: 'ntstatus 0xE0000008', engine: 'baidu' })
    assert.ok(thrown, '显式点名的引擎失败却没有报错（静默换了引擎？）')
    assert.match(msg, /no fallback was attempted because you named it explicitly/,
      `显式点名失败未走严格报错：${msg}`)
    assert.match(msg, /engine "baidu"/, `报错未点名被请求的引擎：${msg}`)
  } finally { restore() }
})

// ③ 传 engine:"baidu_browser" → 显式点名浏览器档 → 门控关时明确报错，不静默换引擎
test('③ 传浏览器档 engine 且门控关时明确报错，不静默换引擎', async () => {
  const provider = mount({ provider: 'bing', browserTierEnabled: true }, { browserTierOpen: false })
  const { thrown, msg } = await run(provider, { query: 'test', engine: 'baidu_browser' })
  assert.ok(thrown, '浏览器档门控关却没报错（静默换引擎？）')
  assert.ok(/browser/i.test(msg), `报错未提及浏览器档：${msg}`)
  assert.ok(!/no fallback was attempted/.test(msg), `不该走到「未尝试回退」文案（门控应在更早处拦）：${msg}`)
})

// ④ 传 engine + allowFallback:true → 显式点名 + 明确允许 → 必须回退
test('④ 显式点名 + allowFallback:true 时允许回退到别的引擎', async () => {
  const restore = clearKeys()
  try {
    const provider = mount({ provider: 'bing' })
    const { thrown, res, msg } = await run(provider, { query: 'ntstatus 0xE0000008', engine: 'baidu', allowFallback: true })
    assert.equal(thrown, null, `显式允许回退却仍抛错：${msg}`)
    const used = res?.provider ?? res?.engine
    assert.notEqual(used, 'baidu', '没有换引擎（allowFallback 未生效）')
    assert.ok((res?.sources?.length ?? 0) > 0, '结果为空')
  } finally { restore() }
})
