import { load } from 'cheerio'
import { anchors } from '../src/geography.js'

const months =
  'January February March April May June July August September October November December'.split(' ')
const abbreviations = new Map(months.map((name) => [name.slice(0, 3).toLowerCase(), name]))
abbreviations.set('sept', 'September')
const shortMonth = new RegExp('\\b(' + [...abbreviations.keys()].join('|') + ')\\b\\.?', 'gi')
const monthPattern = months.join('|')
const month = '(?:' + monthPattern + ')'
const datePattern = new RegExp(
  '^(?:' +
    month +
    ' [0-9]{1,2}(?: *[-–—] *(?:' +
    month +
    ' )?[0-9]{1,2})?|' +
    '[0-9]{1,2}(?: ' +
    month +
    ')?(?: *[-–—] *[0-9]{1,2})? ' +
    month +
    ')$',
  'i',
)
const clean = (text) => text.replace(/\s+/g, ' ').trim()
const aliases = {
  'Republic of India': 'India',
  'Republic of South Africa': 'South Africa',
  'Federal Republic of Germany': 'Germany',
  'French Republic': 'France',
  'People’s Republic of China': 'China',
  'Republic of Türkiye': 'Turkey',
  'Commonwealth of Australia': 'Australia',
  USA: 'United States',
  US: 'United States',
  UK: 'United Kingdom',
  'United States of America': 'United States',
  UAE: 'United Arab Emirates',
  Türkiye: 'Turkey',
  'Czech Republic': 'Czechia',
  'East Timor': 'Timor-Leste',
  'Holy See': 'Vatican City',
  'Viet Nam': 'Vietnam',
  'Republic of Korea': 'South Korea',
  'The Netherlands': 'Netherlands',
}
const destinations = new Map(
  [...anchors.keys(), ...Object.keys(aliases)].map((country) => [
    country.toLowerCase(),
    aliases[country] || country,
  ]),
)
export function destination(name) {
  if (!name) return
  const normalized = clean(name)
    .replaceAll("'", '’')
    .replace(/^(?:the )(?=United |Republic |People)/i, '')
  const key = /^(?:[a-z]\.){1,2}[a-z]\.?$/i.test(normalized) ? normalized.replaceAll('.', '') : normalized
  return destinations.get(key.toLowerCase())
}
const indiaStates =
  'Andhra Pradesh|Arunachal Pradesh|Assam|Bihar|Chhattisgarh|Delhi|Goa|Gujarat|Haryana|Himachal Pradesh|Jharkhand|Karnataka|Kerala|Madhya Pradesh|Maharashtra|Manipur|Meghalaya|Mizoram|Nagaland|Odisha|Punjab|Rajasthan|Sikkim|Tamil Nadu|Telangana|Tripura|Uttar Pradesh|Uttarakhand|West Bengal|Jammu and Kashmir|Ladakh|Chandigarh|Puducherry'.split(
    '|',
  )
export const indiaURL = 'https://www.pmindia.gov.in/en/pm-visits/?visittype=domestic_visit'
export const usURL = 'https://www.whitehouse.gov/gallery/'

export function wikiURL(leader) {
  const title = ['de', 'cn'].includes(leader.id)
    ? ''
    : leader.role === 'President'
      ? 'presidential_'
      : 'prime_ministerial_'
  return (
    'https://en.wikipedia.org/wiki/List_of_international_' +
    title +
    'trips_made_by_' +
    encodeURIComponent(leader.name.replaceAll(' ', '_'))
  )
}

function iso(year, month, day) {
  const index = months.findIndex((name) => name.toLowerCase() === month.toLowerCase())
  if (!year || index < 0 || !day) return null
  const parsed = new Date(Date.UTC(+year, index, +day))
  return parsed.getUTCMonth() === index ? parsed.toISOString().slice(0, 10) : null
}

// Use the last calendar day of a visit. Reject ambiguous and incomplete dates.
export function endDate(value, year) {
  const text = clean(
    value
      .replace(/(\d)(?:st|nd|rd|th)\b/gi, '$1')
      .replaceAll(',', ' ')
      .replace(shortMonth, (_, name) => abbreviations.get(name.toLowerCase()))
      .replace(/\s+to\s+/gi, '–'),
  )
  const range = text.match(
    /^([a-z]+ \d{1,2}|\d{1,2} [a-z]+) (20\d\d) *[-–—] *([a-z]+ \d{1,2}|\d{1,2} [a-z]+) (20\d\d)$/i,
  )
  if (range) {
    const [, first, startYear, last, endYear] = range
    if (year && +year !== +startYear) return null
    const start = endDate(first, startYear)
    const end = endDate(last, endYear)
    return start && end && start <= end && +endYear <= +startYear + 1 ? end : null
  }
  const explicit = text.match(/\b(20\d\d)$/)?.[1]
  if (explicit && year && +year !== +explicit) return null
  const rest = explicit ? text.slice(0, -4).trim() : text
  if (!datePattern.test(rest)) return null
  const names = rest.match(/[a-z]+/gi)
  const days = rest.match(/\d+/g)
  if (names.length > days.length) return null
  const start = iso(explicit || year, names[0], days[0])
  const end = iso(explicit || year, names.at(-1), days.at(-1))
  return start && end && start <= end ? end : null
}

export function eligible(date, now = Date.now()) {
  // Wait 48 hours after the end of the reported day, allowing for UTC−12.
  if (typeof date !== 'string' || !/^20\d{2}-\d{2}-\d{2}$/.test(date) || date < '2026-01-01') return false
  const start = Date.parse(date)
  return (
    Number.isFinite(start) &&
    new Date(start).toISOString().slice(0, 10) === date &&
    start + 84 * 3600_000 <= now
  )
}

function excludedEvent(text) {
  return /\b(?:will|plans?|planned|future|tentative|expected|scheduled|upcoming|cancelled|canceled|postponed|invited|proposed|tba|tbd|virtual(?:ly)?|online|remotely|video[- ]?(?:conference|conferencing|link)|(?:did not|didn['’]t|could not|unable to|declined to) (?:attend|travel|participate)|represented by|in absentia|pre[- ]?recorded|video (?:message|address)|called off)\b/i.test(
    text,
  )
}

export function purpose(text) {
  if (excludedEvent(text)) return
  const topics = [
    [/\bG7\b/i, 'G7 summit'],
    [/\bG20\b/i, 'G20 summit'],
    [/\bAPEC\b/i, 'APEC meeting'],
    [/\bASEAN\b/i, 'ASEAN meeting'],
    [/climate (summit|conference)|\bCOP\d{2}\b/i, 'Climate conference'],
    [/world economic forum/i, 'World Economic Forum'],
    [/united nations general assembly/i, 'UN General Assembly'],
    [/\bsummit\b/i, 'International summit'],
    [/state visit/i, 'State visit'],
    [/trade (talks|agreement)|business forum/i, 'Trade and economic discussions'],
    [
      /\b(met with|met the|met president|met prime minister|held talks|bilateral meeting)\b/i,
      'Bilateral talks',
    ],
    [/inauguration/i, 'Inauguration ceremony'],
    [/commemoration|memorial/i, 'Commemorative ceremony'],
    [/official visit/i, 'Official visit'],
    [/working visit/i, 'Working visit'],
  ]
  return topics.find(([pattern]) => pattern.test(text))?.[1]
}

export function parseTrips(html, leader, now) {
  const $ = load(html),
    out = []
  $(
    'sup, style, script, .sortkey, .mw-editsection, [style*="display:none"], [style*="display: none"]',
  ).remove()
  let year
  let excludedLevel
  $('h2,h3,h4,h5,h6,table.wikitable').each((_, node) => {
    const el = $(node)
    if (!el.is('table')) {
      const heading = clean(el.text())
      if (el.parents('table').length) return
      const level = Number(node.tagName[1])
      if (excludedLevel && level > excludedLevel) return
      excludedLevel = excludedEvent(heading) ? level : undefined
      year = excludedLevel ? undefined : heading.match(/^(20\d\d)\b/)?.[1]
      return
    }
    if (!year || +year < 2026) return
    if (el.parents('table').length) return
    el.find('table').remove()
    const rows = el.find('tr')
    let countryIndex, dateIndex, detailsIndex
    const header = rows.toArray().findIndex((row) => {
      const headings = $(row)
        .children('th,td')
        .toArray()
        .map((h) => clean($(h).text()).toLowerCase())
      countryIndex = headings.findIndex((h) => /^(country|destination|countries)\b/.test(h))
      dateIndex = headings.findIndex((h) => /^(dates?|duration)\b/.test(h))
      detailsIndex = headings.findIndex((h) => /^(purpose|details|notes|description|remarks)/.test(h))
      return Math.min(countryIndex, dateIndex, detailsIndex) >= 0
    })
    if (header < 0) return
    const title = el.children('caption').text() + ' ' + rows.slice(0, header).text()
    if (excludedEvent(clean(title))) return
    const spans = new Map()
    rows.slice(header + 1).each((_, tr) => {
      const cells = []
      for (const [index, item] of spans) {
        cells[index] = item.value
        if (--item.left === 0) spans.delete(index)
      }
      let i = 0
      $(tr)
        .children('td,th')
        .each((_, td) => {
          while (i in cells) i++
          const cell = $(td)
          const value = clean(cell.text())
          const count = Number(cell.attr('rowspan') || 1)
          if (count > 1) spans.set(i, { value, left: count - 1 })
          cells[i] = value
          i += Number(cell.attr('colspan') || 1)
        })
      const country = destination(cells[countryIndex])
      const date = endDate(cells[dateIndex] || '', year)
      const description = purpose(cells[detailsIndex] || '')
      if (!country || country === leader.country || !eligible(date, now) || !description) return
      out.push({
        id: leader.id,
        date,
        country,
        region: '',
        purpose: description + '.',
        url: wikiURL(leader) + '#' + year,
      })
    })
  })
  return out
}

// Domestic tables can list multiple states in one cell. Only emit recognized
// state names and discard all parenthesized details, even when nested.
function indiaRegion(place) {
  let depth = 0
  let names = ''
  for (const ch of place) {
    if (ch === '(') depth++
    else if (ch === ')') {
      if (!depth) return
      depth--
    } else if (!depth) names += ch
  }
  if (depth) return
  const states = []
  let rest = clean(names)
  while (rest) {
    const state = indiaStates.find((name) => rest.toLowerCase().startsWith(name.toLowerCase()))
    if (!state) return
    if (!states.includes(state)) states.push(state)
    rest = rest.slice(state.length).trim()
    if (!rest) break
    const separator = rest.match(/^(?:,\s*(?:and\s+)?|&\s*|and\s+)/i)
    if (!separator || rest.length === separator[0].length) return
    rest = rest.slice(separator[0].length)
  }
  return new Intl.ListFormat('en').format(states)
}

export function parseIndia(html, now) {
  const $ = load(html),
    out = []
  $('tr').each((_, tr) => {
    const [day, place, events] = $(tr)
      .children('td')
      .toArray()
      .map((td) => clean($(td).text()))
    if (!events || /non-official|private/i.test(events) || excludedEvent(events)) return
    const date = endDate(day)
    const region = indiaRegion(place)
    if (!eligible(date, now) || !region) return
    const description = /foundation stone|dedication.*project/i.test(events)
      ? 'Development project launch'
      : purpose(events)
    if (description)
      out.push({ id: 'in', date, country: 'India', region, purpose: description + '.', url: indiaURL })
  })
  return out
}

export function parseGallery(html, now) {
  const $ = load(html),
    out = []
  const photoDate = new RegExp('(' + monthPattern + ') (\\d{1,2}), (20\\d{2})')
  const states =
    'Alabama|Alaska|Arizona|Arkansas|California|Colorado|Connecticut|Delaware|Florida|Georgia|Hawaii|Idaho|Illinois|Indiana|Iowa|Kansas|Kentucky|Louisiana|Maine|Maryland|Massachusetts|Michigan|Minnesota|Mississippi|Missouri|Montana|Nebraska|Nevada|New Hampshire|New Jersey|New Mexico|New York|North Carolina|North Dakota|Ohio|Oklahoma|Oregon|Pennsylvania|Rhode Island|South Carolina|South Dakota|Tennessee|Texas|Utah|Vermont|Virginia|Washington|West Virginia|Wisconsin|Wyoming'.split(
      '|',
    )
  $('img').each((_, img) => {
    const text =
      clean($(img).attr('alt') || '') || clean($(img).closest('figure').children('figcaption').text())
    if (!/^President Donald (J\. )?Trump /i.test(text)) return
    if (excludedEvent(text)) return
    const matches = [...text.matchAll(new RegExp(photoDate, 'g'))]
    if (matches.length !== 1) return
    const [match] = matches
    const date = iso(match[3], match[1], match[2])
    if (!eligible(date, now)) return
    const regions = states.filter(
      (state) => text.includes(', ' + state + '.') || text.includes(', ' + state + ','),
    )
    if (/in Washington, D\.C\.|in the Oval Office|at the White House/i.test(text))
      regions.push('Washington, D.C.')
    if (regions.length !== 1) return
    const [region] = regions
    const type = [
      [/signs (an? |the )?(bill|executive order|legislation|proclamation)/i, 'Signing ceremony'],
      [/\bmeets with|bilateral meeting/i, 'Official meeting'],
      [/press conference/i, 'Press conference'],
      [/delivers remarks/i, 'Public address'],
      [/hosts .*ceremony/i, 'Official ceremony'],
    ].find(([p]) => p.test(text))
    if (!type) return
    const href = $(img).closest('a').attr('href')
    const url = URL.parse(href || '', usURL)
    out.push({
      id: 'us',
      date,
      country: 'United States',
      region,
      purpose: type[1] + '.',
      url: url?.href.startsWith(usURL) ? url.href : usURL,
    })
  })
  return out
}
