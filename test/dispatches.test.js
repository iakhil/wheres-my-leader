import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseDispatch, parseStatements, parseOfficialPage, articleLinks } from '../scripts/dispatches.mjs'
import { discoverReleases } from '../scripts/x.mjs'
import { asOf } from '../src/model.js'

const now = Date.parse('2026-12-14T05:00:00Z')
const article = 'https://www.tribuneindia.com/news/india/pm-modi-lands-in-us/'
const release = 'https://www.pmindia.gov.in/en/news_updates/pms-visit-to-canada/'

test('Article discovery requires a publisher URL and a report of an actual arrival', () => {
  const link = (url) => '<a href="' + url + '">news</a>'
  assert.deepEqual(
    articleLinks(
      link(article) + link(article) + link(article.replace('www.tribuneindia.com', 'example.org')),
    ),
    [article],
  )
  const dispatch = (articleBody, datePublished = '2026-12-14T07:42:51+05:30') =>
    parseDispatch(
      '<script type="application/ld+json">' + JSON.stringify({ articleBody, datePublished }) + '</script>',
      article,
      now,
    )
  const sentence = 'Prime Minister Narendra Modi reached a city, US, for the G20 summit.'
  assert.deepEqual(dispatch(sentence + 'Modi will also attend talks.'), [
    {
      id: 'in',
      date: '2026-12-13',
      country: 'United States',
      region: '',
      purpose: 'G20 summit.',
      url: article,
    },
  ])
  assert.deepEqual(dispatch(sentence, '2026-12-15T10:00:00Z'), [])
  assert.deepEqual(dispatch(sentence.replace('reached', 'will reach')), [])
  assert.deepEqual(dispatch(sentence.replace('Narendra Modi', 'another minister')), [])
  assert.deepEqual(dispatch(sentence.replace(', US,', ',')), [])
})

test('Government reports require a dated visit by the named visitor', () => {
  const summary =
    'Prime Minister Shri Narendra Modi paid an official visit to Canada from 11–12 December 2026.'
  const page = (text) => '<div id="printable"><p>' + text + '</p></div>'
  const expected = [
    {
      id: 'in',
      date: '2026-12-12',
      country: 'Canada',
      region: '',
      purpose: 'Official visit.',
      url: release,
    },
  ]
  assert.deepEqual(parseOfficialPage(page(summary), release, now), expected)
  assert.deepEqual(
    parseStatements(
      '<div class="news-description"><h3><a href="' +
        release +
        '?comment=disable">Visit</a></h3><p>' +
        summary +
        '</p></div>',
      now,
    ),
    expected,
  )
  assert.deepEqual(parseOfficialPage(page(summary), release, Date.parse('2026-12-10')), [])
  assert.deepEqual(parseOfficialPage(page(summary.replace('paid', 'will pay')), release, now), [])
  assert.deepEqual(
    parseOfficialPage(page(summary.replace('Narendra Modi', 'Mark Carney')), release, now),
    [],
  )
  assert.deepEqual(parseOfficialPage(page(summary), 'https://example.com/', now), [])
})

test('X is opt-in and only discovers independent official release URLs', async () => {
  let calls = 0
  const request = async (url, options) => {
    calls++
    assert.equal(url.origin, 'https://api.x.com')
    assert.equal(url.pathname, '/2/tweets/search/recent')
    assert.equal(options.headers.Authorization, 'Bearer example-token')
    assert.equal(options.redirect, 'error')
    const urls = [
      release + '?tracking=1',
      release,
      release.replace('pmindia.gov.in', 'pmindia.gov.in.invalid'),
      'http://127.0.0.1/',
      'https://www.pmindia.gov.in/en/unrelated/',
    ].map((expanded_url) => ({ expanded_url }))
    return Response.json({ data: [{ text: 'Unverified claim', entities: { urls } }, { text: 'No links' }] })
  }
  assert.deepEqual(await discoverReleases('', request), [])
  assert.equal(calls, 0)
  assert.deepEqual(await discoverReleases('example-token', request), [release])
  assert.equal(calls, 1)
  await assert.rejects(
    discoverReleases('example-token', async () => new Response('', { status: 429 })),
    /HTTP 429/,
  )
})

test('Newer dated evidence supersedes stale reports without rewriting history', () => {
  const visit = (date) => asOf(date, 'Modi')[0].latest
  assert.equal(visit('2026-12-06').region, 'Andhra Pradesh')
  assert.equal(visit('2026-12-11').country, 'Czechia')
  assert.equal(visit('2026-12-12').country, 'Canada')
  assert.equal(visit('2026-12-13').country, 'United States')
  assert.equal(visit('2026-12-13').abroad, true)
})

const story = {
  articleBody: 'Prime Minister Narendra Modi arrived in Canada for an official visit.',
  datePublished: '2026-12-12T08:30:00Z',
}
const structured = (data) => '<script type="application/ld+json">' + JSON.stringify(data) + '</script>'
test('publisher metadata may mix unrelated JSON, arrays and article graphs', () => {
  const html =
    '<script type="application/ld+json">{oops}</script>' +
    structured([null, { articleBody: {}, datePublished: 'bad' }, { '@graph': [null, story] }])
  assert.equal(parseDispatch(html, article, now)[0].country, 'Canada')
  assert.deepEqual(parseDispatch(structured([null, {}]), article, now), [])
})

test('press timestamps need a zone and valid calendar day, including at year boundaries', () => {
  for (const datePublished of [
    '2026-03-12',
    '2026-02-29T04:00:00Z',
    '2026-03-01T14:30:00',
    '2026-05-01T24:30Z',
  ]) {
    assert.deepEqual(parseDispatch(structured({ ...story, datePublished }), article, now), [])
  }
  const us = {
    ...story,
    articleBody: story.articleBody.replace('Canada', 'US'),
    datePublished: '2026-01-01T01:00:00Z',
  }
  assert.deepEqual(parseDispatch(structured(us), article, now), [])
})

test('official release paragraphs retain word boundaries and override teaser metadata', () => {
  const teaser =
    '<meta name="description" content="Narendra Modi paid a state visit to Brazil on 1 May 2026.">'
  const body =
    '<div id="printable"><p>Narendra Modi paid an official visit</p><p>to Canada from 1 to 2 Dec. 2026.</p></div>'
  assert.deepEqual(
    parseOfficialPage(teaser + body, release, now).map((r) => [r.date, r.country]),
    [['2026-12-02', 'Canada']],
  )
  assert.deepEqual(parseOfficialPage(teaser + body.replace('paid', 'will pay'), release, now), [])
})

test('denials and unconfirmed leads cannot create visits', () => {
  for (const prefix of ['Officials denied that ', 'Unconfirmed reports claim ', 'It is not true that ']) {
    const html =
      '<div id="printable"><p>' +
      prefix +
      'Narendra Modi paid an official visit to Canada on 2 May 2026.</p></div>'
    assert.deepEqual(parseOfficialPage(html, release, now), [])
    assert.deepEqual(
      parseDispatch(structured({ ...story, articleBody: prefix + story.articleBody }), article, now),
      [],
    )
  }
})

test('press parser also validates direct calls and drops tracking and fragment data', () => {
  for (const url of [
    'https://example.org/news/india/story/',
    article.replace('https://', 'https://name@'),
    article.replace('https:', 'http:'),
  ]) {
    assert.deepEqual(parseDispatch(structured(story), url, now), [])
  }
  assert.equal(parseDispatch(structured(story), article + '?ref=mail#extra', now)[0].url, article)
})

test('country abbreviations stay inside the lead but later sentences are excluded', () => {
  for (const place of ['U.S.', 'U.S.A.', 'U.K.', 'U.A.E.']) {
    const articleBody = 'Mr. Narendra Modi arrived in the ' + place + ' for the G20 summit.'
    assert.equal(parseDispatch(structured({ ...story, articleBody }), article, now).length, 1, place)
    assert.deepEqual(
      parseDispatch(structured({ ...story, articleBody: 'A correction. ' + articleBody }), article, now),
      [],
    )
  }
})

test('focused discovery ignores headlines for other leaders', () => {
  const html = '<a href="' + article + '">news</a>'
  assert.deepEqual(articleLinks(html, [{ label: 'Carney' }]), [])
  assert.deepEqual(articleLinks(html, [{ label: 'Modi' }]), [article])
})

test('discovery matches a leading surname only in the article slug', () => {
  const url = article.replace('/pm-modi-', '/modi-')
  const other = article.replace('/india/pm-modi-', '/modi/minister-')
  assert.deepEqual(articleLinks('<a href="' + url + '">A</a><a href="' + other + '">B</a>'), [url])
})

test('a matching suffix or a disputed arrival is not a confirmed subject', () => {
  for (const prefix of ['Fake', 'Sources claimed that ', 'It was not ', 'Allegedly ']) {
    const articleBody = prefix + 'Narendra Modi arrived in Canada for an official visit.'
    assert.deepEqual(parseDispatch(structured({ ...story, articleBody }), article, now), [])
  }
  const articleBody = story.articleBody.replace('visit.', 'visit, a claim officials denied.')
  assert.deepEqual(parseDispatch(structured({ ...story, articleBody }), article, now), [])
})

test('X discovery isolates malformed entities and enforces the link cap', async () => {
  const links = Array.from({ length: 7 }, (_, i) => release.replace('canada', 'canada-' + i))
  const data = [
    null,
    { entities: { urls: {} } },
    { entities: { urls: [null, ...links.map((expanded_url) => ({ expanded_url }))] } },
  ]
  assert.deepEqual(await discoverReleases('test', async () => Response.json({ data })), links.slice(0, 5))
  await assert.rejects(
    discoverReleases('test', async () => Response.json({ data: {} })),
    /Unexpected/,
  )
})
