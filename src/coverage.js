import { sourceName } from './model.js'
const monthFormatter = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' })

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
