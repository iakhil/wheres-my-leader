import { load } from 'cheerio'
import leaders from '../src/leaders.json' with { type: 'json' }
import { endDate, destination, purpose } from './sources.mjs'

export const indiaNews = 'https://www.pmindia.gov.in/en/news-updates/'
export const press = 'https://www.tribuneindia.com/news/india/'
const clean = (text) => text.replace(/\s+/g, ' ').trim()
const day = (time) => new Date(time).toISOString().slice(0, 10)
const eastern = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/New_York',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

export function officialReleaseUrl(href) {
  const url = URL.parse(href)
  if (!url || url.protocol !== 'https:' || url.username || url.password || url.port) return
  if (
    ['www.pmindia.gov.in', 'pmindia.gov.in'].includes(url.hostname) &&
    /^\/en\/news_updates\/[a-z0-9-]+\/?$/.test(url.pathname)
  ) {
    return 'https://www.pmindia.gov.in' + url.pathname
  }
  if (
    url.hostname === 'www.pm.gc.ca' &&
    /^\/en\/news\/(?:statements|news-releases)\/20\d\d\/\d\d\/\d\d\/[a-z0-9-]+\/?$/.test(url.pathname)
  ) {
    return url.origin + url.pathname
  }
}

// Accept completed visits with an explicit date in the PMO's summary. A headline
// alone may describe a planned trip, or a visitor coming to India.
function speculative(text) {
  return /\b(?:if|denie[ds]|denying|whether|rumou?rs?|expected|will|would|may have|could|false|incorrect|untrue|disputed|unconfirmed|hoax|no evidence|not true|refuted|unverified|might)\b/i.test(
    text,
  )
}

function officialVisit(summary, url, now) {
  if (!url) return []
  const text = clean(summary)
  const match = text.match(
    /\bNarendra Modi(?:, Prime Minister of (?:the Republic of )?India,)? paid (?:an? )?(official|state|working) visit to (?:the )?(.+?) (?:on|from) ([\d,a-z. –—-]+?20\d\d)\b/i,
  )
  if (!match || speculative(text.slice(0, match.index).split(/[.!?]/).at(-1))) return []
  const country = destination(match[2])
  const date = endDate(match[3])
  if (!country || country === 'India' || !date || date < '2026-01-01' || date > day(now)) return []
  return [{ id: 'in', date, country, region: '', purpose: purpose(match[1] + ' visit') + '.', url }]
}

export function parseStatements(html, now = Date.now()) {
  const $ = load(html)
  const reports = []
  $('.news-description').each((_, el) => {
    const href = $(el).find('h3 a').attr('href')
    if (!href) return
    const url = officialReleaseUrl(URL.parse(href, indiaNews)?.href)
    reports.push(...officialVisit($(el).find('p').first().text(), url, now))
  })
  return reports
}

export function parseOfficialPage(html, href, now = Date.now()) {
  const $ = load(html)
  const url = officialReleaseUrl(href)
  const body = $('#printable p')
    .map((_, p) => clean($(p).text()))
    .get()
    .join(' ')
    .trim()
  const summary = body || $('meta[name="description"]').attr('content') || ''
  return officialVisit(summary.slice(0, 600), url, now)
}

// Only follow article URLs on the publisher's own site. Search results and
// headlines can nominate a story but cannot create a report.
function pressArticle(href, base) {
  const url = URL.parse(href, base)
  if (
    url?.origin !== new URL(press).origin ||
    url.username ||
    url.password ||
    !/^\/news\/[a-z-]+\/[a-z0-9-]+\/?$/.test(url.pathname)
  )
    return
  return url.origin + url.pathname
}

export function articleLinks(html, roster = leaders) {
  const $ = load(html)
  const urls = new Set()
  $('a[href]').each((_, el) => {
    const href = pressArticle($(el).attr('href'), press)
    if (!href) return
    const url = new URL(href)
    if (!/-(?:lands|arrives|reaches|landed|arrived|reached)-/.test(url.pathname)) return
    const words = url.pathname.split('/')[3].split('-')
    if (roster.some((l) => words.includes(l.label.toLowerCase()))) urls.add(href)
  })
  return [...urls].slice(0, 5)
}

function newsArticle($) {
  for (const el of $('script[type="application/ld+json"]')) {
    try {
      const data = JSON.parse($(el).text())
      const blocks = Array.isArray(data) ? data : [data]
      const items = blocks.flatMap((block) =>
        Array.isArray(block?.['@graph']) ? block['@graph'] : [block],
      )
      const article = items.find(
        (item) =>
          typeof item?.articleBody === 'string' &&
          item.articleBody.trim() &&
          typeof item.datePublished === 'string',
      )
      if (article) return article
    } catch {
      /* Ignore unrelated or malformed structured data blocks. */
    }
  }
}

// Require the named leader as the subject, a past-tense arrival, an explicit
// country and purpose, and a publication timestamp. Retain no article text.
export function parseDispatch(html, href, now = Date.now()) {
  const url = pressArticle(href)
  if (!url) return []
  const article = newsArticle(load(html))
  if (!article || typeof article.articleBody !== 'string') return []
  // Local timestamp interpretation differs between the scheduled runner and a reader's computer.
  const published = article.datePublished
  if (
    !/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})$/i.test(
      published,
    )
  )
    return []
  const calendarDay = published.slice(0, 10)
  if (!Number.isFinite(Date.parse(calendarDay)) || day(calendarDay) !== calendarDay) return []
  const time = Date.parse(published)
  if (!Number.isFinite(time) || time > now || time < Date.UTC(2026, 0, 1)) return []
  const lead = clean(article.articleBody)
    .replace(
      /\b(?:U\.S\.A|U\.S|U\.K|U\.A\.E)\.(?=,|\s+(?:for|on|to|President|Prime Minister)\b)/gi,
      (abbr) => abbr.replaceAll('.', ''),
    )
    .replace(/\b(Mr|Mrs|Ms|Dr)\.\s+/g, '$1 ')
    .split(/(?<=[.!?])(?:\s+|(?=[A-Z]))/)[0]
  const arrival = lead.match(
    /\b(?:has )?(?:landed in|arrived in|reached) (.+?) (?:for|to attend|to participate in|on) (.+)/i,
  )
  if (!arrival) return []
  const subject = lead.slice(0, arrival.index).trim()
  const leader = leaders.find((l) => subject === l.name || subject.endsWith(' ' + l.name))
  if (!leader || speculative(subject) || speculative(arrival[2])) return []
  if (/\b(?:not|never|falsely|allegedly|reportedly|claimed that|claim that)\b/i.test(subject)) return []
  const parts = arrival[1].replace(/,$/, '').split(', ')
  const country = destination(parts.at(-1).replace(/^the /i, ''))
  const description = purpose(arrival[2])
  if (!country || !description) return []
  // A publication day is evidence of a report, never a prediction of how long a visit lasts.
  const date = country === 'United States' ? eastern.format(time) : day(time)
  if (date < '2026-01-01') return []
  return [{ id: leader.id, date, country, region: '', purpose: description + '.', url }]
}
