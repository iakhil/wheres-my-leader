import { groupLabels } from './coverage.js'

function cell(value) {
  const text = String(value ?? '')
  // Quoting alone does not stop spreadsheet apps from evaluating formulas.
  const safe = typeof value !== 'number' && /^\s*[=+\-@]/.test(text) ? "'" + text : text
  return '"' + safe.replaceAll('"', '""') + '"'
}

export function reportCSV(entries) {
  const rows = [
    [
      'Date',
      'Leader',
      'Role',
      'Home country',
      'Destination country',
      'Region',
      'Visit type',
      'Purpose',
      'Source URL',
    ],
  ]
  for (const { leader, report } of entries)
    rows.push([
      report.date,
      leader.name,
      leader.role,
      leader.country,
      report.country,
      report.region,
      report.abroad ? 'Abroad' : 'At home',
      report.purpose,
      report.url,
    ])
  return encodeCSV(rows)
}
function encodeCSV(rows) {
  return '\uFEFF' + rows.map((row) => row.map(cell).join(',')).join('\r\n') + '\r\n'
}

export function comparisonCSV(groups, field, period, comparison) {
  const label = groupLabels[field]
  return encodeCSV([
    [
      label,
      'Selected from',
      'Selected through',
      'Selected reports',
      'Previous from',
      'Previous through',
      'Previous reports',
      'Change',
    ],
    ...groups.map((group) => [
      group.label,
      period.from,
      period.date,
      group.count,
      comparison.from,
      comparison.date,
      group.prior,
      group.change,
    ]),
  ])
}
export function reportFilename(date, { from, savedOnly } = {}) {
  return (
    (savedOnly ? 'saved-' : '') +
    'leader-visits-' +
    (from ? 'from-' + from + '-' : '') +
    'through-' +
    date +
    '.csv'
  )
}
export function downloadReports(entries, date, options) {
  downloadCSV(reportCSV(entries), reportFilename(date, options))
}
export function downloadCSV(csv, name) {
  const file = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
