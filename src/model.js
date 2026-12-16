import leaders from './leaders.json' with { type: 'json' }
import reports from './reports.json' with { type: 'json' }

const formattedDate = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
})
export const dateLabel = (date) => formattedDate.format(new Date(date))
export const locationLabel = (report) => [report.region, report.country].filter(Boolean).join(', ')
export const sourceName = (report) => new URL(report.url).hostname.replace(/^www\./, '')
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

function searchFields(leader, report) {
  return [
    leader.country,
    leader.name,
    leader.id,
    locationLabel(report),
    leader.id === 'gb' ? 'UK Britain' : leader.id === 'us' ? 'USA America' : '',
  ].join(' ')
}

export function searchMatch(leader, report, query) {
  return normalize(searchFields(leader, report)).includes(normalize(query))
}

export function activityThrough(date, query = '') {
  const terms = normalize(query).split(/\s+/).filter(Boolean)
  return asOf(date)
    .flatMap((leader) =>
      leader.reports
        .filter((report) => {
          if (!terms.length) return true
          const text = normalize(
            [searchFields(leader, report), report.purpose, sourceName(report)].join(' '),
          )
          return terms.every((term) => text.includes(term))
        })
        .map((report) => ({ leader, report })),
    )
    .sort((a, b) => b.report.date.localeCompare(a.report.date))
}
