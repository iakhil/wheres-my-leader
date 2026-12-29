import { test } from 'node:test'
import assert from 'node:assert/strict'
import { archive } from '../src/model.js'
import { readActivity, activityHash, readVisit, visitHash } from '../src/visitLinks.js'

test('Each report has an unambiguous link, including multiple visits on one day', () => {
  for (const { reports } of archive) {
    for (const report of reports) assert.equal(readVisit(visitHash(report)), report)
  }
})

test('Partial or unknown visit links never substitute a different report', () => {
  for (const hash of [
    '',
    '#visit=de&date=2026-11-30',
    '#visit=de&date=2026-11-30&country=Canada',
    '#visit=%',
  ]) {
    assert.equal(readVisit(hash), undefined)
  }
})

test('conflicting query fields never open an arbitrary destination', () => {
  assert.equal(readVisit('#visit=de&date=2026-11-30&country=Italy&country=Vatican+City'), undefined)
})

test('activity bookmarks preserve filters and omit typed searches', () => {
  const filters = {
    date: '2026-12-13',
    from: '2026-12-11',
    leaderId: 'in',
    destination: 'United States',
    oldest: true,
    summary: true,
    filter: 'abroad',
  }
  const hash = activityHash({ ...filters, query: 'private' })
  assert.ok(!hash.includes('private'))
  assert.deepEqual(readActivity(hash), filters)
  for (const invalid of [
    '#activity=2026-12-11&from=2026-12-12',
    hash + '&leaderId=ca',
    hash + '&source=bad',
    hash + '&visit=ca',
  ])
    assert.equal(readActivity(invalid), undefined)
})

test('a link cannot combine report selection with an Activity view', () => {
  const mixed = '#activity=2026-11-30&visit=de&date=2026-11-30&country=Italy'
  assert.equal(readActivity(mixed), undefined)
  assert.equal(readVisit(mixed), undefined)
})

test('only supported summary groupings round-trip in Activity links', () => {
  const options = { date: '2026-12-13', summary: true, group: 'leaderId' }
  assert.deepEqual(readActivity(activityHash(options)), options)
  assert.equal(readActivity(activityHash({ ...options, group: 'unknown' })), undefined)
  assert.equal(activityHash({ ...options, summary: false }), '#activity=2026-12-13')
})

test('rolling windows cannot be combined with a fixed start or invalid duration', () => {
  const options = { date: '2026-12-13', days: 30, summary: true }
  const link = activityHash({ ...options, from: '2026-12-11' })
  assert.deepEqual(readActivity(link), options)
  assert.equal(readActivity(link + '&from=2026-12-11'), undefined)
  assert.equal(readActivity('#activity=2026-12-13&days=31'), undefined)
})

test('the reviewed date correction preserves only the matching historical visit link', () => {
  const prior = '#visit=fr&date=2026-11-27&country=Belgium'
  const report = readVisit(prior)
  assert.equal(visitHash(report), '#visit=fr&date=2026-11-26&country=Belgium')
  assert.equal(readVisit(prior.replace('fr', 'de')).date, '2026-11-27')
  assert.equal(readVisit(prior.replace('11-27', '11-25')), undefined)
})
