import { test } from 'node:test'
import assert from 'node:assert/strict'
import { monthlyCoverage } from '../src/coverage.js'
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
