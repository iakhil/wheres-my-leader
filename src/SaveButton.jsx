import React, { useState, useEffect, useRef, useLayoutEffect } from 'react'
import { Bookmark } from 'lucide-react'
import { dateLabel, locationLabel } from './model'
import { visitHash } from './visitLinks'
import { storageKey, readSaved, toggleSaved } from './savedReports'
import './saved.css'

function loadSaved() {
  try {
    return { keys: readSaved(localStorage.getItem(storageKey)), temporary: false }
  } catch {
    return { keys: new Set(), temporary: true }
  }
}

export function useSavedReports() {
  const [{ keys, temporary }, setState] = useState(loadSaved)
  useEffect(() => {
    if (temporary) return
    function sync(event) {
      if (event.key !== storageKey && event.key !== null) return
      if (event.storageArea === window.localStorage) setState(loadSaved())
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [temporary])
  function toggle(report) {
    const next = toggleSaved(keys, report)
    try {
      if (next.size) localStorage.setItem(storageKey, JSON.stringify([...next]))
      else localStorage.removeItem(storageKey)
      setState({ keys: next, temporary: false })
    } catch {
      setState({ keys: next, temporary: true })
    }
  }
  return { keys, temporary, toggle }
}

export function SaveButton({ saved, report, name, onRemove }) {
  const selected = saved.keys.has(visitHash(report))
  const label = name + ' in ' + locationLabel(report) + ', ' + dateLabel(report.date)
  return (
    <button
      className="save-report"
      aria-pressed={selected}
      title={selected ? 'Remove from saved reports' : 'Save report'}
      aria-label={'Save report for ' + label}
      onClick={() => {
        if (selected) onRemove?.(report)
        saved.toggle(report)
      }}
    >
      <Bookmark size={16} fill={selected ? 'currentColor' : 'none'} />
      {selected ? 'Saved' : 'Save'}
    </button>
  )
}
export function StorageNotice({ saved }) {
  return saved.temporary && saved.keys.size > 0 ? (
    <p role="status" className="storage-notice">
      Storage unavailable. Saved reports will last until you close or reload this page.
    </p>
  ) : null
}

export function UndoRemoval({ saved, report, dismiss }) {
  const action = useRef(null)
  useLayoutEffect(() => {
    action.current.focus({ preventScroll: true })
  }, [report])
  return (
    <div className="undo-removal">
      <span role="status">
        Removed {locationLabel(report)} · {dateLabel(report.date)}
      </span>
      <button
        ref={action}
        onClick={() => {
          saved.toggle(report)
          dismiss()
        }}
      >
        Undo
      </button>
      <button aria-label="Dismiss removal notice" onClick={dismiss}>
        ×
      </button>
    </div>
  )
}
