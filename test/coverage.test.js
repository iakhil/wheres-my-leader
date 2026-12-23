import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dailyCoverage, compareGroups, groupReports, monthlyCoverage } from '../src/coverage.js'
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

test('group changes include arrivals and departures from the results with zero counts', () => {
  const visit = (country) => ({ report: { country } })
  const entries = ['Italy', 'France', 'France'].map(visit)
  const previous = ['Canada', 'Italy'].map(visit)
  const groups = compareGroups(entries, previous, 'destination')
  assert.deepEqual(
    groups.map((g) => [g.key, g.count, g.prior, g.change]),
    [
      ['France', 2, 0, 2],
      ['Italy', 1, 1, 0],
      ['Canada', 0, 1, -1],
    ],
  )
  assert.equal(
    groups.reduce((sum, row) => sum + row.change, 0),
    entries.length - previous.length,
  )
  assert.deepEqual(compareGroups([], [], 'publisher'), [])
})

test('daily counts include empty days on both sides of New Year', () => {
  const rows = [entry('2026-12-31', true), entry('2026-12-31'), entry('2027-01-02')]
  const days = dailyCoverage(rows, { from: '2026-12-28', date: '2027-01-03' })
  assert.deepEqual(
    days.map((d) => d.total),
    [0, 0, 0, 2, 0, 1, 0],
  )
  assert.equal(days[3].abroad, 1)
  assert.equal(days[3].home, 1)
  assert.equal(days[4].label, 'Jan 1')
  assert.equal(days[4].year, 2027)
})
