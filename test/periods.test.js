import { test } from 'node:test'
import assert from 'node:assert/strict'
import { reportWindow, previousWindow } from '../src/periods.js'
test('report windows include the cutoff and count calendar days, even on leap years', () => {
  assert.deepEqual(reportWindow('2028-03-06', 7), { from: '2028-02-29', date: '2028-03-06' })
  assert.equal(reportWindow('2027-01-01', 30).from, '2026-12-03')
  assert.equal(reportWindow('2026-03-31', 90).from, '2026-01-01')
  assert.throws(() => reportWindow('2026-12-13', -7), RangeError)
})

test('comparison windows stop before the selected days and exclude partial history', () => {
  assert.deepEqual(previousWindow('2026-12-13', 30, '2026-10-15'), {
    from: '2026-10-15',
    date: '2026-11-13',
  })
  assert.equal(previousWindow('2026-12-13', 30, '2026-10-16'), undefined)
  assert.deepEqual(previousWindow('2027-01-01', 7, '2026-01-01'), {
    from: '2026-12-19',
    date: '2026-12-25',
  })
})
