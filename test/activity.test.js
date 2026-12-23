import { test } from 'node:test'
import assert from 'node:assert/strict'
import { byVisitType, activityThrough, dates, asOf, reportLag } from '../src/model.js'

test('Activity combines terms across fields and respects the archive date', () => {
  const query = '  SUMMIT  modi Florida   tribuneindia.com '
  const visits = activityThrough('2026-12-13', query)
  assert.equal(visits.length, 1)
  assert.equal(visits[0].report.id, 'in')
  assert.equal(activityThrough('2026-12-12', query).length, 0)
  assert.equal(asOf('2026-12-13', 'tribuneindia.com').length, 0)
})

test('Activity orders reports by date and accepts unaccented names', () => {
  const entries = activityThrough(dates[0], 'inacio')
  assert.ok(entries.length > 0)
  assert.ok(entries.every(({ leader }) => leader.id === 'br'))
  const days = entries.map(({ report }) => report.date)
  assert.deepEqual(days, [...days].sort().reverse())
})

test('map search matches destination aliases independently of the leader’s home country', () => {
  assert.equal(asOf('2026-12-13', 'USA   Modi')[0].id, 'in')
  assert.equal(asOf('2026-12-11', 'modi Czech Republic')[0].id, 'in')
  assert.equal(asOf('2026-12-11', 'modi USA').length, 0)
  assert.ok(activityThrough('2026-12-13', 'Modi USA Florida').length)
})

test('publisher filtering uses the source hostname rather than mentions in a report', () => {
  const results = activityThrough('2026-12-13', 'Canada', { publisher: 'pm.gc.ca' })
  assert.ok(results.length >= 2)
  assert.ok(results.every(({ report }) => new URL(report.url).hostname === 'www.pm.gc.ca'))
  assert.deepEqual(activityThrough(dates[0], '', { publisher: 'gc.ca' }), [])
})

test('date range includes both boundary dates and combines with source filters', () => {
  const rows = activityThrough('2026-12-12', '', { from: '2026-12-11' })
  assert.deepEqual([...new Set(rows.map(({ report }) => report.date))], ['2026-12-12', '2026-12-11'])
  assert.equal(
    activityThrough('2026-12-12', '', { from: '2026-12-11', publisher: 'tribuneindia.com' }).length,
    0,
  )
})

test('two-letter country codes avoid accidental substring matches', () => {
  const results = asOf('2026-12-13', 'us')
  assert.ok(results.some((l) => l.id === 'us'))
  assert.ok(results.some((l) => l.id === 'in'))
  assert.ok(!results.some((l) => l.id === 'au'))
  assert.ok(!asOf('2026-12-13', 'ca').some((l) => l.id === 'za'))
})

test('quoted terms keep words adjacent and accept smart quotes', () => {
  const date = '2026-12-13'
  assert.equal(
    activityThrough(date, 'Modi “strategic partnership”').some((e) => e.report.date === '2026-12-12'),
    true,
  )
  assert.ok(activityThrough(date, 'Florida summit').length)
  assert.equal(activityThrough(date, '"Florida summit"').length, 0)
  assert.equal(asOf(date, '"Narendra Modi"').length, 1)
  assert.equal(asOf(date, '"Modi Narendra"').length, 0)
})

test('exact destination and leader filters separate host and visitor reports', () => {
  const rows = activityThrough('2026-12-12', '', { leaderId: 'in', destination: 'Canada' })
  assert.ok(rows.length > 0)
  assert.ok(rows.every(({ leader, report }) => leader.id === 'in' && report.country === 'Canada'))
  assert.equal(
    activityThrough('2026-12-12', '', {
      leaderId: 'in',
      destination: 'Canada',
      from: '2026-12-12',
      publisher: 'en.wikipedia.org',
    }).length,
    0,
  )
})

test('report lag uses calendar days across leap years and time changes', () => {
  assert.equal(reportLag('2028-02-28', '2028-03-01'), '2 days before Mar 1, 2028')
  assert.equal(reportLag('2026-03-08', '2026-03-09'), '1 day before Mar 9, 2026')
  assert.equal(reportLag('2026-12-01', '2026-12-01'), '')
})

test('a quoted phrase cannot span the home country and the leader name', () => {
  for (const search of [asOf, activityThrough]) {
    assert.deepEqual(search('2026-12-13', '"India Narendra"'), [])
    assert.ok(search('2026-12-13', 'India Narendra').length)
  }
})

test('destination codes find visiting leaders without matching a publisher suffix', () => {
  const visitors = activityThrough('2026-12-12', 'Modi CA')
  assert.ok(visitors.length)
  assert.ok(visitors.every(({ report }) => report.country === 'Canada'))
  assert.equal(asOf('2026-12-12', 'Modi CA')[0].id, 'in')
  for (const { leader, report } of activityThrough('2026-12-13', 'in'))
    assert.ok(leader.id === 'in' || report.country === 'India')
})

test('the two visit types partition a filtered period without shifting dates', () => {
  const entries = activityThrough('2026-12-13', '', { from: '2026-11-14' })
  assert.equal(byVisitType(entries, 'all'), entries)
  const home = byVisitType(entries, 'home'),
    abroad = byVisitType(entries, 'abroad')
  assert.equal(home.length + abroad.length, entries.length)
  assert.ok(home.length && home.every(({ report, leader }) => report.country === leader.country))
  assert.ok(abroad.length && abroad.every(({ report, leader }) => report.country !== leader.country))
})
