import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createArchive, saveArchive, validateCorrections } from '../scripts/archive.mjs'
import reports from '../src/reports.json' with { type: 'json' }

test('reviewed entries win and new visits are deduplicated across batches', () => {
  assert.equal(createArchive(reports).merged().length, reports.length)
  const known = reports[0]
  const other = { ...known, country: known.country === 'France' ? 'Italy' : 'France' }
  const archive = createArchive([known])
  archive.addBatch([{ ...known, purpose: 'Changed' }, other])
  archive.addBatch([other])
  assert.deepEqual(archive.merged(), [known, other])
  assert.throws(() => createArchive([known, known]), /Duplicate/)
})
test('bad source batches cannot partially change the archive', () => {
  const archive = createArchive([])
  for (const invalid of [
    { id: '??' },
    { date: ['2026-04-03'] },
    { url: ['https://example.org'] },
    { region: ' ' },
    { coordinates: [0, 0] },
    { venue: 'Additional detail' },
    { country: 'Unknown' },
    { date: '2026-02-30' },
    { purpose: ' ' },
    { url: 'http://example.org' },
    { url: 'https://user@localhost/' },
  ]) {
    assert.throws(() => archive.addBatch([reports[0], { ...reports[1], ...invalid }]))
    assert.deepEqual(archive.additions, [])
  }
})

import { fetchPage, readPage } from '../scripts/publisher.mjs'
test('temporary publisher failures honor short retry delays and keep redirect restrictions', async () => {
  const delays = []
  let count = 0
  const response = await fetchPage(
    'https://example.org',
    { redirect: 'error' },
    async (_, options) => {
      assert.equal(options.redirect, 'error')
      count++
      return count === 1
        ? new Response('', { status: 503, headers: { 'Retry-After': '2' } })
        : new Response('ok')
    },
    async (ms) => delays.push(ms),
  )
  assert.deepEqual(delays, [2000])
  assert.equal(await response.text(), 'ok')
})
test('publisher retries stop on permanent errors and long backoffs', async () => {
  for (const [status, retry, expected] of [
    [403, '1', 1],
    [429, '120', 1],
    [502, '1', 2],
  ]) {
    let count = 0
    await assert.rejects(
      fetchPage(
        'https://example.org',
        {},
        async () => {
          count++
          return new Response('', { status, headers: { 'Retry-After': retry } })
        },
        async () => {},
      ),
      /HTTP/,
    )
    assert.equal(count, expected)
  }
})

test('an adjacent date change in an existing travel table is held for review', () => {
  const old = { ...reports[0], url: 'https://en.wikipedia.org/wiki/example#2026', date: '2026-05-01' }
  const revised = { ...old, date: '2026-04-30' }
  const unrelated = { ...old, date: '2026-05-02', purpose: 'Official visit elsewhere.' }
  const archive = createArchive([old])
  archive.addBatch([revised, unrelated, revised])
  assert.deepEqual(archive.review, [{ existing: old, report: revised }])
  assert.deepEqual(archive.additions, [unrelated])
})

test('redirected source content must belong to the original publisher', async () => {
  const request = async () =>
    Object.defineProperty(new Response('data'), 'url', { value: 'https://example.org/new' })
  await assert.rejects(fetchPage('https://example.net/page', {}, request), /publisher redirect/)
  assert.equal(await (await fetchPage('https://example.org/page', {}, request)).text(), 'data')
})

test('publisher body limits count bytes even without a content length', async () => {
  const response = () => new Response('éé', { headers: { 'Content-Type': 'text/html; charset=utf-8' } })
  assert.equal(await readPage(response(), 4), 'éé')
  await assert.rejects(readPage(response(), 3), /size limit/)
  await assert.rejects(readPage(Response.json({})), /HTML/)
  await assert.rejects(readPage(new Response(null)), /No page body/)
})

test('overlapping reports flag different named regions but ignore missing details', () => {
  const original = { ...reports[0], region: 'First region' }
  const other = { ...original, region: 'Second region' }
  const archive = createArchive([])
  archive.addBatch([original, other, { ...original, region: '' }])
  assert.deepEqual(archive.conflicts, [{ existing: original, report: other }])
  assert.deepEqual(archive.merged(), [original])
})

test('save detects an intervening edit and preserves a concurrent writer’s file', async (t) => {
  const folder = await mkdtemp(join(tmpdir(), 'archive-'))
  t.after(() => rm(folder, { recursive: true, force: true }))
  const path = pathToFileURL(join(folder, 'reports.json'))
  await writeFile(path, 'edited')
  await assert.rejects(saveArchive(path, 'before', []), /changed/)
  assert.equal(await readFile(path, 'utf8'), 'edited')
  await assert.rejects(saveArchive(path, 'edited', [1n]), /BigInt/)
  assert.equal(await readFile(path, 'utf8'), 'edited')
  await saveArchive(path, 'edited', [])
  const temp = new URL('./reports.json.tmp', path)
  await writeFile(temp, 'busy')
  await assert.rejects(saveArchive(path, '[]\n', []), { code: 'EEXIST' })
  assert.equal(await readFile(temp, 'utf8'), 'busy')
})

test('malformed archive containers fail before merging', () => {
  for (const input of ['', {}, null]) assert.throws(() => createArchive(input), /array of reports/)
})

test('a stale table cannot reverse an editorial date correction from another source', () => {
  const revised = reports.find((r) => r.id === 'fr' && r.country === 'Belgium' && r.date === '2026-11-26')
  const stale = {
    ...revised,
    date: '2026-11-27',
    url: 'https://en.wikipedia.org/wiki/example#2026',
    purpose: 'International summit.',
  }
  const archive = createArchive([revised])
  archive.addBatch([stale, stale])
  assert.deepEqual(archive.review, [{ existing: revised, report: stale }])
  assert.deepEqual(archive.merged(), [revised])
})

test('date redirects must have one retired key and a current target', () => {
  const report = { ...reports[0], date: '2026-02-01' }
  const correction = { ...report, oldDate: '2026-02-02' }
  validateCorrections([report], [correction])
  assert.throws(() => validateCorrections([], [correction]), /Missing/)
  assert.throws(() => validateCorrections([report], [correction, correction]), /Ambiguous/)
  assert.throws(() => validateCorrections([report], [{ ...correction, oldDate: report.date }]), /Ambiguous/)
  assert.throws(() => validateCorrections([report], [{ ...correction, oldDate: '2026-02-30' }]), /Invalid/)
})
