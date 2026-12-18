import React from 'react'
import { sourceName } from './model'
import './summary.css'

export default function ActivitySummary({ entries }) {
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
      <p>Counts reflect the selected reports. Coverage varies by leader and source.</p>
    </section>
  )
}
