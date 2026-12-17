import { test } from 'node:test'
import assert from 'node:assert/strict'
import { archive } from '../src/model.js'
import { readVisit, visitHash } from '../src/visitLinks.js'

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
