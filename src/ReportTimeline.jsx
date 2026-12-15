import React, { useEffect, useRef, useState } from 'react'
import { ChevronsRight } from 'lucide-react'
import { dates, dateLabel } from './model'

const chronological = [...dates].reverse()
const last = chronological.length - 1
const label = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' })
// Keep the scale in report days. The controls never need to invent a date.
const ticks = chronological.flatMap((date, i) => {
  if (i > 0 && date.slice(0, 7) === chronological[i - 1].slice(0, 7)) return []
  return [{ date, index: i, label: label.format(new Date(date)) }]
})
export default function ReportTimeline({ date, setDate }) {
  const marks = useRef(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    if (!marks.current) return
    const element = marks.current
    const observer = new ResizeObserver(() => setWidth(element.clientWidth))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  const current = chronological.indexOf(date)
  if (last < 1) return null
  // Hide labels that would overlap when two months have very few reports.
  const stride = Math.max(1, Math.ceil((ticks.length * 33) / Math.max(width, 1)))
  let previous = -Infinity
  return (
    <div className="scrub">
      <div className="scrub-scale">
        <input
          type="range"
          aria-label="Report timeline"
          aria-valuetext={dateLabel(date)}
          min="0"
          max={last}
          value={current}
          style={{ '--progress': (current / last) * 100 + '%' }}
          onChange={(e) => setDate(chronological[e.target.valueAsNumber])}
        />
        <div className="scrub-marks" ref={marks}>
          {ticks.map(({ date: d, index, label }, i) => {
            if ((ticks.length - 1 - i) % stride !== 0 || ((index - previous) * width) / last < 30)
              return null
            previous = index
            const active = current >= index && (!ticks[i + 1] || current < ticks[i + 1].index)
            return (
              <button
                key={d}
                aria-label={'First report of ' + d.slice(0, 7)}
                aria-current={active ? 'date' : undefined}
                style={{ left: (index / last) * 100 + '%' }}
                onClick={() => setDate(d)}
              >
                {label}
              </button>
            )
          })}
        </div>
      </div>
      <button
        className="latest"
        aria-label="Jump to latest reports"
        title="Jump to latest reports"
        disabled={current === last}
        onClick={() => setDate(dates[0])}
      >
        <ChevronsRight size={16} /> Latest
      </button>
    </div>
  )
}
