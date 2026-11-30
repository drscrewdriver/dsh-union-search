// 端到端（真机）：真实 browser-fetch + quickSearch 抓百度 → union-search 抽取 → sources
// 只在 RUN_QUICK_E2E=1 时跑（需要真实 Chrome 与已构建的 dsh-browser-cdp）。
import { test } from 'node:test'
import assert from 'node:assert/strict'

const ENABLED = process.env.RUN_QUICK_E2E === '1'
const BCD = process.env.BCD_PATH || 'C:/Users/joshua/.dsh/profiles/desktop/node_modules/dsh-browser-cdp'

test('quickSearch 端到端：真 Chrome 抓百度 → 抽取 → 出 sources', { skip: !ENABLED }, async () => {
  // 直接 import 已构建的单模块，绕开插件入口的 @deepseek-ai 宿主 peer 依赖
  const mod = await import('file:///' + BCD + '/lib/browser-fetch.js').catch((e) => {
    console.log('SKIP: cannot import browser-fetch.js —', e.message)
    return null
  })
  if (!mod || typeof mod.createBrowserFetchService !== 'function') return

  const { browserSearch } = await import('../lib/index.js')
  const svc = mod.createBrowserFetchService()
  const res = await browserSearch(svc, { engine: 'baidu', query: 'DeepSeek Harness', quickSearch: true })

  console.log('ok:', res.ok, '| code:', res.ok ? '-' : res.code)
  if (res.ok) {
    console.log('allCount:', res.value.allCount, '| visibleCount:', res.value.visibleCount)
    console.log('kindCounts:', JSON.stringify(res.value.kindCounts))
    console.log('htmlBytes:', res.value.htmlBytes)
    console.log('first url:', res.value.sources[0]?.url)
    console.log('first title:', String(res.value.sources[0]?.title ?? '').slice(0, 70))
    assert.ok(res.value.sources.length > 0, '应至少出一条结果')
    for (const s of res.value.sources) {
      assert.doesNotMatch(s.url, /baidu\.com\/link/, '不得残留跳转壳 URL')
    }
  } else {
    console.log('message:', String(res.message).slice(0, 300))
    assert.fail('端到端失败: ' + res.code)
  }
})
