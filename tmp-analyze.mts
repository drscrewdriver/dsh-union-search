import fs from 'node:fs';
import { extractRows } from './src/engines/browser/row-extract.ts';
const DIR = 'E:/test/rewrite-agently/.agents/plans/browser-proxy-egress/evidence/html';
const CAND = {
  brave: [
    { row: '.snippet[data-type=web]', url: { from: 'child', sel: 'a', attr: 'href' }, title: '.snippet-title, .title', snippet: '.snippet-description, .snippet-content', baseUrl: 'https://search.brave.com/' },
    { row: '#results .snippet', url: { from: 'child', sel: 'a', attr: 'href' }, title: 'a .title, .title', snippet: '.snippet-description', baseUrl: 'https://search.brave.com/' },
    { row: '.snippet', url: { from: 'child', sel: 'a', attr: 'href' }, title: '.title', snippet: '.snippet-description', baseUrl: 'https://search.brave.com/' },
    { row: 'div.snippet[data-type]', url: { from: 'child', sel: 'a', attr: 'href' }, title: '.title', snippet: '.snippet-description', baseUrl: 'https://search.brave.com/' },
  ],
  yandex: [
    { row: '.serp-item', url: { from: 'child', sel: 'a.OrganicTitle-Link, a.organic__url, a', attr: 'href' }, title: '.OrganicTitle-LinkText, .organic__url-text, h2', snippet: '.OrganicTextContentSpan, .text-container', baseUrl: 'https://yandex.com/' },
    { row: 'li.serp-item', url: { from: 'child', sel: 'a.OrganicTitle-Link, a', attr: 'href' }, title: 'h2, .OrganicTitle-LinkText', snippet: '.OrganicTextContentSpan', baseUrl: 'https://yandex.com/' },
    { row: '#search .serp-item', url: { from: 'child', sel: 'a[href^=http]', attr: 'href' }, title: 'h2', snippet: '.OrganicTextContentSpan, .TextContainer', baseUrl: 'https://yandex.com/' },
    { row: '.Organic', url: { from: 'child', sel: 'a[href^=http]', attr: 'href' }, title: 'h2', snippet: '.OrganicTextContentSpan', baseUrl: 'https://yandex.com/' },
  ],
  ecosia: [
    { row: 'article.result, .result', url: { from: 'child', sel: 'a.result__link, a', attr: 'href' }, title: '.result__title, h2', snippet: '.result__description, p', baseUrl: 'https://www.ecosia.org/' },
  ],
  mojeek: [
    { row: 'ul.results-standard li, .results li', url: { from: 'child', sel: 'a.title, a', attr: 'href' }, title: 'a.title, h2', snippet: 'p.s, .s', baseUrl: 'https://www.mojeek.com/' },
  ],
};
for (const [id, cands] of Object.entries(CAND)) {
  const f = DIR + '/' + id + '-headed.html';
  if (!fs.existsSync(f)) { console.log(id, 'NO FILE'); continue; }
  const html = fs.readFileSync(f, 'utf8');
  console.log('== ' + id + ' (' + html.length + ' bytes)');
  cands.forEach((spec, i) => {
    let n = -1, sample = [];
    try { const rows = extractRows(html, spec); n = rows.length; sample = rows.slice(0, 2).map(r => (r.title || '').slice(0, 60) + ' | ' + (r.url || '').slice(0, 60)); }
    catch (e) { console.log('  cand' + i + ' THREW ' + String(e.message).slice(0, 120)); return; }
    console.log('  cand' + i + ' rows=' + n + ' ' + JSON.stringify(sample));
  });
}
