import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

function preview(fail = false, args = [], env = {}) {
  const code = `
 import {syncBuiltinESMExports} from 'node:module'
 import timers from 'node:timers/promises'
 import fs from 'node:fs/promises'
 timers.setTimeout=async()=>{console.error('Pause between requests')}
 fs.open=async()=>{throw Error('Unexpected archive write')}
 syncBuiltinESMExports()
 globalThis.fetch=async(url)=>{
   if(url instanceof URL) {console.error('Attempted X discovery'); return Response.json({data:[]})}
   if(${fail} || url.endsWith('/world/'))throw Error('offline')
   return new Response('<h2>2026</h2><table class="wikitable"><tr><th>Country</th><th>Date</th><th>Details</th></tr><tr><td>France</td><td>January 2</td><td>State visit</td></tr></table>',{headers:{'Content-Type':'text/html'}})
 }
 `
  return spawnSync(
    process.execPath,
    [
      '--import',
      'data:text/javascript,' + encodeURIComponent(code),
      'scripts/refresh.mjs',
      '--leader',
      'in',
      '--json',
      ...args,
    ],
    {
      cwd: new URL('../', import.meta.url),
      encoding: 'utf8',
      env,
      timeout: 10000,
    },
  )
}
test('JSON preview isolates logs, records page outcomes and never saves', () => {
  const path = new URL('../src/reports.json', import.meta.url)
  const before = readFileSync(path, 'utf8')
  const result = preview()
  assert.equal(result.status, 0, result.stderr)
  const data = JSON.parse(result.stdout)
  assert.deepEqual(
    data.pages.map((p) => p.status),
    ['empty', 'empty', 'discovery', 'failed', 'empty', 'matched'],
  )
  assert.equal(data.pages[3].error, 'offline')
  assert.equal(data.pages[2].candidates, 0)
  assert.equal(result.stderr.match(/Pause between requests/g).length, data.pages.length - 1)
  assert.equal(data.pages.at(-1).reports, 1)
  assert.equal(
    data.pages.reduce((n, page) => n + (page.added ?? 0), 0),
    data.additions.length,
  )
  assert.equal(data.pages.at(-1).held, data.review.length)
  assert.equal(data.pages.at(-1).conflicts, data.conflicts.length)
  assert.deepEqual(data.conflicts, [])
  assert.deepEqual(data.review, [])
  assert.match(result.stderr, /Would add/)
  assert.ok(result.stderr.includes('| www.tribuneindia.com | 2 | 0 | 1 | 0 |'))
  assert.ok(result.stderr.includes('| www.pmindia.gov.in | 3 | 0 | 0 | 0 |'))
  assert.equal(readFileSync(path, 'utf8'), before)
})
test('a total publisher outage fails and still provides JSON diagnostics', () => {
  const result = preview(true)
  assert.equal(result.status, 1, result.stderr)
  assert.match(result.stderr, /No usable sources/)
  const data = JSON.parse(result.stdout)
  assert.deepEqual(data.additions, [])
  assert.ok(data.pages.every((page) => page.status === 'failed'))
})

test('the no-x option overrides a configured token without disabling the other publishers', () => {
  const env = { X_BEARER_TOKEN: 'test' }
  const withX = preview(false, [], env)
  assert.match(withX.stderr, /Attempted X discovery/)
  const without = preview(false, ['--no-x'], env)
  assert.equal(without.status, 0, without.stderr)
  assert.doesNotMatch(without.stderr, /Attempted X discovery/)
  assert.deepEqual(JSON.parse(without.stdout), JSON.parse(withX.stdout))
})

test('repeated leader flags select a deduplicated roster and reject partial typos', () => {
  const result = preview(false, ['--leader', 'ca', '--leader', 'ca'])
  assert.equal(result.status, 0, result.stderr)
  const wiki = JSON.parse(result.stdout).pages.filter((p) => p.url.includes('wikipedia.org'))
  assert.equal(wiki.length, 2)
  assert.ok(wiki.some((p) => p.url.endsWith('Narendra_Modi')))
  assert.ok(wiki.some((p) => p.url.endsWith('Mark_Carney')))
  const invalid = preview(false, ['--leader', 'not-an-id'])
  assert.equal(invalid.status, 1)
  assert.match(invalid.stderr, /Choose a leader ID/)
})
