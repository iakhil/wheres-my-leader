import React from 'react'
import flags from './flags'
import credits from './portraits/credits.json'
import leaders from './leaders.json'

const photos = import.meta.glob('./portraits/*.jpg', { eager: true, import: 'default' })

export default function Portrait({ id }) {
  const src = photos[`./portraits/${id}.jpg`]
  return (
    <span className="portrait" aria-hidden="true">
      <span className="portrait-frame">
        <img className={'photo photo-' + id} src={src || flags[id]} alt="" />
      </span>
      {src && <img className="home-flag" src={flags[id]} alt="" />}
    </span>
  )
}

export function PortraitCredits() {
  return (
    <details className="credits">
      <summary>Portrait credits</summary>
      <p>Photos from Wikimedia Commons, shown in circular frames. Each name links to the source file.</p>
      {leaders.map(({ id, name }) => {
        const photo = credits[id]
        if (!photo) return null
        const { author, url, license, href } = photo
        return (
          <p key={id}>
            <a href={url} target="_blank" rel="noreferrer">
              {name}
            </a>{' '}
            · {author} ·{' '}
            {href ? (
              <a href={href} target="_blank" rel="noreferrer">
                {license}
              </a>
            ) : (
              license
            )}
          </p>
        )
      })}
    </details>
  )
}
