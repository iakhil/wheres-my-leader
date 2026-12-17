import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createArchive } from '../scripts/archive.mjs'
import reports from '../src/reports.json' with { type: 'json' }

test('reviewed entries win and new visits are deduplicated across batches', () => {
  assert.equal(createArchive(reports).merged().length, reports.length)
  const known = reports[0]
  const other = { ...known, country: 'France' }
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
