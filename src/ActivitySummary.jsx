import { groupReports, monthlyCoverage } from './coverage'
import React, { useState } from 'react'
import { sourceName } from './model'
import './summary.css'

export default function ActivitySummary({ entries, onMonth, onGroup }) {
  const [field, setField] = useState('destination')
  const [expanded, setExpanded] = useState(false)
  const groups = groupReports(entries, field)
  const months = monthlyCoverage(entries)
  const peak = Math.max(...months.map((m) => m.total))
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
      <div className="chart-heading">
        <h2>Reports by month</h2>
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
        {months.map(({ key, label, year, home, abroad, total }, index) => {
          const description = label + ' ' + year + ' · ' + home + ' at home · ' + abroad + ' abroad'
          return (
            <button
              key={key}
              className="month"
              disabled={!total}
              aria-label={'Show reports for ' + description}
              title={description}
              onClick={() => onMonth(key)}
            >
              <span className="plot">
                <strong>{total}</strong>
                <span style={{ '--share': (abroad / peak) * 100 + '%' }} />
                <span style={{ '--share': (home / peak) * 100 + '%' }} />
              </span>
              <span className="month-name">
                {label}
                <small>{index === 0 || label === 'Jan' ? year : ''}</small>
              </span>
            </button>
          )
        })}
      </div>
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
          <option value="destination">Destination</option>
          <option value="leaderId">Leader</option>
          <option value="publisher">Source</option>
        </select>
      </div>
      <div className="groups">
        {groups.slice(0, expanded ? groups.length : 5).map(({ key, label, count }) => (
          <button key={key} onClick={() => onGroup(field, key)}>
            <span>{label}</span>
            <span className="bar">
              <span style={{ width: (100 * count) / groups[0].count + '%' }} />
            </span>
            <strong>{count}</strong>
          </button>
        ))}
      </div>
      {groups.length > 5 && (
        <button className="more-groups" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {expanded ? 'Show fewer' : 'Show all ' + groups.length}
        </button>
      )}
      <p>Counts reflect the selected reports. Coverage varies by leader and source.</p>
    </section>
  )
}
