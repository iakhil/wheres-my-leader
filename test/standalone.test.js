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
