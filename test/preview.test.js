import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

function preview(fail = false) {
  const code = `
 import {syncBuiltinESMExports} from 'node:module'
 import timers from 'node:timers/promises'
 import fs from 'node:fs/promises'
 timers.setTimeout=async()=>{}
 fs.open=async()=>{throw Error('Unexpected archive write')}
 syncBuiltinESMExports()
 globalThis.fetch=async(url)=>{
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
    ],
    {
      cwd: new URL('../', import.meta.url),
      encoding: 'utf8',
      env: {},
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
  assert.equal(data.pages.at(-1).reports, 1)
  assert.deepEqual(data.conflicts, [])
  assert.deepEqual(data.review, [])
  assert.match(result.stderr, /Would add/)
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
