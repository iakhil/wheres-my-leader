import { monthlyCoverage } from './coverage'
import React from 'react'
import { sourceName } from './model'
import './summary.css'

export default function ActivitySummary({ entries, onMonth }) {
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
                <span style={{ height: (abroad / peak) * 100 + '%' }} />
                <span style={{ height: (home / peak) * 100 + '%' }} />
              </span>
              {label}
              <small>{index === 0 || label === 'Jan' ? year : ''}</small>
            </button>
          )
        })}
      </div>
      <p>Counts reflect the selected reports. Coverage varies by leader and source.</p>
    </section>
  )
}
