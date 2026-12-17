import { archive } from './model.js'

// The archive keys visits by leader, day and country. A date alone can be ambiguous.
export function visitHash({ id, date, country }) {
  return '#' + new URLSearchParams({ visit: id, date, country })
}

export function readVisit(hash) {
  const params = new URLSearchParams(hash.slice(1))
  if (['visit', 'date', 'country'].some((key) => params.getAll(key).length !== 1)) return
  const leader = archive.find(({ id }) => id === params.get('visit'))
  return leader?.reports.find(
    ({ date, country }) => date === params.get('date') && country === params.get('country'),
  )
}
