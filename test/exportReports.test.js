import { test } from 'node:test'
import assert from 'node:assert/strict'
import { reportCSV } from '../src/exportReports.js'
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
