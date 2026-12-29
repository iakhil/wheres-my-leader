import { archive } from './model.js'
import { visitHash, correctedHash } from './visitLinks.js'

export const storageKey = 'wml-saved-reports'
const known = new Set(archive.flatMap((leader) => leader.reports.map(visitHash)))
export function readSaved(value) {
  try {
    const keys = JSON.parse(value)
    if (Array.isArray(keys)) return new Set(keys.map(correctedHash).filter((key) => known.has(key)))
  } catch {
    // A damaged preference should not prevent the archive from opening.
  }
  return new Set()
}
export function toggleSaved(saved, report) {
  const key = visitHash(report)
  const next = new Set(saved)
  if (next.has(key)) next.delete(key)
  else if (known.has(key)) next.add(key)
  return next
}
