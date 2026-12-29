import { test } from 'node:test'
import assert from 'node:assert/strict'
import { reportFilename, reportCSV, comparisonCSV } from '../src/exportReports.js'
import { activityThrough } from '../src/model.js'
test('CSV exports matching reports with source URLs and stable column order', () => {
  const rows = activityThrough('2026-12-13', 'Florida Modi summit')
  const lines = reportCSV(rows).split('\r\n')
  assert.equal(lines.length, rows.length + 2)
  assert.ok(lines[0].startsWith('\uFEFF"Date","Leader"'))
  assert.ok(lines[1].includes('"Florida","Abroad"'))
  assert.ok(lines[1].endsWith('"' + rows[0].report.url + '"'))
})
test('CSV handles accents, quotes, embedded line breaks and formula prefixes', () => {
  const csv = reportCSV([
    { leader: { name: 'Inácio, "test"' }, report: { region: ' +1', purpose: '=test\nnext' } },
  ])
  assert.ok(csv.includes('"Inácio, ""test"""'))
  assert.ok(csv.includes('"\' +1"'))
  assert.ok(csv.includes('"\'=test\nnext"'))
})

test('comparisons keep numeric decreases usable and escape external labels', () => {
  const csv = comparisonCSV(
    [{ label: '-Text', count: 0, prior: 2, change: -2 }],
    'leaderId',
    { from: '2026-12-07', date: '2026-12-13' },
    { from: '2026-11-30', date: '2026-12-06' },
  )
  assert.ok(csv.startsWith('\uFEFF"Leader","Selected from"'))
  assert.equal(
    csv.split('\r\n')[1],
    `"'-Text","2026-12-07","2026-12-13","0","2026-11-30","2026-12-06","2","-2"`,
  )
})

test('report filenames distinguish saved and ranged exports without embedding search text', () => {
  const date = '2026-12-13'
  assert.equal(reportFilename(date), 'leader-visits-through-2026-12-13.csv')
  assert.equal(
    reportFilename(date, { from: '2026-12-07', savedOnly: true, query: 'private' }),
    'saved-leader-visits-from-2026-12-07-through-2026-12-13.csv',
  )
})
