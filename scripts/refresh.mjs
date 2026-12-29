import { fetchPage, readPage } from './publisher.mjs'
import { createArchive, saveArchive } from './archive.mjs'
import { parseArgs } from 'node:util'
import { appendFile, readFile } from 'node:fs/promises'
import { setTimeout as sleep } from 'node:timers/promises'
import leaders from '../src/leaders.json' with { type: 'json' }
import { indiaURL, usURL, wikiURL, parseTrips, parseGallery, parseIndia } from './sources.mjs'

import { discoverReleases } from './x.mjs'
import {
  articleLinks,
  indiaNews,
  parseDispatch,
  parseStatements,
  parseOfficialPage,
  press,
} from './dispatches.mjs'

const { values } = parseArgs({
  options: {
    'no-x': { type: 'boolean', default: false },
    json: { type: 'boolean', default: false },
    'dry-run': { type: 'boolean', default: false },
    leader: { type: 'string', multiple: true },
  },
})
const requested = new Set(values.leader)
const selected = leaders.filter((l) => !requested.size || requested.has(l.id))
if (requested.size && selected.length !== requested.size)
  throw Error('Choose a leader ID from: ' + leaders.map((l) => l.id).join(', '))
const include = (id) => selected.some((l) => l.id === id)
const preview = values.json || values['dry-run']
const log = values.json ? console.error : console.log
const pages = []
const path = new URL('../src/reports.json', import.meta.url)
const snapshot = await readFile(path, 'utf8')
const archive = createArchive(JSON.parse(snapshot))
const stories = new Set()
function discover(html) {
  for (const url of articleLinks(html, selected)) {
    if (stories.has(url)) continue
    stories.add(url)
    sources.push([url, (html) => parseDispatch(html, url)])
  }
  return []
}
const sources = [
  ...(include('in')
    ? [
        [indiaNews, parseStatements],
        [indiaNews + 'page/2/', parseStatements],
      ]
    : []),
  [press, discover],
  [new URL('../world/', press).href, discover],
  ...(include('in') ? [[indiaURL, parseIndia]] : []),
  ...(include('us') ? [[usURL, parseGallery]] : []),
  ...selected.map((leader) => [wikiURL(leader), (html) => parseTrips(html, leader)]),
]
if (!values['no-x'] && include('in') && process.env.X_BEARER_TOKEN) {
  try {
    const links = await discoverReleases(process.env.X_BEARER_TOKEN)
    log('X discovered', links.length, 'official release links')
    for (const url of links) sources.unshift([url, (html) => parseOfficialPage(html, url), true])
  } catch (err) {
    console.warn('Skipping X discovery:', err.message)
  }
}
for (const [url, parse, officialLink] of sources) {
  try {
    const response = await fetchPage(url, {
      redirect: officialLink ? 'error' : 'follow',
      headers: {
        'User-Agent':
          new URL(url).hostname === 'www.pmindia.gov.in'
            ? 'WheresMyLeader/0.1 (public travel archive)'
            : 'WheresMyLeader/0.1 (https://github.com/iakhil/wheres-my-leader; historical travel archive)',
      },
    })
    const previousStories = stories.size
    const entries = parse(await readPage(response)).filter((report) => include(report.id))
    const before = archive.additions.length
    const held = archive.review.length
    const conflicts = archive.conflicts.length
    archive.addBatch(entries)
    if (parse === discover) {
      pages.push({ url, status: 'discovery', candidates: stories.size - previousStories })
      log(url, stories.size, 'candidate articles so far')
    } else {
      pages.push({
        url,
        status: entries.length ? 'matched' : 'empty',
        reports: entries.length,
        added: archive.additions.length - before,
        held: archive.review.length - held,
        conflicts: archive.conflicts.length - conflicts,
      })
      log(url, entries.length, 'reports')
    }
  } catch (error) {
    pages.push({ url, status: 'failed', error: error.cause?.message || error.message })
    console.warn(url, error.cause?.message || error.message)
  }
  if (pages.length < sources.length) await sleep(1000)
}
for (const { existing, report } of archive.review) {
  console.warn(
    'Check possible date change:',
    report.id,
    report.country,
    existing.date,
    '=>',
    report.date,
    report.url,
  )
}
for (const { existing, report } of archive.conflicts) {
  console.warn(
    'Check conflicting regions:',
    report.id,
    report.date,
    report.country,
    existing.region,
    report.region,
    report.url,
  )
}
const countPages = (status) => pages.filter((page) => page.status === status).length
const matched = countPages('matched')
const byPublisher = Map.groupBy(pages, (page) => new URL(page.url).hostname)
const summary = [
  '### Visit report refresh',
  '',
  '- Pages requested: ' + sources.length,
  '- Pages with reports: ' + matched,
  '- Report pages with no matches: ' + countPages('empty'),
  '- Failed requests or parsing errors: ' + countPages('failed'),
  '- Possible date corrections held for review: ' + archive.review.length,
  '- Region conflicts for review: ' + archive.conflicts.length,
  '- New reports found: ' + archive.additions.length,
  '',
  '| Publisher | Requested | With reports | Failed | New reports |',
  '| --- | ---: | ---: | ---: | ---: |',
  ...Array.from(byPublisher, ([host, items]) => {
    const matched = items.filter((p) => p.status === 'matched').length
    const failed = items.filter((p) => p.status === 'failed').length
    const added = items.reduce((total, p) => total + (p.added ?? 0), 0)
    return '| ' + [host, items.length, matched, failed, added].join(' | ') + ' |'
  }),
].join('\n')
log(summary)
if (values.json) {
  const { additions, review, conflicts } = archive
  console.log(JSON.stringify({ pages, additions, review, conflicts }, null, 2))
}
if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, summary + '\n')
if (!matched) throw Error('No usable sources. Existing archive preserved.')
if (preview && !values.json) {
  log('Preview only. Archive unchanged.')
  log(JSON.stringify(archive.additions, null, 2))
} else if (!preview && archive.additions.length) {
  await saveArchive(path, snapshot, archive.merged())
}
log(
  `${preview ? 'Would add' : 'Added'} ${archive.additions.length} reports from ${matched} usable sources.`,
)
