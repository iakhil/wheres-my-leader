import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readSaved, toggleSaved } from '../src/savedReports.js'
import { readVisit, visitHash } from '../src/visitLinks.js'
const vatican = readVisit('#visit=de&date=2026-11-30&country=Vatican+City')
const italy = readVisit('#visit=de&date=2026-11-30&country=Italy')
test('two reports on the same day can be saved independently', () => {
  const first = toggleSaved(new Set(), italy)
  const both = toggleSaved(first, vatican)
  assert.equal(first.size, 1)
  assert.equal(both.size, 2)
  assert.deepEqual(toggleSaved(both, italy), new Set([visitHash(vatican)]))
  assert.deepEqual(readSaved(JSON.stringify([...both])), both)
})
test('saved report data only restores recognized, unique visit keys', () => {
  for (const bad of ['[', '42', 'null', '{}', null]) assert.deepEqual(readSaved(bad), new Set())
  const key = visitHash(italy)
  const data = [key, key, {}, key + '&tracking=1', '#visit=unknown', 'https://example.org']
  assert.deepEqual([...readSaved(JSON.stringify(data))], [key])
})

test('saved visits migrate to a reviewed date once', () => {
  const earlier = '#visit=fr&date=2026-11-27&country=Belgium'
  const revised = earlier.replace('11-27', '11-26')
  assert.deepEqual([...readSaved(JSON.stringify([earlier, revised]))], [revised])
})
