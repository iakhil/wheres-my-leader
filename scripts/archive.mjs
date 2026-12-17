import leaders from '../src/leaders.json' with { type: 'json' }
import { anchors } from '../src/geography.js'

const ids = new Set(leaders.map((l) => l.id))
const key = (r) => JSON.stringify([r.id, r.date, r.country])
export function validateReport(r) {
  if (!ids.has(r.id)) throw Error('Unknown leader')
  if (!anchors.has(r.country)) throw Error('Unknown destination')
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(r.date) ||
    r.date < '2026-01-01' ||
    !Number.isFinite(Date.parse(r.date)) ||
    new Date(r.date).toISOString().slice(0, 10) !== r.date
  )
    throw Error('Invalid report date')
  if (typeof r.region !== 'string' || typeof r.purpose !== 'string' || !r.purpose.trim())
    throw Error('Invalid report details')
  const url = URL.parse(r.url)
  if (url?.protocol !== 'https:' || url.username || url.password) throw Error('Invalid source URL')
}

export function createArchive(records) {
  const seen = new Set()
  for (const report of records) {
    validateReport(report)
    if (seen.has(key(report))) throw Error('Duplicate report: ' + key(report))
    seen.add(key(report))
  }
  const additions = []
  function addBatch(entries) {
    // Reject malformed batches before accepting any of their records.
    entries.forEach(validateReport)
    for (const report of entries) {
      const id = key(report)
      if (seen.has(id)) continue
      seen.add(id)
      additions.push(report)
    }
  }
  const merged = () => [...records, ...additions].sort((a, b) => b.date.localeCompare(a.date))
  return { additions, addBatch, merged }
}
