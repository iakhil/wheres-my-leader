import leaders from './leaders.json' with { type: 'json' }
import reports from './reports.json' with { type: 'json' }

const formattedDate = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
})
export const dateLabel = (date) => formattedDate.format(new Date(date))
export function reportLag(date, cutoff) {
  const days = (Date.parse(cutoff) - Date.parse(date)) / 86400000
  return days > 0 ? days + (days === 1 ? ' day' : ' days') + ' before ' + dateLabel(cutoff) : ''
}
export const locationLabel = (report) => [report.region, report.country].filter(Boolean).join(', ')
export const sourceName = (report) => new URL(report.url).hostname.replace(/^www\./, '')
export const destinations = [...new Set(reports.map((r) => r.country))].sort()
export const publishers = [...new Set(reports.map(sourceName))].sort()
export const dates = [...new Set(reports.map((r) => r.date))].sort().reverse()
export const archive = leaders.map((leader) => ({
  ...leader,
  reports: reports
    .filter((report) => report.id === leader.id)
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((report) => ({ ...report, abroad: report.country !== leader.country })),
}))

const normalize = (str) => str.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()
export function asOf(date, query = '', filter = 'all', selectedReport) {
  return archive.flatMap((leader) => {
    const history = leader.reports.filter((report) => report.date <= date)
    // Reports have day precision. Keep the chosen visit first when that day has multiple stops.
    if (selectedReport?.id === leader.id && selectedReport.date === history[0]?.date) {
      const index = history.findIndex(
        (r) => r.date === selectedReport.date && r.country === selectedReport.country,
      )
      if (index > 0) history.unshift(...history.splice(index, 1))
    }
    const latest = history[0]
    if (!latest || (filter !== 'all' && latest.abroad !== (filter === 'abroad'))) return []
    if (!searchMatch(leader, latest, query)) return []
    return [{ ...leader, reports: history, latest, newest: leader.reports[0] }]
  })
}

const aliases = {
  'United States': 'US USA America',
  'United Kingdom': 'UK Britain GB',
  'United Arab Emirates': 'UAE',
  'South Korea': 'Republic of Korea',
  Czechia: 'Czech Republic',
  Turkey: 'Türkiye',
}
const countryCodes = new Map(leaders.map(({ country, id }) => [country, id]))
function searchFields(leader, report) {
  return [
    leader.country,
    leader.name,
    leader.id,
    locationLabel(report),
    countryCodes.get(report.country),
    aliases[leader.country],
    aliases[report.country],
  ].join('\n')
}

const codes = new Set([...leaders.map((l) => l.id), 'uk', 'usa', 'uae'])
function termsFor(query) {
  return Array.from(
    normalize(query)
      .replace(/[“”]/g, '"')
      .matchAll(/"([^"]+)"|([^\s"]+)/g),
    ([, phrase, word]) => (phrase || word).trim().replace(/\s+/g, ' '),
  ).filter(Boolean)
}
function matchesTerm(text, term) {
  if (!codes.has(term)) return text.includes(term)
  return text.split(/[^a-z0-9]+/).includes(term)
}

export function searchMatch(leader, report, query) {
  const text = normalize(searchFields(leader, report))
  return termsFor(query).every((term) => matchesTerm(text, term))
}

export function activityThrough(date, query = '', { publisher, from, leaderId, destination } = {}) {
  const terms = termsFor(query)
  return asOf(date)
    .filter((leader) => !leaderId || leader.id === leaderId)
    .flatMap((leader) =>
      leader.reports
        .filter((report) => {
          if (destination && report.country !== destination) return false
          if (from && report.date < from) return false
          if (publisher && sourceName(report) !== publisher) return false
          if (!terms.length) return true
          const fields = normalize(searchFields(leader, report))
          const details = normalize([report.purpose, sourceName(report)].join('\n'))
          return terms.every(
            (term) => matchesTerm(fields, term) || (!codes.has(term) && details.includes(term)),
          )
        })
        .map((report) => ({ leader, report })),
    )
    .sort((a, b) => b.report.date.localeCompare(a.report.date))
}

export function byVisitType(entries, filter) {
  return filter === 'all'
    ? entries
    : entries.filter(({ report }) => report.abroad === (filter === 'abroad'))
}
