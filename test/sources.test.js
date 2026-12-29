import { test } from 'node:test'
import assert from 'node:assert/strict'
import { asOf, dates, archive } from '../src/model.js'
import { anchors } from '../src/geography.js'
import {
  destination,
  endDate,
  eligible,
  parseIndia,
  parseGallery,
  parseTrips,
} from '../scripts/sources.mjs'

const now = Date.parse('2026-12-13T12:00:00Z')
test('published dates support both word orders and cross-month spans', () => {
  for (const date of ['May 13–15', '13-15 May', '15th May, 2026', 'April 30–May 15', '30 April – 15 May'])
    assert.equal(endDate(date, 2026), '2026-05-15')
  for (const date of ['May 2026', '31 February', 'Mid May', 'May 12 or June 2', 'May 15 2025', 'TBC'])
    assert.equal(endDate(date, 2026), null)
  assert.equal(eligible('2026-12-10', now), true)
  assert.equal(eligible('2026-12-10', now - 1), false)
})
test('travel tables handle rowspans, remove precise details, skip plans and recent activity', () => {
  const header = '<tr><th>#</th><th>Country</th><th>Areas visited</th><th>Dates</th><th>Details</th></tr>'
  const row = '<tr><td>6</td><td>France</td><td>Venue</td><td>May 3</td><td>Attended G7 summit</td></tr>'
  const html =
    '<h2>2026</h2><table class="wikitable">' +
    header +
    '<tr><td rowspan="2">5</td><td>Germany</td><td>City name</td><td>May 1–2<sup>[1]</sup></td><td>Met with the chancellor.</td></tr>' +
    row.replace('<td>6</td>', '') +
    row.replace('May 3', 'December 11') +
    row.replace('France', 'Unknown country') +
    row.replace('Attended', 'Will attend') +
    '</table><h3>Future trips</h3><table class="wikitable">' +
    header +
    row +
    '</table>'
  const results = parseTrips(
    html,
    archive.find((l) => l.id === 'us'),
    now,
  )
  assert.deepEqual(
    results.map((r) => [r.date, r.country, r.purpose]),
    [
      ['2026-05-02', 'Germany', 'Bilateral talks.'],
      ['2026-05-03', 'France', 'G7 summit.'],
    ],
  )
  assert.ok(!JSON.stringify(results).includes('Venue'))
})
test('government parsers only keep dated events with a recognizable region', () => {
  const html =
    '<table><tr><td>30-31st October, 2026</td><td>Gujarat (district)</td><td>Laying of Foundation Stone</td></tr></table>'
  assert.equal(parseIndia(html, now)[0].region, 'Gujarat')
  assert.deepEqual(parseIndia(html.replace('Gujarat', 'Unknown'), now), [])
  const photo =
    '<img alt="President Donald J. Trump signs an executive order in the Oval Office, Tuesday, June 2, 2026.">'
  assert.equal(parseGallery(photo, now)[0].region, 'Washington, D.C.')
  assert.equal(parseGallery(photo.replace('June 2', 'December 13'), now).length, 0)
})
test('archive has valid source links, country anchors, and historical filters', () => {
  for (const leader of archive) {
    assert.ok(leader.reports.length)
    for (const report of leader.reports) {
      assert.equal(new URL(report.url).protocol, 'https:')
      assert.ok(anchors.has(report.country), report.country)
      assert.ok(report.purpose)
    }
  }
  assert.equal(asOf(dates[0]).length, archive.length)
  assert.equal(asOf('2025-12-31').length, 0)
  assert.equal(asOf('2026-06-05', 'modi', 'home')[0].latest.region, 'Gujarat')
  assert.equal(asOf('2026-06-05', 'modi', 'abroad').length, 0)
  assert.ok(asOf('2026-05-02', 'VIETNAM').some((l) => l.id === 'jp'))
})

test('both ends of a range must be real dates in chronological order', () => {
  for (const text of ['April 31–May 1', '31 February – 3 March', 'May 17–12', 'June 1–May 30', 'May 0–3']) {
    assert.equal(endDate(text, 2026), null, text)
  }
  assert.equal(endDate('February 29–March 2', 2028), '2028-03-02')
})

test('abbreviations and to ranges still require complete, unambiguous dates', () => {
  assert.equal(endDate('Sept. 29 to Oct. 2, 2026'), '2026-10-02')
  assert.equal(endDate('1ST to 3rd JAN 2026'), '2026-01-03')
  assert.equal(endDate('2 May June 2026'), null)
  assert.equal(endDate('Jan or Feb 2026'), null)
})

test('a remote or cancelled event is insufficient evidence for a visit', () => {
  for (const qualifier of ['postponed', 'virtual', 'via video conference', 'called off']) {
    const event = 'Foundation stone ceremony ' + qualifier
    assert.deepEqual(
      parseIndia('<table><tr><td>2 May 2026</td><td>Goa</td><td>' + event + '</td></tr></table>', now),
      [],
    )
    const caption =
      'President Donald Trump delivers remarks ' + qualifier + ' in Austin, Texas, May 2, 2026.'
    assert.deepEqual(parseGallery('<img alt="' + caption + '">', now), [])
  }
})

test('gallery recovers a missing alt from its own figure and isolates broken links', () => {
  const caption = 'President Donald Trump delivers remarks in Austin, Texas, May 2, 2026.'
  const html =
    '<a href="http://["><img alt="' +
    caption +
    '"></a>' +
    '<figure><a href="/gallery/remarks/"><img alt=""></a><figcaption>' +
    caption.replace('May 2', 'May 3') +
    '</figcaption></figure>'
  assert.deepEqual(
    parseGallery(html, now).map((r) => r.url),
    ['https://www.whitehouse.gov/gallery/', 'https://www.whitehouse.gov/gallery/remarks/'],
  )
})

test('trip tables can have introductory rows and nested layout tables', () => {
  const header =
    '<tr><th colspan="3">Itinerary</th></tr><tr><th>Country</th><th>Dates</th><th>Remarks</th></tr>'
  const row = '<tr><td>Germany</td><td>June 6</td><td>Official visit</td></tr>'
  const html =
    '<h2>2026</h2><table class="wikitable">' +
    header +
    row +
    '<tr><td><table>' +
    row +
    '</table></td></tr></table>'
  assert.deepEqual(
    parseTrips(html, archive[0], now).map((r) => r.country),
    ['Germany'],
  )
})

test('country normalization remains an exact lookup without inferring a city', () => {
  assert.equal(destination(' the United States of America '), 'United States')
  assert.equal(destination('U.S.A.'), 'United States')
  assert.equal(destination("People's Republic of China"), 'China')
  assert.equal(destination('U.K.'), 'United Kingdom')
  assert.equal(destination('Paris, France'), undefined)
  assert.equal(destination('New York'), undefined)
})

test('archive delays reject rolled-over dates and non-calendar timestamps', () => {
  for (const date of ['2026-02-29', '2026-04-31', '2026-02-01T00:00:00Z', '2026-2-1', null]) {
    assert.equal(eligible(date, now), false)
  }
  assert.equal(eligible('2028-02-29', Date.parse('2028-03-03T12:00:00Z')), true)
})

test('past dates cannot turn planned sections or table titles into evidence', () => {
  const table =
    '<table class="wikitable"><tr><th>Country</th><th>Date</th><th>Purpose</th></tr><tr><td>France</td><td>March 3</td><td>State visit</td></tr></table>'
  const year = '<h2>2026</h2>'
  for (const html of [
    '<h2>2026 planned trips</h2>' + table,
    year + table.replace('<tr>', '<caption>Future visits</caption><tr>'),
    year + table.replace('<tr>', '<tr><th colspan="3">Tentative</th></tr><tr>'),
  ]) {
    assert.deepEqual(parseTrips(html, archive[0], now), [])
  }
  assert.equal(parseTrips(year + table, archive[0], now).length, 1)
})

test('fully dated ranges honor the start heading and end in the stated year', () => {
  assert.equal(endDate('31 Dec. 2026 – 2 Jan. 2027', 2026), '2027-01-02')
  assert.equal(endDate('May 2, 2026 to May 3, 2026'), '2026-05-03')
  for (const date of [
    '31 December – 2 January 2027',
    '30 February 2026 – 1 March 2026',
    '1 January 2027 – 2 January 2027',
    'May 3 2026 – May 1 2026',
    'May 3 2026 – May 2 2036',
  ])
    assert.equal(endDate(date, 2026), null, date)
})

test('gallery skips conflicting state and date references', () => {
  for (const detail of [
    'after leaving Austin, Texas,',
    'after a meeting at the White House,',
    'on May 1, 2026,',
  ]) {
    assert.deepEqual(
      parseGallery(
        '<img alt="President Donald Trump delivers remarks in Miami, Florida, ' +
          detail +
          ' May 2, 2026.">',
        now,
      ),
      [],
    )
  }
})

test('a year beneath a cancelled section stays blocked until the next peer section', () => {
  const table =
    '<table class="wikitable"><tr><th>Country</th><th>Dates</th><th>Notes</th></tr><tr><td>Germany</td><td>May 6</td><td>Official visit</td></tr></table>'
  const html =
    '<h2>Cancelled trips</h2><h3>2026</h3>' +
    table +
    '<h2>Completed visits</h2><h3>2026</h3>' +
    table.replace('May 6', 'June 5')
  assert.deepEqual(
    parseTrips(html, archive[0], now).map((r) => r.date),
    ['2026-06-05'],
  )
})

test('summit mentions do not establish attendance by a delegate or remote speaker', () => {
  const table =
    '<h2>2026</h2><table class="wikitable"><tr><th>Country</th><th>Date</th><th>Purpose</th></tr><tr><td>France</td><td>May 6</td><td>EVENT at G7 summit</td></tr></table>'
  for (const phrase of [
    'Represented by a minister',
    'Unable to attend',
    'Sent a video message',
    'Participated in absentia',
    'Pre-recorded address',
    'Declined to participate',
  ]) {
    assert.deepEqual(parseTrips(table.replace('EVENT', phrase), archive[0], now), [], phrase)
  }
})

test('domestic regions preserve whole state lists and never retain local annotations', () => {
  const parse = (place) =>
    parseIndia(
      '<table><tr><td>1 May 2026</td><td>' + place + '</td><td>Foundation stone ceremony</td></tr></table>',
      now,
    )
  assert.equal(
    parse('West Bengal (a), Bihar (b) and Uttar Pradesh (c)')[0].region,
    'West Bengal, Bihar, and Uttar Pradesh',
  )
  assert.equal(parse('karnataka (a & b) & Gujarat (c (d))')[0].region, 'Karnataka and Gujarat')
  assert.equal(parse('Jammu and Kashmir (a)')[0].region, 'Jammu and Kashmir')
  for (const place of ['Goa (a) & Unknown', 'Goa (a', 'Goa (a) at a venue', 'Goa,', 'Goan'])
    assert.deepEqual(parse(place), [])
})
