import { test } from 'node:test'
import assert from 'node:assert/strict'
import { groupReports, monthlyCoverage } from '../src/coverage.js'
const entry = (date, abroad = false) => ({ report: { date, abroad } })
test('monthly bars include empty months and preserve the year boundary', () => {
  const months = monthlyCoverage([entry('2027-02-02'), entry('2026-12-31', true), entry('2026-12-12')])
  assert.deepEqual(
    months.map((m) => [m.key, m.home, m.abroad, m.total]),
    [
      ['2026-12', 1, 1, 2],
      ['2027-01', 0, 0, 0],
      ['2027-02', 1, 0, 1],
    ],
  )
  assert.deepEqual(monthlyCoverage([]), [])
})

test('grouping counts each report once, using stable IDs and source domains', () => {
  const leader = { id: 'in', name: 'Example' }
  const rows = ['France', 'Canada', 'France'].map((country) => ({
    leader,
    report: { country, url: 'https://www.example.org/' + country },
  }))
  assert.deepEqual(
    groupReports(rows, 'destination').map((g) => [g.key, g.count]),
    [
      ['France', 2],
      ['Canada', 1],
    ],
  )
  assert.equal(groupReports(rows, 'leaderId')[0].key, 'in')
  assert.deepEqual(groupReports(rows, 'publisher'), [
    { key: 'example.org', label: 'example.org', count: 3 },
  ])
})
