export const periods = [7, 30, 90]
function shift(date, days) {
  const value = new Date(date)
  value.setUTCDate(value.getUTCDate() + days)
  return value.toISOString().slice(0, 10)
}
export function reportWindow(date, days) {
  if (!periods.includes(days)) throw RangeError('Unsupported report period')
  return { from: shift(date, 1 - days), date }
}

export function previousWindow(date, days, earliest) {
  const current = reportWindow(date, days)
  const previous = reportWindow(shift(current.from, -1), days)
  return previous.from >= earliest ? previous : undefined
}
