import { sourceName } from './model.js'
export const groupLabels = { destination: 'Destination', leaderId: 'Leader', publisher: 'Source' }
const monthFormatter = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' })

export function dailyCoverage(entries, period) {
  const result = []
  const cursor = new Date(period.from)
  while (cursor.toISOString().slice(0, 10) <= period.date) {
    const key = cursor.toISOString().slice(0, 10)
    const rows = entries.filter(({ report }) => report.date === key)
    const abroad = rows.filter(({ report }) => report.abroad).length
    result.push({
      key,
      label: monthFormatter.format(cursor) + ' ' + cursor.getUTCDate(),
      year: cursor.getUTCFullYear(),
      total: rows.length,
      abroad,
      home: rows.length - abroad,
    })
    cursor.setUTCDate(cursor.getUTCDate() + 1)
  }
  return result
}
export function monthlyCoverage(entries) {
  const months = new Map()
  for (const { report } of entries) {
    const key = report.date.slice(0, 7)
    if (!months.has(key)) months.set(key, { home: 0, abroad: 0 })
    months.get(key)[report.abroad ? 'abroad' : 'home']++
  }
  const keys = [...months.keys()].sort()
  if (!keys.length) return []
  const cursor = new Date(keys[0] + '-01T00:00:00Z')
  const result = []
  while (cursor.toISOString().slice(0, 7) <= keys.at(-1)) {
    const key = cursor.toISOString().slice(0, 7)
    const { home, abroad } = months.get(key) ?? { home: 0, abroad: 0 }
    result.push({
      key,
      label: monthFormatter.format(cursor),
      year: cursor.getUTCFullYear(),
      home,
      abroad,
      total: home + abroad,
    })
    cursor.setUTCMonth(cursor.getUTCMonth() + 1)
  }
  return result
}

export function groupReports(entries, field) {
  const groups = new Map()
  for (const { report, leader } of entries) {
    const key =
      field === 'leaderId' ? leader.id : field === 'publisher' ? sourceName(report) : report.country
    const label = field === 'leaderId' ? leader.name : key
    if (!groups.has(key)) groups.set(key, { key, label, count: 0 })
    groups.get(key).count++
  }
  return [...groups.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'en'))
}

export function compareGroups(entries, previous, field) {
  const current = groupReports(entries, field)
  const earlier = new Map(groupReports(previous, field).map((group) => [group.key, group]))
  const rows = current.map((group) => {
    const prior = earlier.get(group.key)?.count ?? 0
    earlier.delete(group.key)
    return { ...group, prior, change: group.count - prior }
  })
  for (const { key, label, count } of earlier.values())
    rows.push({ key, label, count: 0, prior: count, change: -count })
  return rows
}
