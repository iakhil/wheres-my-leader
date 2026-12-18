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
