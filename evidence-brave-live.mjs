import { createBrowserFetchService } from '../dsh-browser-cdp/lib/index.js'
import { browserSearch } from './lib/index.js'
const svc = createBrowserFetchService()
const t0 = Date.now()
const res = await browserSearch(svc, {
  engine: 'brave',
  query: 'deepseek',
  maxResults: 10,
  proxy: 'http://127.0.0.1:30987',
  slotKey: 'proxy',
  headless: false,
  resolveLinks: 5,
  quickSearch: true,
}).catch((e) => ({ ok: false, code: 'threw', message: String(e && e.message || e) }))
const dt = Date.now() - t0
console.log('ok:', res.ok, 'code:', res.code || '', 'ms:', dt)
if (res.ok) {
  console.log('allCount', res.value.allCount, 'visible', res.value.visibleCount, 'bytes', res.value.htmlBytes)
  for (const s of res.value.sources) console.log('  -', s.url, '|', (s.title || '').slice(0, 46))
  console.log('notes:', res.value.notes.join(' || '))
} else {
  console.log('message:', String(res.message).slice(0, 400))
}
process.exit(0)