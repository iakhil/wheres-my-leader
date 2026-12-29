import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { setTimeout as wait } from 'node:timers/promises'
import { JSDOM } from 'jsdom'
import { archive, dates, dateLabel } from '../src/model.js'

for (const [width, height] of [
  [1030, 775],
  [390, 320],
]) {
  test('Offline application at ' + width + 'px map width', async (t) => {
    const html = readFileSync(new URL('../dist/index.html', import.meta.url), 'utf8')
    const errors = []
    const dom = new JSDOM(html, {
      url: width > 600 ? 'https://example.test/wheres-my-leader/?private=1' : 'file:///index.html',
      runScripts: 'dangerously',
      pretendToBeVisual: true,
      beforeParse(window) {
        window.addEventListener('error', (err) => errors.push(err.message))
        window.ResizeObserver = class {
          constructor(fn) {
            this.fn = fn
          }
          observe(el) {
            Object.defineProperties(el, { clientWidth: { value: width }, clientHeight: { value: height } })
            this.fn()
          }
          disconnect() {}
        }
        window.HTMLDialogElement.prototype.showModal = function () {
          this.open = true
        }
      },
    })
    t.after(() => dom.window.close())
    const doc = dom.window.document
    const one = (selector) => doc.querySelector(selector)
    const all = (selector) => [...doc.querySelectorAll(selector)]
    async function waitForElement(selector, count = 1) {
      for (let i = 0; i < 250 && all(selector).length < count; i++) await wait(10)
      assert.ok(one(selector), selector)
      return one(selector)
    }
    async function click(selector) {
      assert.ok(one(selector), selector)
      one(selector).click()
      await wait(25)
    }
    await waitForElement('.pin', archive.length)
    assert.deepEqual(errors, [])
    assert.equal(all('.row').length, archive.length)
    assert.equal(all('.row .photo').length, archive.length)
    assert.equal(all('.row .home-flag').length, archive.length)
    assert.equal(all('.pin').length, archive.length)
    assert.ok(all('.geography path').length > 150)
    assert.ok(all('img').every((img) => img.src.startsWith('data:image/')))
    if (width < 600) {
      await click('[aria-label="Hide map"]')
      assert.ok(one('.map.collapsed .date-nav'))
      await click('[aria-label="Show map"]')
      assert.ok(!one('.map.collapsed'))
    }
    await click('[aria-label="Map layers"]')
    assert.ok(one('.graticule'))
    await click('.layer-list button:last-child')
    assert.ok(!one('.graticule'))
    if (width > 600) assert.equal(dom.window.localStorage.getItem('wml-layer-grid'), 'off')
    await click('[aria-label="Map layers"]')
    const initial = one('.geography g').getAttribute('transform')
    async function mapKey(key, selector = '.surface') {
      one(selector).dispatchEvent(new dom.window.KeyboardEvent('keydown', { key, bubbles: true }))
      await wait(25)
      return one('.geography g').getAttribute('transform')
    }
    const zoomed = await mapKey('+')
    assert.notEqual(zoomed, initial)
    const panned = await mapKey('ArrowRight')
    assert.notEqual(panned, zoomed)
    assert.equal(await mapKey('ArrowLeft', '.pin'), panned)
    assert.equal(await mapKey('Home'), initial)
    await click('[aria-label="Zoom in"]')
    assert.notEqual(one('.geography g').getAttribute('transform'), initial)
    await click('[aria-label="Reset map"]')
    assert.equal(one('.geography g').getAttribute('transform'), initial)
    if (width > 600) {
      one('.pin').focus()
      const card = await waitForElement('.map-preview')
      assert.ok(card.querySelector('time').dateTime)
      assert.ok(one('.pin').getAttribute('aria-label').includes(card.querySelector('p').textContent))
      await escapeFrom('.pin')
      assert.ok(!one('.map-preview'))
    }
    await click('.pin')
    assert.ok(one('.profile'))
    async function escapeFrom(selector) {
      one(selector).focus()
      one(selector).dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
      await wait(25)
    }
    await click('[aria-label="Map layers"]')
    await escapeFrom('.layer-list button')
    assert.equal(doc.activeElement, one('[aria-label="Map layers"]'))
    assert.ok(!one('.layer-list'))
    assert.ok(one('.profile'))
    assert.match(one('.recent a').href, /^https:/)
    await click('.back')
    const listDates = all('.row time').map((t) => t.dateTime)
    assert.deepEqual(listDates, [...listDates].sort().reverse())
    await click('.sort-button')
    await escapeFrom('.sort-menu button')
    assert.ok(!one('.sort-menu'))
    assert.equal(doc.activeElement, one('.sort-button'))
    await click('.sort-button')
    await click('.sort-menu button:nth-child(2)')
    const oldestFirst = all('.row time').map((t) => t.dateTime)
    assert.deepEqual(oldestFirst, [...listDates].sort())
    assert.ok(one('.lag-days'))
    await click('.row')
    assert.match(one('.report-lag').textContent, /days? before/)
    await click('.back')
    await click('.sort-button')
    await click('.sort-menu button:last-child')
    assert.equal(doc.activeElement, one('.sort-button'))
    one('aside .scroll').scrollTop = 220
    await click('.row:nth-child(6)')
    await click('.back')
    assert.equal(one('aside .scroll').scrollTop, 220)
    assert.equal(doc.activeElement, one('.row:nth-child(6)'))
    assert.match(one('.sort-button').textContent, /Country/)
    const abroadCount = Number(one('.filters button:last-child span').textContent)
    await click('.filters button:last-child')
    assert.equal(all('.row').length, abroadCount)
    assert.ok(all('.row').length > 0)
    assert.ok(all('.row').every((row) => row.textContent.includes('Abroad')))
    await click('.filters button:first-child')
    const input = one('.search input')
    doc.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: '/', bubbles: true }))
    assert.equal(doc.activeElement, input)
    const setter = Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value').set
    setter.call(input, 'India')
    input.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    await wait(30)
    assert.ok(all('.row').some((item) => item.textContent.includes('Modi')))
    await click('[aria-label="Clear search"]')
    assert.equal(doc.activeElement, input)
    assert.equal(input.value, '')
    const date = one('select')
    const latest = date.value
    const slider = one('[aria-label="Report timeline"]')
    setter.call(slider, '0')
    slider.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    await wait(30)
    assert.ok(one('[aria-label="Previous report date"]').disabled)
    assert.equal(date.value, date.options[date.options.length - 1].value)
    await click('.latest')
    assert.equal(date.value, latest)
    assert.ok(one('[aria-label="Next report date"]').disabled)
    await click('[aria-label="Previous report date"]')
    assert.ok(date.value < latest)
    await click('[aria-label="Next report date"]')
    assert.equal(date.value, latest)
    date.value = '2026-05-02'
    date.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await wait(30)
    assert.ok(all('.row').length > 0)
    assert.ok(!doc.querySelector('aside').textContent.includes('Dec 10, 2026'))
    await click('nav button:last-child')
    assert.ok(one('.activity article'))
    assert.match(doc.title, /Activity · May 2, 2026/)
    await click('.periods button:nth-child(2)')
    assert.equal(one('[aria-label="Reports from"]').selectedOptions[0].textContent, 'Apr 26, 2026')
    assert.equal(one('.periods button:nth-child(2)').getAttribute('aria-pressed'), 'true')
    if (width > 600) assert.match(dom.window.location.hash, /days=7/)
    await click('.summary-toggle')
    assert.equal(all('.period-row').length, 2)
    assert.equal(Number(one('.period-row strong').textContent), all('.activity article').length)
    assert.match(one('.period-row:last-child').textContent, /Apr 19, 2026 – Apr 25, 2026/)
    assert.match(one('.comparison + .chart-heading').textContent, /Reports by day/)
    assert.equal(all('.month').length, 7)
    assert.equal(
      all('.month strong').reduce((sum, el) => sum + Number(el.textContent), 0),
      all('.activity article').length,
    )
    assert.ok(one('.coverage .csv'))
    assert.equal(one('.group-counts thead th').textContent, 'Destination')
    const grouping = one('[aria-label="Group reports by"]')
    grouping.value = 'leaderId'
    grouping.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await wait(30)
    assert.equal(one('.group-counts thead th').textContent, 'Leader')
    assert.ok(one('.group-counts tbody button[aria-label]'))
    grouping.value = 'destination'
    grouping.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await wait(30)
    assert.equal(one('.group-counts thead th').textContent, 'Destination')
    const priorCount = Number(one('.period-row:last-child strong').textContent)
    await click('.period-row:last-child')
    assert.equal(all('.activity article').length, priorCount)
    assert.equal(doc.activeElement, one('.summary-toggle'))
    assert.equal(one('[aria-label="Reports from"]').value, '2026-04-19')
    assert.equal(one('[aria-label="Reports through"]').value, '2026-04-25')
    await click('.periods button:nth-child(2)')
    await click('.summary-toggle')
    const dayCount = Number(one('.month:last-child strong').textContent)
    await click('.month:last-child')
    assert.equal(all('.activity article').length, dayCount)
    assert.equal(one('[aria-label="Reports from"]').value, '2026-04-25')
    assert.equal(one('[aria-label="Reports through"]').value, '2026-04-25')
    await click('.periods button:nth-child(2)')
    await click('.summary-toggle')
    const cutoff = one('[aria-label="Reports through"]')
    cutoff.value = dates.at(-1)
    cutoff.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await wait(30)
    assert.equal(
      one('[aria-label="Reports from"]').selectedOptions[0].textContent,
      dateLabel(Date.parse(dates.at(-1)) - 6 * 86400000),
    )
    assert.ok(one('.insufficient'))
    assert.equal(all('.period-row').length, 0)
    await click('.summary-toggle')
    cutoff.value = '2026-05-02'
    cutoff.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await wait(30)
    await click('.periods button:first-child')
    assert.equal(one('[aria-label="Reports from"]').value, '')
    await click('.summary-toggle')
    assert.equal(all('.coverage dd').length, 4)
    assert.equal(Number(all('.coverage dd')[2].textContent), all('.activity > div > h3').length)
    assert.ok(one('.groups.collapsed button:nth-child(6)'))
    await click('.more-groups')
    assert.ok(!one('.groups.collapsed'))
    await click('.more-groups')
    assert.ok(one('.groups.collapsed'))
    const groupCount = Number(one('.groups button strong').textContent)
    await click('.groups button')
    assert.equal(all('.activity article').length, groupCount)
    const place = one('[aria-label="Filter by destination"]')
    assert.ok(place.value)
    place.value = ''
    place.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await click('.summary-toggle')
    const lastMonthCount = Number(one('.month:last-child strong').textContent)
    await click('.month:last-child')
    assert.ok(!one('.coverage'))
    assert.equal(all('.activity article').length, lastMonthCount)
    assert.equal(doc.activeElement, one('.summary-toggle'))
    const start = one('[aria-label="Reports from"]')
    start.value = ''
    start.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await wait(30)
    if (width > 600) {
      await click('.activity-share .copy-link')
      assert.equal(
        one('.activity-share input').value,
        'https://example.test/wheres-my-leader/#activity=2026-05-02',
      )
    } else assert.ok(!one('.activity-share button'))
    const latestHeading = one('.activity > div > h3').textContent
    await click('.activity-order .sort-button')
    assert.equal(all('.activity > div > h3').at(-1).textContent, latestHeading)
    assert.notEqual(one('.activity > div > h3').textContent, latestHeading)
    await click('.activity-order .sort-button')
    await click('.toggle-refine')
    assert.ok(one('.refinements.expanded'))
    const fromChoice = one('[aria-label="Reports from"]')
    fromChoice.value = '2026-05-02'
    fromChoice.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await wait(30)
    assert.equal(all('.activity > div > h3').length, 1)
    await click('.toggle-refine')
    assert.match(one('.selections').textContent, /May 2/)
    await click('.selections')
    assert.ok(one('.refinements.expanded'))
    await click('[aria-label="Previous report date"]')
    assert.equal(fromChoice.value, one('select').value)
    await click('[aria-label="Next report date"]')
    fromChoice.value = ''
    fromChoice.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    const sourceChoice = one('.refinements label:last-child select')
    sourceChoice.value = 'en.wikipedia.org'
    sourceChoice.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await wait(30)
    assert.ok(all('.activity article a').every((a) => a.hostname === 'en.wikipedia.org'))
    sourceChoice.value = ''
    sourceChoice.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await wait(30)
    const reportCount = all('.activity article').length
    const foreignCount = Number(one('.activity .filters button:last-child span').textContent)
    await click('.activity .filters button:last-child')
    assert.equal(all('.activity article').length, foreignCount)
    assert.equal(all('.activity .meta .away').length, foreignCount)
    await click('.activity .filters button:nth-child(2)')
    assert.equal(all('.activity article').length, reportCount - foreignCount)
    assert.equal(all('.activity .meta .away').length, 0)
    await click('.activity .filters button:first-child')
    const activityDate = one('select')
    activityDate.value = '2026-12-01'
    activityDate.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await wait(30)
    setter.call(one('.activity input'), 'Vatican')
    one('.activity input').dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    await click('.activity .filters button:last-child')
    one('.activity').scrollTop = 120
    const visit = all('.activity article').find((article) => article.textContent.includes('Vatican City'))
    visit.querySelector('button').click()
    const marker = await waitForElement('.pin.highlight')
    assert.match(one('.recent h2').textContent, /Vatican City/)
    assert.match(doc.title, /Friedrich Merz · Vatican City · Nov 30, 2026/)
    assert.match(marker.getAttribute('aria-label'), /Vatican City/)
    if (width > 600) assert.ok(!one('.graticule'))
    assert.match(one('.timeline').textContent, /Italy/)
    assert.equal(
      dom.window.location.hash,
      dom.window.location.protocol === 'file:' ? '' : '#visit=de&date=2026-11-30&country=Vatican+City',
    )
    assert.equal(one('select').value, '2026-11-30')
    if (width > 600) {
      const expectedLink =
        'https://example.test/wheres-my-leader/#visit=de&date=2026-11-30&country=Vatican+City'
      await click('.copy-link')
      assert.equal(one('.copy-field input').value, expectedLink)
      let copied
      dom.window.navigator.clipboard = {
        writeText: async (text) => {
          copied = text
        },
      }
      await click('.copy-link')
      assert.equal(copied, expectedLink)
      assert.equal(one('.copy-link').textContent, 'Copied')
      assert.ok(!one('.copy-field'))
    } else {
      assert.ok(!one('.copy-link'))
    }
    await click('.recent .save-report')
    assert.equal(one('.recent .save-report').getAttribute('aria-pressed'), 'true')
    if (width > 600)
      assert.deepEqual(JSON.parse(dom.window.localStorage.getItem('wml-saved-reports')), [
        '#visit=de&date=2026-11-30&country=Vatican+City',
      ])
    else assert.ok(one('.storage-notice'))
    await click('.timeline .save-report')
    assert.match(one('.recent h2').textContent, /Vatican City/)
    assert.equal(one('.timeline .save-report').getAttribute('aria-pressed'), 'true')
    assert.match(one('.open-saved').textContent, /\(2\)/)
    await click('.timeline .save-report')
    await click('.timeline .show-visit')
    assert.match(one('.recent h2').textContent, /Italy/)
    assert.equal(one('.recent .save-report').getAttribute('aria-pressed'), 'false')
    assert.equal(
      dom.window.location.hash,
      dom.window.location.protocol === 'file:' ? '' : '#visit=de&date=2026-11-30&country=Italy',
    )
    assert.match(one('.pin.highlight').getAttribute('aria-label'), /Italy/)
    await click('.profile-nav button:last-child')
    assert.match(one('.recent h2').textContent, /Vatican City/)
    const olderDate = one('.timeline article:nth-of-type(2) time').dateTime
    await click('.timeline article:nth-of-type(2) .show-visit')
    assert.equal(one('select').value, olderDate)
    assert.equal(one('.recent h3').textContent, 'Archived report')
    await click('.newest')
    const newest = archive.find((leader) => leader.id === 'de').reports[0]
    assert.equal(one('select').value, newest.date)
    assert.equal(one('.recent a').href, newest.url)
    await click('.profile-nav button:last-child')
    assert.match(one('.recent h2').textContent, /Vatican City/)
    await click('.back')
    await waitForElement('.activity article')
    assert.equal(one('select').value, '2026-12-01')
    assert.equal(one('.activity input').value, 'Vatican')
    assert.equal(one('.activity .filters button:last-child').getAttribute('aria-pressed'), 'true')
    assert.equal(one('.activity').scrollTop, 120)
    assert.ok(one('.activity article .save-report[aria-pressed="true"]'))
    assert.match(doc.activeElement.getAttribute('aria-label'), /Vatican City/)
    one('.activity').dispatchEvent(new dom.window.Event('scroll'))
    await waitForElement('.top-link')
    await click('.top-link')
    assert.equal(one('.activity').scrollTop, 0)
    assert.equal(doc.activeElement, one('.activity input'))
    await click('.saved-filter')
    assert.equal(all('.activity article').length, 1)
    assert.equal(one('.saved-filter span').textContent, '1')
    await click('.activity article .save-report')
    assert.equal(all('.activity article').length, 0)
    await click('.undo-removal button')
    assert.equal(all('.activity article').length, 1)
    assert.ok(!one('.undo-removal'))
    assert.equal(doc.activeElement, one('.saved-filter'))
    assert.ok(!one('.activity-share .copy-link'))
    assert.ok(!dom.window.location.hash.includes('saved'))
    await click('.summary-toggle')
    assert.equal(one('.coverage dd').textContent, '1')
    await click('.summary-toggle')
    await click('.saved-filter')
    await click('.activity article .save-report[aria-pressed="true"]')
    assert.ok(!one('.activity article .save-report[aria-pressed="true"]'))
    if (width > 600) assert.equal(dom.window.localStorage.getItem('wml-saved-reports'), null)
    await click('.saved-filter')
    assert.match(one('.empty').textContent, /No saved reports yet/)
    await click('.empty button')
    assert.equal(one('.saved-filter').getAttribute('aria-pressed'), 'false')
    if (width > 600) {
      const storageArea = dom.window.localStorage
      const key = 'wml-saved-reports'
      storageArea.setItem(key, JSON.stringify(['#visit=de&date=2026-11-30&country=Italy']))
      dom.window.dispatchEvent(new dom.window.StorageEvent('storage', { key, storageArea }))
      await wait(30)
      assert.equal(one('.saved-filter span').textContent, '1')
      storageArea.removeItem(key)
      dom.window.dispatchEvent(new dom.window.StorageEvent('storage', { key: null, storageArea }))
      await wait(30)
      assert.equal(one('.saved-filter span').textContent, '0')
    }
    assert.equal(one('select').value, latest)
    assert.equal(one('.activity input').value, '')
    assert.equal(one('.activity .filters button:first-child').getAttribute('aria-pressed'), 'true')
    await click('[aria-label="Dark mode"]')
    assert.ok(one('.dark'))
    if (width > 600) assert.equal(dom.window.localStorage.getItem('wml-theme'), 'dark')
    await click('[aria-label="Light mode"]')
    assert.ok(!one('.dark'))
    if (width > 600) assert.equal(dom.window.localStorage.getItem('wml-theme'), 'light')
    await click('[aria-label="How it works"]')
    assert.ok(one('dialog').open)
    assert.match(one('dialog').textContent, /Where do saved reports go/)
    await click('[aria-label="Close"]')
    if (width > 600) assert.equal(dom.window.location.hash, '#activity=' + latest)
    else assert.equal(dom.window.location.hash, '')
    dom.window.location.hash =
      '#activity=2026-12-12&leaderId=in&destination=Canada&summary=true&group=publisher'
    await waitForElement('.coverage')
    assert.equal(one('[aria-label="Filter by leader"]').value, 'in')
    assert.equal(one('[aria-label="Filter by destination"]').value, 'Canada')
    assert.equal(one('.chart-heading select').value, 'publisher')
    assert.equal(one('select').value, '2026-12-12')
    dom.window.location.hash =
      '#activity=2026-12-13&days=7&leaderId=de&destination=Vatican+City&summary=true'
    await waitForElement('.empty-period')
    assert.equal(one('.period-row strong').textContent, '0')
    assert.ok(one('.period-row').disabled)
    assert.equal(one('.group-counts td').textContent, '0')
    assert.ok(one('.empty-period .csv'))
    const earlierCount = Number(one('.period-row:last-child strong').textContent)
    assert.ok(earlierCount > 0)
    const firstPrevious = one('.group-counts .previous-count')
    const previousMatches = Number(firstPrevious.textContent)
    const previousCountry = firstPrevious.closest('tr').querySelector('th').textContent
    await click('.group-counts .previous-count')
    assert.equal(one('[aria-label="Filter by destination"]').value, previousCountry)
    assert.equal(all('.activity article').length, previousMatches)
    assert.ok(all('.activity article').every((el) => el.textContent.includes('Friedrich Merz')))
    dom.window.location.hash = '#activity=2026-12-12&leaderId=invalid'
    await waitForElement('.missing-visit')
    assert.ok(!one('.activity'))
    await click('.missing-visit button')
    dom.window.location.hash = '#visit=missing'
    await waitForElement('.missing-visit')
    assert.ok(!one('.profile'))
    await click('.missing-visit button')
    assert.ok(!one('.missing-visit'))
    dom.window.location.hash = '#visit=de&date=2026-11-30&country=Vatican+City'
    await waitForElement('.recent h2')
    assert.match(one('.recent h2').textContent, /Vatican City/)
    assert.equal(one('select').value, '2026-11-30')
    await click('.recent .save-report')
    await click('.open-saved')
    assert.equal(one('.saved-filter').getAttribute('aria-pressed'), 'true')
    assert.equal(one('select').value, latest)
    assert.equal(all('.activity article').length, 1)
    assert.equal(doc.activeElement, one('.saved-filter'))
    await click('.activity article > button')
    await waitForElement('.profile-history')
    await click('.recent .save-report')
    await click('.profile-nav .back')
    await waitForElement('.undo-removal')
    assert.equal(doc.activeElement, one('.undo-removal button'))
    await click('.undo-removal button')
    await click('.activity article > button')
    await waitForElement('.profile-history')
    await click('.profile-history')
    await waitForElement('.coverage')
    assert.equal(one('[aria-label="Filter by leader"]').value, 'de')
    assert.equal(one('select').value, '2026-11-30')
    assert.equal(one('.coverage dd').textContent, '1')
    assert.ok(all('.activity article').every((el) => el.textContent.includes('Friedrich Merz')))
    dom.window.location.hash = '#visit=fr&date=2026-11-27&country=Belgium'
    await waitForElement('.correction')
    assert.match(one('.correction').textContent, /Nov 27, 2026/)
    assert.equal(one('.recent time').dateTime, '2026-11-26')
    assert.equal(one('.recent a').hostname, 'www.elysee.fr')
    if (width > 600) assert.equal(dom.window.location.hash, '#visit=fr&date=2026-11-26&country=Belgium')
    assert.deepEqual(errors, [])
  })
}
