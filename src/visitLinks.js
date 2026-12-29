import { archive, dates, destinations, publishers } from './model.js'

import { dateCorrections } from './corrections.js'
import { periods } from './periods.js'

// The archive keys visits by leader, day and country. A date alone can be ambiguous.
export function visitHash({ id, date, country }) {
  return '#' + new URLSearchParams({ visit: id, date, country })
}

const redirects = new Map(
  dateCorrections.map((change) => [visitHash({ ...change, date: change.oldDate }), visitHash(change)]),
)
export function correctedHash(hash) {
  return redirects.get(hash) ?? hash
}

export function readVisit(hash) {
  hash = correctedHash(hash)
  const params = new URLSearchParams(hash.slice(1))
  if (['visit', 'date', 'country'].some((key) => params.getAll(key).length !== 1)) return
  if (params.has('activity')) return
  const leader = archive.find(({ id }) => id === params.get('visit'))
  return leader?.reports.find(
    ({ date, country }) => date === params.get('date') && country === params.get('country'),
  )
}

export function activityHash({
  date,
  from,
  days,
  leaderId,
  destination,
  publisher,
  filter,
  oldest,
  summary,
  group,
}) {
  const params = new URLSearchParams({ activity: date })
  for (const [name, value] of Object.entries({
    from: days ? undefined : from,
    days,
    leaderId,
    destination,
    publisher,
    filter: filter === 'all' ? '' : filter,
    oldest,
    summary,
    group: summary && group !== 'destination' ? group : undefined,
  })) {
    if (value) params.set(name, String(value))
  }
  return '#' + params
}

export function readActivity(hash) {
  if (!hash.startsWith('#activity=')) return
  const params = new URLSearchParams(hash.slice(1))
  const date = params.get('activity')
  if (!dates.includes(date)) return
  if (params.has('days') && params.has('from')) return
  const result = { date }
  const choices = {
    days: periods.map(String),
    from: dates.filter((d) => d <= date),
    leaderId: archive.map((l) => l.id),
    destination: destinations,
    publisher: publishers,
    filter: ['abroad', 'home'],
    summary: ['true'],
    group: ['leaderId', 'publisher', 'destination'],
    oldest: ['true'],
  }
  for (const [key, value] of params) {
    if (params.getAll(key).length > 1) return
    if (key === 'activity') continue
    if (!Object.hasOwn(choices, key) || !choices[key].includes(value)) return
    result[key] = key === 'days' ? Number(value) : key === 'summary' || key === 'oldest' ? true : value
  }
  return result
}

export function replaceFragment(hash) {
  if (location.protocol === 'file:' || location.hash === hash) return
  const url = new URL(location.href)
  url.hash = hash
  try {
    history.replaceState(history.state, '', url)
  } catch {
    // Embedded previews can disallow history changes.
  }
}
