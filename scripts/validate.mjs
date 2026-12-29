import { readdir } from 'node:fs/promises'
import { createArchive, validateCorrections } from './archive.mjs'
import reports from '../src/reports.json' with { type: 'json' }
import leaders from '../src/leaders.json' with { type: 'json' }
import credits from '../src/portraits/credits.json' with { type: 'json' }

createArchive(reports)
validateCorrections(reports)
const portraits = await readdir(new URL('../src/portraits/', import.meta.url))
const ids = new Set()
for (const leader of leaders) {
  if (!leader.id || ids.has(leader.id)) throw Error('Missing or duplicate leader ID: ' + leader.id)
  ids.add(leader.id)
  if (!reports.some((report) => report.id === leader.id)) throw Error('No report for ' + leader.name)
  if (!portraits.includes(leader.id + '.jpg')) continue
  const credit = credits[leader.id]
  if (
    !credit?.author ||
    !credit.license ||
    URL.parse(credit.url)?.protocol !== 'https:' ||
    (credit.href && URL.parse(credit.href)?.protocol !== 'https:')
  )
    throw Error('Check portrait credit for ' + leader.name)
}
console.log('Verified ' + reports.length + ' reports for ' + ids.size + ' leaders.')
