import { Download } from 'lucide-react'
import { comparisonCSV, downloadCSV } from './exportReports'
import { groupLabels, dailyCoverage, compareGroups, groupReports, monthlyCoverage } from './coverage'
import React, { useState } from 'react'
import { dateLabel, sourceName } from './model'
import './summary.css'

function Comparison({ period, comparison, entries, onPeriod }) {
  if (!comparison)
    return (
      <p className="insufficient">The archive starts too late for a full {period.days}-day comparison.</p>
    )
  const change = entries.length - comparison.entries.length
  const max = Math.max(entries.length, comparison.entries.length, 1)
  return (
    <section className="comparison" aria-label="Report comparison">
      <div className="chart-heading">
        <h2>Reports over {period.days} days</h2>
        <span>
          {change === 0
            ? 'Same count'
            : Math.abs(change) + (change > 0 ? ' more' : ' fewer') + ' than the previous period'}
        </span>
      </div>
      {[{ ...period, entries }, comparison].map(({ from, date, entries: rows }) => (
        <button
          type="button"
          key={date}
          className="period-row"
          disabled={!rows.length}
          onClick={() => onPeriod(from, date)}
          aria-label={
            'Show ' +
            rows.length +
            (rows.length === 1 ? ' report' : ' reports') +
            ' from ' +
            dateLabel(from) +
            ' through ' +
            dateLabel(date)
          }
        >
          <span>
            {dateLabel(from)} – {dateLabel(date)}
          </span>
          <span className="meter">
            <span style={{ width: (100 * rows.length) / max + '%' }} />
          </span>
          <strong>{rows.length}</strong>
        </button>
      ))}
    </section>
  )
}
export default function ActivitySummary({
  entries,
  savedOnly,
  onPeriod,
  onBucket,
  onGroup,
  field,
  setField,
  period,
  comparison,
}) {
  const breakdown = <Breakdown {...{ savedOnly, entries, period, comparison, field, setField, onGroup }} />
  if (!entries.length)
    return (
      <section className="coverage empty-period" aria-label="Report summary">
        <Comparison {...{ period, comparison, entries, onPeriod }} />
        {breakdown}
      </section>
    )
  const daily = period?.days === 7
  const buckets = daily ? dailyCoverage(entries, period) : monthlyCoverage(entries)
  const peak = Math.max(...buckets.map((m) => m.total))
  const stats = [
    ['Leaders', new Set(entries.map((e) => e.leader.id)).size],
    ['Countries', new Set(entries.map((e) => e.report.country)).size],
    ['Report dates', new Set(entries.map((e) => e.report.date)).size],
    ['Sources', new Set(entries.map((e) => sourceName(e.report))).size],
  ]
  return (
    <section className="coverage" aria-label="Report summary">
      <dl>
        {stats.map(([name, count]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{count}</dd>
          </div>
        ))}
      </dl>
      {period && <Comparison {...{ period, comparison, entries, onPeriod }} />}
      <div className="chart-heading">
        <h2>Reports by {daily ? 'day' : 'month'}</h2>
        <span>
          <i />
          At home
        </span>
        <span>
          <i className="away" />
          Abroad
        </span>
      </div>
      <div className="months">
        {buckets.map(({ key, label, year, home, abroad, total }, index) => {
          const description = label + ' ' + year + ' · ' + home + ' at home · ' + abroad + ' abroad'
          return (
            <button
              key={key}
              className="month"
              disabled={!total}
              aria-label={'Show reports for ' + description}
              title={description}
              onClick={() => onBucket(key)}
            >
              <span className="plot">
                <strong>{total}</strong>
                <span style={{ '--share': (abroad / peak) * 100 + '%' }} />
                <span style={{ '--share': (home / peak) * 100 + '%' }} />
              </span>
              <span className="month-name">
                {label}
                <small>{index === 0 || year !== buckets[index - 1].year ? year : ''}</small>
              </span>
            </button>
          )
        })}
      </div>
      {breakdown}
      <p>Counts reflect the selected reports. Coverage varies by leader and source.</p>
    </section>
  )
}
function Breakdown({ savedOnly, entries, period, comparison, field, setField, onGroup }) {
  const [expanded, setExpanded] = useState(false)
  const groups = comparison
    ? compareGroups(entries, comparison.entries, field)
    : groupReports(entries, field)
  if (!groups.length) return null
  const groupLabel = groupLabels[field]
  const limit = !expanded && groups.length > 5 ? 'collapsed' : undefined
  return (
    <>
      <div className="chart-heading">
        <h2>Reports by</h2>
        <select
          aria-label="Group reports by"
          value={field}
          onChange={(event) => {
            setField(event.target.value)
            setExpanded(false)
          }}
        >
          {Object.entries(groupLabels).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>

        {comparison && (
          <button
            className="csv"
            onClick={() =>
              downloadCSV(
                comparisonCSV(groups, field, period, comparison),
                (savedOnly ? 'saved-' : '') +
                  'comparison-' +
                  field +
                  '-' +
                  period.days +
                  'd-' +
                  period.date +
                  '.csv',
              )
            }
          >
            <Download size={15} />
            Comparison CSV
          </button>
        )}
      </div>
      {comparison ? (
        <table
          className="group-counts"
          aria-label={'Report counts by ' + groupLabel.toLowerCase() + ' and period'}
        >
          <thead>
            <tr>
              <th scope="col">{groupLabel}</th>
              <th scope="col">Selected</th>
              <th scope="col">Previous</th>
              <th scope="col">Change</th>
            </tr>
          </thead>
          <tbody className={limit}>
            {groups.map(({ key, label, count, prior, change }) => (
              <tr key={key}>
                <th scope="row">
                  {count ? (
                    <button
                      aria-label={'Show ' + label + ' reports in the selected period (' + count + ')'}
                      onClick={() => onGroup(field, key)}
                    >
                      {label}
                    </button>
                  ) : (
                    label
                  )}
                </th>
                <td>{count}</td>
                <td>
                  {prior ? (
                    <button
                      className="previous-count"
                      aria-label={'Show ' + label + ' reports in the previous period (' + prior + ')'}
                      onClick={() => onGroup(field, key, comparison)}
                    >
                      {prior}
                    </button>
                  ) : (
                    0
                  )}
                </td>
                <td>{change > 0 ? '+' + change : change}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className={limit ? 'groups collapsed' : 'groups'}>
          {groups.map(({ key, label, count }) => (
            <button key={key} onClick={() => onGroup(field, key)}>
              <span>{label}</span>
              <span className="bar">
                <span style={{ width: (100 * count) / groups[0].count + '%' }} />
              </span>
              <strong>{count}</strong>
            </button>
          ))}
        </div>
      )}
      {groups.length > 5 && (
        <button className="more-groups" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {expanded ? 'Show fewer' : 'Show all ' + groups.length}
        </button>
      )}
    </>
  )
}
