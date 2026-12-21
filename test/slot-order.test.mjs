// 0.41.85（R8 / task_8.5）：设置页可调「类型(slot) × 地区(network)」默认顺序（preferredSources）。
// 覆盖：配置 schema 往返（volatile 字典）、覆盖只重排该格默认候选池、非法/跨格/显式专用 id 被忽略、
// 上下移动/恢复默认的纯函数（不可变、回到默认即删覆盖）、缓存键随生效顺序变化、
// provider.search 真的读取 cfg.preferredSources（离线：全部候选禁用时错误文案按覆盖后的顺序列出），
// 以及设置页接线（独立于 TagFilterBar 的 slotOrder 面板、zh/en 文案 key 一致、自动保存字段）。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(here, '..')
const mod = await import('file://' + path.join(root, 'lib', 'index.js').replace(/\\/g, '/'))
const {
  Config, PREFERRED_SOURCES, SLOT_ORDER, ENGINE_TAGS,
  defaultCellCandidates, effectiveCellCandidates, normalizePreferredOverrides, moveCellEngine, resetCellOrder,
  resolveSelection, formatNoEngineSelectionError, selectionCacheKey,
} = mod
const src = (rel) => readFileSync(path.join(root, rel), 'utf8')
const unwrap = (v) => (v !== null && typeof v === 'object' && typeof v.get === 'function' ? v.get() : v)
const resolveCfg = (raw) => Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, unwrap(v)]))

// 与 strict-config-preferred.test.mjs 同款的桩：settings 不可见、web.registerSearchProvider 捕获 provider。
function permissive() {
  const fn = function () { return permissive() }
  return new Proxy(fn, {
    get(t, p) {
      if (typeof p === 'symbol') return Reflect.get(t, p)
      if (p === 'then' || p === 'catch' || p === 'finally') return undefined
      if (p === 'toString' || p === 'valueOf') return () => ''
      return permissive()
    },
    set: () => true, has: () => true, apply: () => permissive(),
  })
}
function mount(config) {
  let provider = null
  const sctx = {
    effect: (fn) => { try { fn() } catch {} return () => {} },
    tools: { register: () => () => {} },
    systemPrompt: { section: () => () => {}, getSectionOrder: () => 100 },
    logger: { info() {}, warn() {}, error() {}, debug() {} },
    web: { config: {}, listProviders: () => [], registerSearchProvider: (p) => { provider = p; return () => {} }, registerFetchProvider: () => () => {} },
  }
  const ctx = new Proxy(sctx, {
    get(obj, prop) {
      if (prop === 'inject') return () => () => {}
      if (prop === 'get') return (name) => (name === 'credentials' ? null : name === 'settings' ? undefined : name === 'browser-fetch' ? undefined : permissive())
      if (prop === 'reflect') return { get: (name) => (name === 'settings' ? undefined : name === 'browser-fetch' ? undefined : undefined) }
      if (prop in obj) return obj[prop]
      return permissive()
    },
  })
  try { mod.apply(ctx, config) } catch {}
  assert.ok(provider, 'provider 未注册')
  return provider
}

test('Config：preferredSources 缺省为空表（= 默认顺序），可往返有序映射，值必须是字符串数组', () => {
  assert.ok(Config, 'Config 未导出')
  assert.deepEqual(resolveCfg(Config({})).preferredSources, {}, '缺省必须是空表')
  const written = { preferredSources: { 'image|cn': ['baidu_image_browser', 'so360-image'] } }
  assert.deepEqual(resolveCfg(Config(written)).preferredSources, written.preferredSources, '读→写→读必须原样保留')
  assert.deepEqual(resolveCfg(Config({ preferredSources: {} })).preferredSources, {}, '显式空表也合法')
  assert.throws(() => Config({ preferredSources: { 'image|cn': 'so360-image' } }), '字符串值而不是数组必须被 schema 拒绝')
  assert.throws(() => Config({ preferredSources: ['so360-image'] }), '顶层数组不是字典，必须被拒绝')
})

test('defaultCellCandidates = PREFERRED_SOURCES 在前 + 标签命中的自动档；与无覆盖 resolveSelection 链一致', () => {
  for (const slot of SLOT_ORDER) {
    for (const net of ['cn', 'global']) {
      const pool = defaultCellCandidates(slot, net)
      for (const id of pool) {
        const tags = ENGINE_TAGS[id]
        assert.ok(tags, `池内 ${id} 必须已注册`)
        assert.equal(tags.slot ?? 'web', slot, `${id} 槽标签必须匹配 ${slot}`)
        assert.equal(tags.network, net, `${id} 地区标签必须匹配 ${net}`)
      }
      const listed = (PREFERRED_SOURCES[slot]?.[net] ?? []).map((e) => e.engine).filter((id) => pool.includes(id))
      assert.deepEqual(pool.slice(0, listed.length), listed, `${slot}|${net}：首选表条目必须排在最前且保持表内顺序`)
    }
  }
  assert.deepEqual(defaultCellCandidates('image', 'cn'), ['so360-image', 'baidu_image_browser'])
  assert.deepEqual(defaultCellCandidates('video', 'cn'), ['sogou-video', 'bilibili', 'so360_video_browser', 'baidu_video_browser'])
  assert.deepEqual(defaultCellCandidates('shorts', 'cn'), [], '无注册引擎的格池为空')
})

test('effectiveCellCandidates：覆盖只重排默认池内引擎；缺席项按默认顺序补回；不修改入参', () => {
  const ov = { 'image|cn': ['baidu_image_browser'] }
  const frozen = JSON.stringify(ov)
  assert.deepEqual(effectiveCellCandidates('image', 'cn', ov), ['baidu_image_browser', 'so360-image'], '只点一个 → 其余按默认补在后面')
  assert.equal(JSON.stringify(ov), frozen, '入参不得被修改')
  assert.deepEqual(effectiveCellCandidates('image', 'cn', { 'image|cn': ['so360-image', 'baidu_image_browser'] }), ['so360-image', 'baidu_image_browser'])
  assert.deepEqual(effectiveCellCandidates('image', 'cn', {}), defaultCellCandidates('image', 'cn'))
  assert.deepEqual(effectiveCellCandidates('image', 'cn', { 'image|global': ['x'] }), defaultCellCandidates('image', 'cn'), '别的格的覆盖不得影响本格')
})

test('effectiveCellCandidates：跨格/未注册/显式专用/非字符串 id 一律忽略，不能把引擎塞进别的格', () => {
  const evil = { 'image|cn': ['sogou-video', 'exa', 'google_image_browser', 'so360_browser', 'bing_browser', 42, '', null] }
  assert.deepEqual(effectiveCellCandidates('image', 'cn', evil), defaultCellCandidates('image', 'cn'), '池外 id 全被忽略 → 等同默认')
  assert.deepEqual(effectiveCellCandidates('shorts', 'cn', { 'shorts|cn': ['anything'] }), [], '空池格不接受覆盖')
  const mixed = { 'image|cn': ['bogus', 'so360-image', 'so360-image'] }
  assert.deepEqual(effectiveCellCandidates('image', 'cn', mixed), ['so360-image', 'baidu_image_browser'], '重复项折叠，合法项保留在前')
})

test('normalizePreferredOverrides：只收合法 slot|network 键与去重字符串数组，其余丢弃', () => {
  const out = normalizePreferredOverrides({
    'image|cn': [' so360-image ', 'baidu_image_browser', 'so360-image', 7, ''],
    'video|cn': ['bilibili'],
    'image|eu': ['so360-image'],
    'bogus|cn': ['x'],
    'news|global': 'not-an-array',
    'dev|cn': [],
    'shorts|global': [null, 'x'],
  })
  assert.deepEqual(out, { 'image|cn': ['so360-image', 'baidu_image_browser'], 'video|cn': ['bilibili'], 'shorts|global': ['x'] })
  for (const bad of [null, undefined, 'str', 42, ['image|cn']]) assert.deepEqual(normalizePreferredOverrides(bad), {})
})

test('moveCellEngine：相邻交换、越界不动、不可变；回到默认顺序时自动删除该格覆盖', () => {
  const start = {}
  const moved = moveCellEngine(start, 'image', 'cn', 'baidu_image_browser', -1)
  assert.deepEqual(moved, { 'image|cn': ['baidu_image_browser', 'so360-image'] })
  assert.deepEqual(start, {}, '不得原地修改入参')
  assert.deepEqual(moveCellEngine(moved, 'image', 'cn', 'baidu_image_browser', -1), moved, '已在队首再上移 → 原样返回')
  assert.deepEqual(moveCellEngine(moved, 'image', 'cn', 'so360-image', 1), moved, '已在队尾再下移 → 原样返回')
  assert.deepEqual(moveCellEngine(moved, 'image', 'cn', 'nope', -1), moved, '不在池内的引擎不动')
  const back = moveCellEngine(moved, 'image', 'cn', 'baidu_image_browser', 1)
  assert.deepEqual(back, {}, '交换回默认顺序 → 该格覆盖被删除')
  // 四引擎格：上移两步再逐步回到底
  let s = moveCellEngine({}, 'video', 'cn', 'so360_video_browser', -1)
  assert.deepEqual(effectiveCellCandidates('video', 'cn', s), ['sogou-video', 'so360_video_browser', 'bilibili', 'baidu_video_browser'])
  s = moveCellEngine(s, 'video', 'cn', 'so360_video_browser', -1)
  assert.deepEqual(effectiveCellCandidates('video', 'cn', s), ['so360_video_browser', 'sogou-video', 'bilibili', 'baidu_video_browser'], '每次交换作用于当前生效顺序')
  // 只改 video|cn，不影响其他格
  assert.deepEqual(effectiveCellCandidates('image', 'cn', s), defaultCellCandidates('image', 'cn'))
})

test('resetCellOrder：只删指定格的覆盖，返回新副本', () => {
  const ov = { 'image|cn': ['baidu_image_browser'], 'video|cn': ['bilibili'] }
  const out = resetCellOrder(ov, 'image', 'cn')
  assert.deepEqual(out, { 'video|cn': ['bilibili'] })
  assert.deepEqual(ov, { 'image|cn': ['baidu_image_browser'], 'video|cn': ['bilibili'] }, '入参不变')
  assert.deepEqual(resetCellOrder({}, 'image', 'cn'), {})
})

test('resolveSelection：preferredOverrides 改变链顺序，但仍逐引擎套用 disabled / 浏览器门控 / 出口预检', () => {
  const sel = { slots: ['image'], network: 'cn' }
  const base = resolveSelection(sel, { browserTierOpen: false })
  assert.deepEqual(base.chain, ['so360-image'], '默认：baidu_image_browser 被浏览器门控拦下')
  const ov = { 'image|cn': ['baidu_image_browser', 'so360-image'] }
  const flipped = resolveSelection(sel, { browserTierOpen: false, preferredOverrides: ov })
  assert.deepEqual(flipped.chain, ['so360-image'], '顺序换了但浏览器门控仍拦 baidu_image_browser')
  assert.equal(flipped.excluded.find((e) => e.engine === 'baidu_image_browser')?.reason, 'browser-tier-unavailable')
  const both = resolveSelection(sel, { browserTierOpen: true, preferredOverrides: ov })
  assert.deepEqual(both.chain, ['baidu_image_browser', 'so360-image'], '浏览器档可用时按覆盖顺序')
  const disabled = resolveSelection(sel, { browserTierOpen: true, disabledEngines: ['baidu_image_browser'], preferredOverrides: ov })
  assert.deepEqual(disabled.chain, ['so360-image'])
  assert.equal(disabled.excluded.find((e) => e.engine === 'baidu_image_browser')?.reason, 'disabled')
  const evil = resolveSelection(sel, { browserTierOpen: true, preferredOverrides: { 'image|cn': ['sogou-video', 'exa', 'exa'] } })
  assert.deepEqual(evil.chain, ['so360-image', 'baidu_image_browser'], '非法覆盖不生效也不短路默认候选')
  // global：覆盖不能把没有代理通路的引擎变成候选
  const g = resolveSelection({ slots: ['web'], network: 'global' }, { hasProxy: true, preferredOverrides: { 'web|global': ['google_browser', 'exa'] } })
  assert.ok(g.chain.every((id) => id !== 'exa'), 'exa 无代理通路，即使写进覆盖也不得成为 global 候选')
})

test('formatNoEngineSelectionError：blocked candidates 顺序跟随覆盖后的生效顺序', () => {
  const sel = { slots: ['image'], network: 'cn' }
  const ctx = { disabledEngines: ['so360-image', 'baidu_image_browser'] }
  const defMsg = formatNoEngineSelectionError(resolveSelection(sel, ctx))
  const ovMsg = formatNoEngineSelectionError(resolveSelection(sel, { ...ctx, preferredOverrides: { 'image|cn': ['baidu_image_browser', 'so360-image'] } }))
  assert.ok(defMsg.indexOf('so360-image [disabled') < defMsg.indexOf('baidu_image_browser [disabled'), '默认：so360-image 列在前')
  assert.ok(ovMsg.indexOf('baidu_image_browser [disabled') < ovMsg.indexOf('so360-image [disabled'), '覆盖后：baidu_image_browser 列在前')
})

test('selectionCacheKey：覆盖改变了生效顺序 → 键带 #ov 片段；默认顺序/无关格覆盖 → 键不变', () => {
  const sel = { slots: ['image'], network: 'cn' }
  const base = 'sel:image:cn'
  assert.equal(selectionCacheKey(sel), base)
  assert.equal(selectionCacheKey(sel, {}), base)
  assert.equal(selectionCacheKey(sel, { 'video|cn': ['bilibili'] }), base, '别的格的覆盖不影响本请求的键')
  assert.equal(selectionCacheKey(sel, { 'image|cn': ['so360-image', 'baidu_image_browser'] }), base, '覆盖与默认一致 → 键不变')
  const custom = selectionCacheKey(sel, { 'image|cn': ['baidu_image_browser'] })
  assert.ok(custom.startsWith(base + '#ov:'), '自定义顺序必须带 #ov 片段：' + custom)
  assert.notEqual(custom, base)
  assert.equal(selectionCacheKey(sel, { 'image|cn': ['baidu_image_browser'] }), custom, '同一覆盖必须稳定同键')
  assert.equal(selectionCacheKey({ slots: ['image'], network: 'global' }, { 'image|cn': ['baidu_image_browser'] }), 'sel:image:global', '本请求不含被覆盖的格 → 键不带 #ov')
})

test('provider.search：读取 cfg.preferredSources（离线：全禁用时 no-engine-for-selection 的 blocked 顺序随覆盖变化）', async () => {
  const common = { disabledEngines: ['so360-image', 'baidu_image_browser'], browserTierEnabled: false }
  const request = { query: 'x', slot: 'image', network: 'cn' }
  const def = mount({ ...common })
  let defErr = null
  try { await def.search(request) } catch (e) { defErr = e }
  assert.equal(defErr?.code, 'no-engine-for-selection')
  const defMsg = String(defErr.message)
  assert.ok(defMsg.indexOf('so360-image [disabled') >= 0 && defMsg.indexOf('baidu_image_browser [disabled') > defMsg.indexOf('so360-image [disabled'), '默认顺序：' + defMsg)
  const custom = mount({ ...common, preferredSources: { 'image|cn': ['baidu_image_browser', 'so360-image'] } })
  let ovErr = null
  try { await custom.search(request) } catch (e) { ovErr = e }
  assert.equal(ovErr?.code, 'no-engine-for-selection')
  const ovMsg = String(ovErr.message)
  assert.ok(ovMsg.indexOf('baidu_image_browser [disabled') >= 0 && ovMsg.indexOf('so360-image [disabled') > ovMsg.indexOf('baidu_image_browser [disabled'), '覆盖顺序：' + ovMsg)
  // 不带 slot/network 的普通请求完全不受干扰：选择缺省时仍走旧路由的错误分支
  const plain = mount({ ...common, preferredSources: { 'image|cn': ['baidu_image_browser'] } })
  let plainErr = null
  try { await plain.search({ query: 'x', engine: 'baidu' }) } catch (e) { plainErr = e }
  assert.ok(!String(plainErr?.message ?? '').includes('no-engine-for-selection'), '缺省选择不进入选择路由')
})

test('设置接线：slotOrder 面板独立于 TagFilterBar，zh/en key 一致，字段参与加载/自动保存/全量保存', () => {
  const ui = src('src/client/ui.ts')
  const panel = src('src/client/slot-order-panel.ts')
  assert.match(ui, /import \{ SLOT_ORDER_COPY, slotOrderSectionChildren \} from "\.\/slot-order-panel"/)
  assert.match(ui, /import \{ moveCellEngine, resetCellOrder \} from "\.\.\/engines\/selection"/)
  assert.match(ui, /id: "slotOrder", title: \(t as any\)\.sec_slotOrder, defaultOpen: false, children: slotOrderSectionChildren\(\{/, '必须有独立的 slotOrder Section')
  assert.match(ui, /setPreferredSources\(v\.preferredSources && typeof v\.preferredSources === "object" && !Array\.isArray\(v\.preferredSources\) \? \{ \.\.\.v\.preferredSources \} : \{\}\)/, 'load 必须回填 preferredSources')
  assert.match(ui, /preferredSources: preferredSources \?\? \{\},/, '自动保存快照必须包含 preferredSources')
  assert.match(ui, /ops\.push\(\{ op: "set", path: \["preferredSources"\], value: preferredSources \?\? \{\} \}\)/, '全量保存必须写 preferredSources')
  assert.match(ui, /setPreferredSources\(\(prev\) => moveCellEngine\(prev, slot, net, engine, delta\)\)/)
  assert.match(ui, /setPreferredSources\(\(prev\) => resetCellOrder\(prev, slot, net\)\)/)
  // TagFilterBar 的展示筛选（filterEnginesByTags / tagCounts）不得被本配置污染
  assert.ok(!/filterEnginesByTags\([^)]*preferredSources/.test(ui), '标签筛选展示不得读取运行时顺序')
  const keysOf = (name) => { const start = panel.indexOf('const ' + name + ': Record<string, string> = {'); assert.ok(start >= 0, '找不到文案块 ' + name); const open = panel.indexOf('{', start); const close = panel.indexOf('\n};', open); const body = panel.slice(open + 1, close); return [...body.matchAll(/^\s{4}([A-Za-z_]\w*):/gm)].map((m) => m[1]) }
  const zh = keysOf('ZH'), en = keysOf('EN')
  assert.ok(zh.length >= 10, '文案条数过少：' + zh.length)
  assert.deepEqual([...zh].sort(), [...en].sort(), '中英 key 集合必须逐字一致')
  assert.equal(new Set(zh).size, zh.length)
  // 面板只从 selection 纯函数取顺序，不自己写第二份顺序真相
  assert.match(panel, /effectiveCellCandidates\(slot, net, p\.preferredSources\)/)
  assert.match(panel, /defaultCellCandidates\(slot, net\)/)
  assert.ok(!/'bing'|"bing"|so360-image/.test(panel), '面板不得硬编码引擎顺序')
})

test('源码钉点：设置字段 volatile、index.ts 把 preferredSources 传给 resolveSelection 并用于缓存键', () => {
  assert.match(src('src/settings.ts'), /preferredSources: z\.dict\(z\.array\(z\.string\(\)\)\)\.default\(\{\}\)\.volatile\(\),/)
  const index = src('src/index.ts')
  assert.match(index, /const preferredOverrides = normalizePreferredOverrides\(cfg\?\.preferredSources\);/)
  assert.match(index, /preferredOverrides,\s*\n\s*\.\.\.\(selection\.network === "global" \? \{ hasProxy: selectionHasProxy \} : \{\}\),/)
  assert.match(index, /selectionCacheKey\(selection, preferredOverrides\)/)
  // index.ts 的 preferredSources 只出现在 R8 选择路径，不得混进旧路由的 fallbackOrder / 首选引擎
  assert.ok(!/preferred\s*=\s*normalizePreferredOverrides/.test(index))
})

test('文档：README 中英与 CHANGELOG 记录了 preferredSources 可调顺序（与默认顺序表互指）', () => {
  const readme = src('README.md')
  const changelog = src('CHANGELOG.md')
  const zh = readme.indexOf('**自定义默认顺序')
  const en = readme.indexOf('**Custom default order')
  assert.ok(zh > 0 && en > zh, '中英两段都要有')
  assert.match(readme.slice(zh, zh + 1200), /preferredSources/) 
  assert.match(readme.slice(en, en + 1400), /preferredSources/) 
  assert.match(readme.slice(zh, zh + 1200), /TagFilterBar/) 
  const un = changelog.slice(0, changelog.indexOf('## 0.41.84'))
  assert.match(un, /preferredSources/) 
  assert.match(un, /task_8\.5/) 
})
