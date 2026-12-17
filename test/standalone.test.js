import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { load } from 'cheerio'

const $ = load(readFileSync(new URL('../dist/index.html', import.meta.url), 'utf8'))
test('offline HTML includes the runtime, fonts, icon and notices without network dependencies', () => {
  assert.equal($('script[src], link[rel=stylesheet], link[rel=modulepreload]').length, 0)
  assert.equal($('script').length, 1)
  assert.match($('style').text(), /data:font\//)
  assert.match($('link[rel=icon]').attr('href'), /^data:image\//)
  assert.match($('#licenses').text(), /react-dom/)
})

import { archive } from '../src/model.js'
test('the offline fallback has a dated report and source for every leader', () => {
  const fallback = load($('noscript').html(), { scriptingEnabled: false })
  const articles = fallback('article')
  assert.equal(articles.length, archive.length)
  for (const { name, reports } of archive) {
    const entry = articles.filter((_, el) => fallback(el).find('h2').text().includes(name))
    assert.equal(entry.find('time').attr('datetime'), reports[0].date)
    assert.equal(entry.find('a').attr('href'), new URL(reports[0].url).href)
  }
})
