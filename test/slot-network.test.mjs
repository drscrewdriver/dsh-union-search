// 0.41.85（R8 / task_8.1+8.2+8.3+8.4）：运行时「按类型(slot) × 地区(network) 指定搜索」。
// 覆盖：解析校验、PREFERRED_SOURCES 与 ENGINE_TAGS 对拍、每个 (slot, network) 格的候选只带对应标签、
// 显式 engine 覆盖/冲突、disabled、browserTierEnabled/门控、无候选报错、global 不走直连（出口层纯函数 + 咽喉行为）。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const mod = await import('file://' + path.join(here, '..', 'lib', 'index.js').replace(/\\/g, '/'))
const {
  SLOT_ORDER, ENGINE_TAGS, ALL_ENGINES, EXPLICIT_ONLY_ENGINES, BROWSER_TIER_ENGINES, TIME_ENGINES,
  PREFERRED_SOURCES, SELECTION_GAP_NOTES,
  parseSlotNetworkSelection, engineMatchesSelection, selectionCacheKey, resolveSelection, formatNoEngineSelectionError,
  resolveEgress, resolveBrowserEgress, browserEgressVerdict, resolvePlatformEgress,
} = mod

/** 与 strict-config-preferred.test.mjs 同款的桩：settings 不可见、web.registerSearchProvider 捕获 provider。 */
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
      if (prop === 'get') return (name) => (name === 'credentials' ? null : name === 'settings' ? undefined : name === 'browser-fetch' ? browserService() : permissive())
      if (prop === 'reflect') return { get: (name) => (name === 'settings' ? undefined : name === 'browser-fetch' ? browserService() : undefined) }
      if (prop in obj) return obj[prop]
      return permissive()
    },
  })
  try { mod.apply(ctx, config) } catch {}
  assert.ok(provider, 'provider 未注册')
  return provider
}
async function run(provider, request) {
  let thrown = null
  let res = null
  try { res = await provider.search(request) } catch (error) { thrown = error }
  return { thrown, res, msg: String(thrown?.message ?? ''), code: thrown?.code }
}
const CN_SLOTS = ['web', 'news', 'baike', 'image', 'video', 'dev']
const GLOBAL_SLOTS = ['web', 'news', 'wiki', 'dev']

test('parse：缺省或仅 network=auto → null（旧路由零回归）', () => {
  assert.equal(parseSlotNetworkSelection(undefined), null)
  assert.equal(parseSlotNetworkSelection({}), null)
  assert.equal(parseSlotNetworkSelection({ network: 'auto' }), null)
  assert.equal(parseSlotNetworkSelection({ slot: '' }), null)
})

test('parse：单值/逗号多值/数组/大小写；只给 network → slot=web', () => {
  assert.deepEqual(parseSlotNetworkSelection({ slot: 'news', network: 'CN' }), { slots: ['news'], network: 'cn' })
  assert.deepEqual(parseSlotNetworkSelection({ slot: 'image, news,image', network: 'global' }), { slots: ['image', 'news'], network: 'global' })
  assert.deepEqual(parseSlotNetworkSelection({ slot: ['video', ' BAIKE '] }), { slots: ['video', 'baike'], network: 'auto' })
  assert.deepEqual(parseSlotNetworkSelection({ network: 'cn' }), { slots: ['web'], network: 'cn' })
  assert.deepEqual(parseSlotNetworkSelection({ network: 'global' }), { slots: ['web'], network: 'global' })
})

test('parse：非法 slot/network/类型 → invalid-selection，并列出合法值', () => {
  for (const bad of [{ slot: 'videos' }, { slot: 42 }, { slot: [] }, { network: 'eu' }, { network: 3 }, { slot: ['news', 7] }]) {
    assert.throws(() => parseSlotNetworkSelection(bad), (e) => {
      assert.equal(e.code, 'invalid-selection')
      assert.match(e.message, /invalid slot\/network selection/)
      return true
    }, JSON.stringify(bad))
  }
  assert.throws(() => parseSlotNetworkSelection({ slot: 'videos' }), /web\|news\|baike\|wiki\|image\|video\|shorts\|dev/)
})

test('PREFERRED_SOURCES：每个条目都带依据/命中率/验证码风险/时延，且与 ENGINE_TAGS 同源对拍', () => {
  let cells = 0
  let entries = 0
  for (const slot of SLOT_ORDER) {
    for (const [network, list] of Object.entries(PREFERRED_SOURCES[slot] ?? {})) {
      cells += 1
      assert.ok(['cn', 'global'].includes(network), `${slot}: bad network key ${network}`)
      assert.ok(Array.isArray(list) && list.length > 0, `${slot}/${network}: empty preferred list`)
      const seen = new Set()
      for (const e of list) {
        entries += 1
        assert.ok(ALL_ENGINES.includes(e.engine), `${slot}/${network}: ${e.engine} is not a registered engine`)
        assert.ok(!seen.has(e.engine), `${slot}/${network}: duplicate ${e.engine}`)
        seen.add(e.engine)
        const tags = ENGINE_TAGS[e.engine]
        assert.equal(tags.slot ?? 'web', slot, `${e.engine} is tagged ${tags.slot ?? 'web'}, listed under ${slot}`)
        assert.equal(tags.network, network, `${e.engine} is tagged ${tags.network}, listed under ${network}`)
        assert.equal(typeof e.evidence, 'string'); assert.ok(e.evidence.length >= 8, `${e.engine}: evidence too thin`)
        assert.equal(typeof e.hitRate, 'string'); assert.ok(e.hitRate.length > 0)
        assert.equal(e.captchaRisk, tags.captcha, `${e.engine}: captchaRisk must come from ENGINE_TAGS`)
        assert.ok(e.latencyMs === null || (typeof e.latencyMs === 'number' && e.latencyMs > 0), `${e.engine}: latencyMs must be null or positive`)
      }
    }
  }
  // 0.41.88（task_4.11）：+video·global（google_video_browser）与 shorts·global（google_shorts_browser）→ 10 格；0.41.89：+image·global（google_image_browser）→ 11 格；0.41.90：news·global 格从 1 条增至 2 条（+google_news_browser，googlenews 仍第一）——格数仍 11，条目数 +1
  assert.equal(cells, 11, `filled cells: ${cells} (web cn+global, news cn+global, baike cn, wiki global, image cn+global, video cn+global, shorts global)`)
  assert.ok(entries >= 20, `only ${entries} entries filled`)
})

test('PREFERRED_SOURCES：顺序取自 spec R8 初版（不是 ALL_ENGINES 的偶然顺序）', () => {
  const ids = (slot, net) => PREFERRED_SOURCES[slot][net].map((e) => e.engine)
  assert.deepEqual(ids('web', 'cn').slice(0, 2), ['bing', 'baidu_browser'])
  assert.deepEqual(ids('web', 'global').slice(0, 4), ['exa', 'tavily', 'searxng', 'ddg'])
  assert.deepEqual(ids('news', 'cn'), ['so360-news', 'sogou_news_browser', 'baidu_news_browser'])
  // 0.41.90：googlenews（RSS）仍第一，google_news_browser（浏览器档，/goto 壳 resolveLinks）第二顺位
  assert.deepEqual(ids('news', 'global'), ['googlenews', 'google_news_browser'])
  assert.deepEqual(ids('baike', 'cn'), ['so360-baike', 'baidu_baike_browser'])
  assert.deepEqual(ids('wiki', 'global'), ['wikipedia'])
  assert.deepEqual(ids('image', 'cn'), ['so360-image', 'baidu_image_browser'])
  assert.deepEqual(ids('video', 'cn'), ['sogou-video', 'bilibili', 'so360_video_browser', 'baidu_video_browser'])
  // 0.41.88（task_4.11）：谷歌视频 / 短视频（2026-12-21 二轮 ego 代理出口实测 E1-ready）成为 global 两格首选
  assert.deepEqual(ids('video', 'global'), ['google_video_browser'])
  assert.deepEqual(ids('shorts', 'global'), ['google_shorts_browser'])
  // 0.41.89：谷歌图片（2026-12-21 真机落盘 udm=2，data-lpage 即源页）成为 image·global 首选
  assert.deepEqual(ids('image', 'global'), ['google_image_browser'])
  // 未登记首选表的格保持空（dev 保持显式点名；shorts·cn 尚无引擎）
  assert.equal(PREFERRED_SOURCES.shorts.cn, undefined)
  assert.equal(PREFERRED_SOURCES.dev.cn, undefined)
})

test('resolveSelection：每个 (slot, network) 组合只解析到带对应标签的引擎（全表扫）', () => {
  for (const slot of SLOT_ORDER) {
    for (const network of ['cn', 'global']) {
      const res = resolveSelection({ slots: [slot], network }, { hasProxy: true })
      for (const id of res.chain) {
        const tags = ENGINE_TAGS[id]
        assert.ok(tags, `${id} has no tags`)
        assert.equal(tags.slot ?? 'web', slot, `${slot}/${network} chain leaked ${id} (slot ${tags.slot ?? 'web'})`)
        assert.equal(tags.network, network, `${slot}/${network} chain leaked ${id} (network ${tags.network})`)
      }
      for (const x of res.excluded) {
        const tags = ENGINE_TAGS[x.engine]
        assert.equal(tags.slot ?? 'web', slot, `exclusion ${x.engine} is outside the cell`)
        assert.equal(tags.network, network, `exclusion ${x.engine} is outside the cell`)
      }
    }
  }
})

test('resolveSelection：自动候选不含未列进首选表的 EXPLICIT_ONLY / CONTINUATION_ONLY 引擎', () => {
  for (const slot of SLOT_ORDER) {
    for (const network of ['cn', 'global']) {
      const listed = new Set((PREFERRED_SOURCES[slot]?.[network] ?? []).map((e) => e.engine))
      const res = resolveSelection({ slots: [slot], network }, { hasProxy: true })
      for (const id of res.chain) {
        if (EXPLICIT_ONLY_ENGINES.includes(id) && !listed.has(id)) assert.fail(`${id} leaked into automatic ${slot}/${network} candidates`)
        assert.ok(!id.includes('bing_browser'), 'continuation-only bing_browser must never be an automatic candidate')
      }
    }
  }
  // dev 槽仍全部显式点名（R8 决策）
  assert.deepEqual(resolveSelection({ slots: ['dev'], network: 'cn' }).chain, [])
  assert.deepEqual(resolveSelection({ slots: ['dev'], network: 'global' }, { hasProxy: true }).chain, [])
})

test('resolveSelection：链序=首选表顺序在前、其后按 ALL_ENGINES 补足非显式专用档', () => {
  const cnWeb = resolveSelection({ slots: ['web'], network: 'cn' }).chain
  assert.deepEqual(cnWeb.slice(0, 3), ['bing', 'baidu_browser', 'so360'])
  assert.ok(cnWeb.includes('deepseek-tools'), 'cn web 的其余非显式档应补在后面')
  assert.ok(!cnWeb.includes('exa'), 'exa 是 global，不得混入 cn')
  // auto：cn 在前、global 在后
  const autoNews = resolveSelection({ slots: ['news'], network: 'auto' }).chain
  assert.deepEqual(autoNews, ['so360-news', 'sogou_news_browser', 'baidu_news_browser', 'googlenews', 'google_news_browser'])
  // 多值 slot：槽的给定顺序就是优先顺序
  const multi = resolveSelection({ slots: ['baike', 'news'], network: 'cn' }).chain
  assert.deepEqual(multi, ['so360-baike', 'baidu_baike_browser', 'so360-news', 'sogou_news_browser', 'baidu_news_browser'])
})

test('resolveSelection：disabledEngines / browserTierOpen / 缺前置 各自排除并写明原因', () => {
  const s = { slots: ['news'], network: 'cn' }
  let r = resolveSelection(s, { disabledEngines: ['so360-news'] })
  assert.deepEqual(r.chain, ['sogou_news_browser', 'baidu_news_browser'])
  assert.equal(r.excluded[0].engine, 'so360-news'); assert.equal(r.excluded[0].reason, 'disabled')

  // 浏览器档门控关（browserTierEnabled=false 会由 effectiveDisabledEngines 并入 disabled，这里单测另一路）
  r = resolveSelection(s, { browserTierOpen: false, gateReason: 'browser tier is off - turn the browser-free switch back on' })
  assert.deepEqual(r.chain, ['so360-news'])
  assert.deepEqual(r.excluded.map((x) => [x.engine, x.reason]), [['sogou_news_browser', 'browser-tier-unavailable'], ['baidu_news_browser', 'browser-tier-unavailable']])
  assert.match(r.excluded[0].detail, /browser tier is off/)

  r = resolveSelection(s, { missingPrereq: (id) => id === 'sogou_news_browser' })
  assert.deepEqual(r.chain, ['so360-news', 'baidu_news_browser'])
  assert.deepEqual(r.excluded.map((x) => [x.engine, x.reason]), [['sogou_news_browser', 'missing-prerequisite']])
})

test('resolveSelection：显式 network=global 只留有出口通路的引擎；无代理候选 → egress-unavailable', () => {
  const withProxy = resolveSelection({ slots: ['web'], network: 'global' }, { hasProxy: true })
  assert.ok(withProxy.chain.includes('ddg'))
  for (const id of ['exa', 'tavily', 'searxng', 'anysearch', 'keenable', 'firecrawl', 'parallel']) {
    assert.ok(!withProxy.chain.includes(id), `${id} 走进程全局 fetch，不算强制外部出口候选`)
    const x = withProxy.excluded.find((e) => e.engine === id)
    assert.ok(x, `${id} 应出现在 excluded（带原因）`)
    assert.equal(x.reason, 'no-proxy-path')
  }
  const noProxy = resolveSelection({ slots: ['web'], network: 'global' }, { hasProxy: false })
  assert.deepEqual(noProxy.chain, [])
  assert.ok(noProxy.excluded.length > 0)
  assert.ok(noProxy.excluded.every((x) => x.reason === 'egress-unavailable'), JSON.stringify(noProxy.excluded))
  // 显式 network=cn 不受 hasProxy 影响（直连）
  assert.ok(resolveSelection({ slots: ['web'], network: 'cn' }, { hasProxy: false }).chain.includes('bing'))
})

test('formatNoEngineSelectionError：写出选择、每个被拦原因、已知缺口与「不回退」承诺', () => {
  const res = resolveSelection({ slots: ['image'], network: 'global' }, { hasProxy: false })
  const msg = formatNoEngineSelectionError(res)
  assert.match(msg, /^no-engine-for-selection: slot=image network=global/)
  assert.match(msg, /blocked candidates: /)
  // 0.41.89：谷歌图片已是 live 候选——无代理时如实报 egress-unavailable（不再说未注册）
  assert.match(msg, /google_image_browser \[egress-unavailable: /)
  assert.match(msg, /nothing outside the requested selection was tried \(no silent fallback to web or to another region\)/)
  assert.deepEqual(resolveSelection({ slots: ['image'], network: 'global' }, { hasProxy: true }).chain, ['google_image_browser'])
  // 已登记的已知缺口仍照写（baike·global 只有缺口说明）
  const gapMsg = formatNoEngineSelectionError(resolveSelection({ slots: ['baike'], network: 'global' }, { hasProxy: false }))
  assert.match(gapMsg, /known gaps: .*no global-network baike engine is registered/)
  // 0.41.88：shorts·global / video·global 已有 live 候选；无代理候选时如实以 egress-unavailable 排除（不假装缺引擎）
  const shortsG = resolveSelection({ slots: ['shorts'], network: 'global' }, { hasProxy: false })
  assert.deepEqual(shortsG.notes, [])
  assert.deepEqual(shortsG.chain, [])
  assert.deepEqual(shortsG.excluded.map((x) => [x.engine, x.reason]), [['google_shorts_browser', 'egress-unavailable']])
  assert.match(formatNoEngineSelectionError(shortsG), /google_shorts_browser \[egress-unavailable: /)
  const videoG = resolveSelection({ slots: ['video'], network: 'global' }, { hasProxy: false })
  assert.deepEqual(videoG.excluded.map((x) => [x.engine, x.reason]), [['google_video_browser', 'egress-unavailable']])
  assert.doesNotMatch(formatNoEngineSelectionError(videoG), /google_video_browser is not registered yet/)
  // 有代理候选时是可用候选
  assert.deepEqual(resolveSelection({ slots: ['video'], network: 'global' }, { hasProxy: true }).chain, ['google_video_browser'])
  assert.deepEqual(resolveSelection({ slots: ['shorts'], network: 'global' }, { hasProxy: true }).chain, ['google_shorts_browser'])
})

test('cache：选择不同 → 缓存键片段不同；缺省无片段', () => {
  const a = selectionCacheKey({ slots: ['news'], network: 'cn' })
  const b = selectionCacheKey({ slots: ['news'], network: 'global' })
  const c = selectionCacheKey({ slots: ['news', 'image'], network: 'cn' })
  assert.notEqual(a, b); assert.notEqual(a, c)
  assert.equal(a, 'sel:news:cn')
  assert.equal(typeof engineMatchesSelection('so360-news', { slots: ['news'], network: 'cn' }), 'boolean')
  assert.equal(engineMatchesSelection('so360-news', { slots: ['news'], network: 'global' }), false)
  assert.equal(engineMatchesSelection('so360-news', { slots: ['news'], network: 'auto' }), true)
  assert.equal(engineMatchesSelection('nope', { slots: ['news'], network: 'auto' }), false)
})

// ───────────────── 地区=出口（task_8.2）纯函数层 ─────────────────
test('出口：regionEgress=direct 覆盖引擎默认 proxy（cn 直连）；proxy 覆盖默认 direct（global 强制代理）', () => {
  // ddg 默认 proxy，有 httpsProxy 时平时走代理
  const proxyCfg = { httpsProxy: 'http://127.0.0.1:7890' }
  assert.ok(resolveEgress(proxyCfg, 'ddg'), '前提：ddg 默认 proxy 且 httpsProxy 可用')
  assert.equal(resolveEgress({ ...proxyCfg, regionEgress: 'direct' }, 'ddg'), undefined, 'cn 直连：即使默认表是 proxy 也不走代理')
  assert.equal(resolveEgress({ ...proxyCfg, regionEgress: 'direct' }, 'yahoo'), undefined)
  // googlenews 默认 proxy；regionEgress=proxy 时无 httpsProxy → undefined（由咽喉/调用方判无出口，不会直连）
  assert.equal(resolveEgress({ regionEgress: 'proxy' }, 'googlenews'), undefined)
  const p = resolveEgress({ ...proxyCfg, regionEgress: 'proxy' }, 'googlenews')
  assert.ok(p && p.proxy && p.proxy.host === '127.0.0.1' && p.proxy.port === 7890)
  // 非默认档（searxng 未在 DEFAULT_EGRESS）：显式表可写 proxy，regionEgress=direct 时仍直连
  assert.equal(resolveEgress({ ...proxyCfg, engineEgress: { ddg: 'proxy' }, regionEgress: 'direct' }, 'ddg'), undefined)
  // NEVER_PROXY 硬闸优先于 regionEgress=proxy（国内档标 cn，不进 global 候选，硬闸只是双保险）
  assert.equal(resolveEgress({ ...proxyCfg, regionEgress: 'proxy' }, 'so360'), undefined)
})

test('出口：浏览器层同口径（cn 强制 direct / global 强制 proxy；无候选 → proxy-required 不静默直连）', () => {
  const b = resolveBrowserEgress({ browserProxy: '127.0.0.1:7890', regionEgress: 'proxy' }, 'google_browser')
  assert.equal(b.slotKey, 'proxy'); assert.equal(b.proxy, '127.0.0.1:7890')
  const d = resolveBrowserEgress({ browserProxy: '127.0.0.1:7890', regionEgress: 'direct' }, 'google_browser')
  assert.equal(d.slotKey, 'direct'); assert.equal(d.proxy, '')
  // global 但没有任何代理候选：resolveBrowserEgress 返回 direct+空 proxy，verdict 必须判不通过（不静默直连）
  const missing = resolveBrowserEgress({ regionEgress: 'proxy' }, 'google_browser')
  assert.equal(missing.proxy, '')
  const verdict = browserEgressVerdict({ regionEgress: 'proxy' }, 'google_browser', missing)
  assert.equal(verdict.ok, false); assert.equal(verdict.code, 'proxy-required')
  // 显式 browserEgress 写 direct 也被 global 覆盖
  const forced = resolveBrowserEgress({ browserProxy: '127.0.0.1:7890', browserEgress: { google_browser: 'direct' }, regionEgress: 'proxy' }, 'google_browser')
  assert.equal(forced.slotKey, 'proxy')
  // 默认表 proxy 的 yandex_browser：regionEgress=direct → 直连（cn 请求不把它当候选，这里只验出口函数）
  assert.equal(resolveBrowserEgress({ browserProxy: '127.0.0.1:7890', regionEgress: 'direct' }, 'yandex_browser').slotKey, 'direct')
})

test('出口：平台层同口径（wikipedia/SO 的 platformFetch 走 httpsProxy；regionEgress=proxy 无代理 → null 由调用方抛错）', async () => {
  assert.equal(resolvePlatformEgress({ httpsProxy: 'http://127.0.0.1:7890' }, 'wikipedia').port, 7890)
  assert.equal(resolvePlatformEgress({ httpsProxy: 'http://127.0.0.1:7890', regionEgress: 'direct' }, 'wikipedia'), null)
  assert.equal(resolvePlatformEgress({ regionEgress: 'proxy' }, 'stackoverflow'), null)
  assert.equal(resolvePlatformEgress({ httpsProxy: 'http://127.0.0.1:7890', regionEgress: 'proxy' }, 'stackoverflow').host, '127.0.0.1')
  // 源码契约：platformFetch 在 regionEgress=proxy 且无代理时抛 egress-unavailable（绝不静默 global fetch）
  const fs = await import('node:fs')
  const src = fs.readFileSync(new URL('../src/engines/free/platform.ts', import.meta.url), 'utf8')
  assert.match(src, /cfg\?\.regionEgress === "proxy" && !proxy/)
  assert.match(src, /egress-unavailable: network=global requires a proxy for platform/)
})

// ───────────────── 咽喉行为（provider.search） ─────────────────
test('咽喉：显式 engine 与 slot/network 冲突 → engine-selection-conflict，不替换、不发请求', async () => {
  const provider = mount({ provider: 'bing' })
  const { thrown, msg, code } = await run(provider, { query: 'x', engine: 'so360-news', slot: 'web', network: 'cn' })
  assert.ok(thrown)
  assert.equal(code, 'engine-selection-conflict')
  assert.match(msg, /engine "so360-news" \(slot=news, network=cn\) does not match the requested selection slot=web network=cn/)
  assert.match(msg, /nothing was substituted/)
  const r2 = await run(provider, { query: 'x', engine: 'bing', slot: 'news', network: 'cn' })
  assert.equal(r2.code, 'engine-selection-conflict')
  const r3 = await run(provider, { query: 'x', engine: 'bing', slot: 'web', network: 'global' })
  assert.equal(r3.code, 'engine-selection-conflict')
})

test('咽喉：非法选择 / multi+slot → invalid-selection', async () => {
  const provider = mount({ provider: 'bing' })
  const a = await run(provider, { query: 'x', slot: 'videos' })
  assert.equal(a.code, 'invalid-selection')
  const b = await run(provider, { query: 'x', engine: 'multi', slot: 'news' })
  assert.equal(b.code, 'invalid-selection'); assert.match(b.msg, /multi cannot be combined/)
  const c = await run(provider, { query: 'x', network: 'mars' })
  assert.equal(c.code, 'invalid-selection')
})

test('咽喉：无候选 → no-engine-for-selection，列出未接线缺口，不回退 web/另一地区', async () => {
  const provider = mount({ provider: 'bing' })
  const shorts = await run(provider, { query: 'x', slot: 'shorts', network: 'global' })
  assert.equal(shorts.code, 'no-engine-for-selection')
  assert.match(shorts.msg, /slot=shorts network=global/)
  // 0.41.88（task_4.11）：shorts·global 已有 live 引擎 google_shorts_browser；没有代理候选时它因 egress-unavailable 被排除（不直连、不回退）
  assert.match(shorts.msg, /google_shorts_browser \[egress-unavailable: /)
  assert.match(shorts.msg, /never falls back|nothing outside the requested selection was tried/)
  assert.doesNotMatch(shorts.msg, /engine "bing"/, '不得把 web 引擎带进报错或尝试')

  const image = await run(provider, { query: 'x', slot: 'image', network: 'global' })
  assert.equal(image.code, 'no-engine-for-selection')
  // 0.41.89：谷歌图片已是 live 候选；无代理候选 → 如实以 egress-unavailable 排除（不直连、不回退）
  assert.match(image.msg, /google_image_browser \[egress-unavailable: /)

  const dev = await run(provider, { query: 'x', slot: 'dev', network: 'cn' })
  assert.equal(dev.code, 'no-engine-for-selection')
  assert.match(dev.msg, /csdn and so_51cto are tagged dev\+cn but stay explicit-only/)
})

test('咽喉：disabled + 浏览器门控关闭 → 候选被列明原因；browserTierEnabled=false 进 disabled', async () => {
  const provider = mount({ provider: 'bing', disabledEngines: ['so360-news'] })
  const { code, msg } = await run(provider, { query: 'x', slot: 'news', network: 'cn' })
  assert.equal(code, 'no-engine-for-selection')
  assert.match(msg, /so360-news \[disabled: /)
  assert.match(msg, /sogou_news_browser \[browser-tier-unavailable: /)
  assert.match(msg, /baidu_news_browser \[browser-tier-unavailable: /)

  // browserTierEnabled=false：effectiveDisabledEngines 把整族浏览器档并入 disabled → 原因写 disabled
  const off = mount({ provider: 'bing', browserTierEnabled: false })
  const g = await run(off, { query: 'x', slot: 'baike', network: 'cn' })
  // 但 HTTP 档 so360-baike 仍是候选（真实 HTTP 请求，离线环境可能成功或失败）——关键是绝不能因此报 no-engine-for-selection
  assert.notEqual(g.code, 'no-engine-for-selection', g.msg)
  // news cn 里唯一的 HTTP 档是 so360-news：一并禁用后在 browserTierEnabled=false 下应无候选，原因写 disabled
  const off2 = mount({ provider: 'bing', browserTierEnabled: false, disabledEngines: ['so360-news'] })
  const n2 = await run(off2, { query: 'x', slot: 'news', network: 'cn' })
  assert.equal(n2.code, 'no-engine-for-selection', n2.msg)
  assert.match(n2.msg, /so360-news \[disabled: /)
  assert.match(n2.msg, /sogou_news_browser \[disabled: /)
  assert.match(n2.msg, /baidu_news_browser \[disabled: /)
})

test('咽喉：network=global 无代理候选 → 不直连，报 no-engine-for-selection 并逐个写明 egress-unavailable / no-proxy-path', async () => {
  const provider = mount({ provider: 'bing' })
  const { code, msg } = await run(provider, { query: 'x', slot: 'web', network: 'global' })
  assert.equal(code, 'no-engine-for-selection')
  // 没有代理候选时每个同格引擎都因 egress-unavailable 被排除（含 ddg / exa / googlenews 这类默认走代理的档）
  assert.match(msg, /ddg \[egress-unavailable: /)
  assert.match(msg, /exa \[egress-unavailable: /)
  assert.match(msg, /needs a proxy candidate, none is configured/)
  // 不包含 cn 地区引擎
  assert.doesNotMatch(msg, /bing \[/)
  assert.doesNotMatch(msg, /so360 \[/)
})

test('咽喉：显式 engine 在相容选择内仍 strict 且可用（exa + slot=web，global fetch 桩）；结果附 Selection 说明', async () => {
  const saved = { EXA_API_KEY: process.env.EXA_API_KEY }
  delete process.env.EXA_API_KEY
  const realFetch = globalThis.fetch
  const calls = []
  globalThis.fetch = async (url, init) => {
    calls.push(String(url))
    const payload = {
      jsonrpc: '2.0', id: 1,
      result: { content: [{ type: 'text', text: 'Title: Harness Doc\nURL: https://example.com/harness\nPublished: 2026-01-02\nHighlights:\nRun the harness.' }] },
    }
    return { ok: true, status: 200, text: async () => 'event: message\ndata: ' + JSON.stringify(payload) + '\n' }
  }
  try {
    const provider = mount({ provider: 'bing' })
    const { thrown, res, msg } = await run(provider, { query: 'x', engine: 'exa', slot: 'web', network: 'auto', allowFallback: false, maxResults: 3 })
    assert.equal(thrown, null, msg)
    assert.equal(res.provider, 'exa')
    assert.equal(calls.length, 1)
    assert.match(res.content, /Selection: slot=web network=auto; engine used exa; candidates /)
    // 显式 engine 没有因「选择驱动」被丢成 auto：strict 语义仍是 exa 自己（链尾报错文案由既有测试守）
    // 缺省不传 slot/network：旧行为，不附 Selection 说明
    const plain = await run(provider, { query: 'x', engine: 'exa', allowFallback: false, maxResults: 3 })
    assert.equal(plain.thrown, null, plain.msg)
    assert.doesNotMatch(String(plain.res.content ?? ''), /Selection:/)
  } finally {
    globalThis.fetch = realFetch
    for (const [k, v] of Object.entries(saved)) { if (v === undefined) delete process.env[k]; else process.env[k] = v }
  }
})

test('咽喉：只给 network=auto 不触发选择（缓存键/路由逐字旧行为）', async () => {
  const provider = mount({ provider: 'bing' })
  // 只看前置校验没有把它当选择：auto 单独传不报 no-engine、不报 invalid；用非法 engine 冲突路径确认 selection=null
  // （不带 slot 的 auto 不可能是选择；若被当成选择，engine=baidu_browser 会与 web/cn 相容而进入选择路由。）
  const { code, msg } = await run(provider, { query: 'x', engine: 'baidu_browser', network: 'auto' })
  // 浏览器档门控关 → 走旧的 gateClosedReason 文案（不是 selection 的 no-engine/冲突）
  assert.notEqual(code, 'no-engine-for-selection', msg)
  assert.match(msg, /browser tier is off|dsh-browser-cdp/, msg)
})
