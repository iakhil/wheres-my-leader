function cell(value) {
  const text = String(value ?? '')
  // Quoting alone does not stop spreadsheet apps from evaluating formulas.
  const safe = /^\s*[=+\-@]/.test(text) ? "'" + text : text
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
  return '\uFEFF' + rows.map((row) => row.map(cell).join(',')).join('\r\n') + '\r\n'
}

export function downloadReports(entries, date) {
  const file = new Blob([reportCSV(entries)], { type: 'text/csv;charset=utf-8' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = 'leader-visits-through-' + date + '.csv'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
