import { readFile, open, rename, rm } from 'node:fs/promises'
import leaders from '../src/leaders.json' with { type: 'json' }
import { dateCorrections } from '../src/corrections.js'
import { anchors } from '../src/geography.js'

const ids = new Set(leaders.map((l) => l.id))
const key = (r) => JSON.stringify([r.id, r.date, r.country])
export function validateReport(r) {
  const fields = ['id', 'date', 'country', 'region', 'purpose', 'url']
  if (
    !r ||
    fields.some((field) => typeof r[field] !== 'string') ||
    Object.keys(r).some((field) => !fields.includes(field))
  )
    throw Error('Unexpected report fields')
  if (!ids.has(r.id)) throw Error('Unknown leader')
  if (!anchors.has(r.country)) throw Error('Unknown destination')
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(r.date) ||
    r.date < '2026-01-01' ||
    !Number.isFinite(Date.parse(r.date)) ||
    new Date(r.date).toISOString().slice(0, 10) !== r.date
  )
    throw Error('Invalid report date')
  if (r.region !== r.region.trim() || !r.purpose.trim() || /[\r\n\0]/.test(r.region + r.purpose))
    throw Error('Invalid report details')
  const url = URL.parse(r.url)
  if (url?.protocol !== 'https:' || url.username || url.password) throw Error('Invalid source URL')
}

export function validateCorrections(records, changes = dateCorrections) {
  const current = new Set(records.map(key))
  const retired = new Set()
  for (const change of changes) {
    const old = key({ ...change, date: change.oldDate })
    if (!current.has(key(change))) throw Error('Missing corrected report: ' + key(change))
    if (current.has(old) || retired.has(old)) throw Error('Ambiguous date correction: ' + old)
    if (
      !/^20\d\d-\d\d-\d\d$/.test(change.oldDate) ||
      !Number.isFinite(Date.parse(change.oldDate)) ||
      new Date(change.oldDate).toISOString().slice(0, 10) !== change.oldDate
    )
      throw Error('Invalid previous date')
    retired.add(old)
  }
}

export function createArchive(records) {
  if (!Array.isArray(records)) throw Error('Expected an array of reports')
  const seen = new Map()
  for (const report of records) {
    validateReport(report)
    if (seen.has(key(report))) throw Error('Duplicate report: ' + key(report))
    seen.set(key(report), report)
  }
  const additions = []
  const review = []
  const conflicts = []
  // A revised end date in the same travel table can otherwise create a second visit.
  const previous = new Map(records.map((report) => [key(report), report]))
  const corrected = new Map(
    dateCorrections.map((change) => [key({ ...change, date: change.oldDate }), previous.get(key(change))]),
  )
  function possibleCorrection(report) {
    const revised = corrected.get(key(report))
    if (revised) return revised
    if (new URL(report.url).hostname !== 'en.wikipedia.org') return
    for (const offset of [-1, 1]) {
      const date = new Date(Date.parse(report.date) + offset * 86400000).toISOString().slice(0, 10)
      const other = previous.get(key({ ...report, date }))
      if (other?.url === report.url && other.purpose === report.purpose && other.region === report.region)
        return other
    }
  }
  function addBatch(entries) {
    // Reject malformed batches before accepting any of their records.
    entries.forEach(validateReport)
    for (const report of entries) {
      const id = key(report)
      const known = seen.get(id)
      if (known) {
        if (known.region && report.region && known.region !== report.region)
          conflicts.push({ existing: known, report })
        continue
      }
      seen.set(id, report)
      const existing = possibleCorrection(report)
      if (existing) review.push({ existing, report })
      else additions.push(report)
    }
  }
  const merged = () => [...records, ...additions].sort((a, b) => b.date.localeCompare(a.date))
  return { additions, review, conflicts, addBatch, merged }
}

export async function saveArchive(path, snapshot, records) {
  const temp = new URL('./reports.json.tmp', path)
  const file = await open(temp, 'wx')
  try {
    try {
      await file.writeFile(JSON.stringify(records, null, 2) + '\n')
    } finally {
      await file.close()
    }
    if ((await readFile(path, 'utf8')) !== snapshot)
      throw Error('Archive changed during refresh. Run the refresh again.')
    await rename(temp, path)
  } catch (error) {
    await rm(temp, { force: true })
    throw error
  }
}
