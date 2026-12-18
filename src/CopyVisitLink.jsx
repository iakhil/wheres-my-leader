import React, { useEffect, useRef, useState } from 'react'
import { Check, Link2 } from 'lucide-react'
import { visitHash } from './visitLinks'

export default function CopyVisitLink({ report, fragment, label = 'Copy link' }) {
  const [status, setStatus] = useState('idle')
  const field = useRef(null)
  useEffect(() => {
    if (status === 'manual') field.current.select()
    if (status === 'copied') {
      const timer = setTimeout(() => setStatus('idle'), 2500)
      return () => clearTimeout(timer)
    }
  }, [status])

  if (!['http:', 'https:'].includes(location.protocol)) return null
  const url = new URL(location.pathname, location.origin)
  url.hash = fragment ?? visitHash(report)
  async function copy() {
    try {
      await navigator.clipboard.writeText(url.href)
      setStatus('copied')
    } catch {
      setStatus('manual')
      field.current?.select()
    }
  }
  return (
    <>
      <button className="copy-link" onClick={copy} aria-live="polite">
        {status === 'copied' ? (
          <>
            <Check size={15} />
            Copied
          </>
        ) : (
          <>
            <Link2 size={15} />
            {label}
          </>
        )}
      </button>
      {status === 'manual' && (
        <label className="copy-field">
          Select and copy this link
          <input ref={field} readOnly value={url.href} onFocus={(event) => event.target.select()} />
        </label>
      )}
    </>
  )
}
