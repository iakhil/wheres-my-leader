import React, { memo, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { select } from 'd3-selection'
import { zoom, zoomIdentity } from 'd3-zoom'
import { Plus, Minus, Maximize, Layers, Check, RotateCcw, PanelTopClose, PanelTopOpen } from 'lucide-react'
import { anchors, paths, projection, markers, grid, coast, previewPosition } from './geography'
import useDisclosure from './useDisclosure'
import Portrait from './Portrait'
import { locationLabel, dateLabel } from './model'

const landLabels = [
  ['NORTH AMERICA', -105, 68],
  ['SOUTH AMERICA', -60, -7],
  ['EUROPE', 25, 63],
  ['AFRICA', 17, 9],
  ['ASIA', 80, 51],
  ['OCEANIA', 128, -38],
  ['GREENLAND', -41, 72],
]
const waterLabels = [
  ['North Atlantic', -42, 36],
  ['South Atlantic', -17, -26],
  ['Indian Ocean', 73, -22],
  ['Pacific Ocean', -126, -7],
  ['Arctic Ocean', 76, 77],
  ['Pacific Ocean', 160, 20],
]
const Land = memo(function Land({ active }) {
  return paths.map(({ name, d }) => (
    <path key={name} d={d} className={active === name ? 'selected-country' : ''} />
  ))
})

function defaultView(width, height) {
  const scale = Math.min(width / 875, height / 465)
  const [cx, cy] = projection([13, 19])
  return zoomIdentity
    .translate(
      width / 2 - (width < 660 ? 10 : 0) - scale * cx,
      height / 2 + (width < 660 ? 16 : 0) - scale * cy,
    )
    .scale(scale)
}

function useLayerSetting(name) {
  const key = 'wml-layer-' + name
  const [enabled, setEnabled] = useState(() => {
    try {
      return localStorage.getItem(key) !== 'off'
    } catch {
      return true
    }
  })
  function update(value) {
    setEnabled(value)
    try {
      localStorage.setItem(key, value ? 'on' : 'off')
    } catch {
      // Keep the current view usable when the browser blocks storage.
    }
  }
  return [enabled, update]
}

export default function WorldMap({ leaders, selected, hover, onHover, onSelect, preview, children }) {
  const host = useRef(null),
    behavior = useRef(null)
  const [size, setSize] = useState([0, 0])
  const [transform, setTransform] = useState(zoomIdentity)
  const [collapsed, setCollapsed] = useState(false)
  useEffect(() => {
    if (preview) setCollapsed(false)
  }, [preview])
  const mapAction = collapsed ? 'Show map' : 'Hide map'
  const layers = useDisclosure()
  const [names, setNames] = useLayerSetting('names')
  const [labels, setLabels] = useLayerSetting('places')
  const [showGrid, setShowGrid] = useLayerSetting('grid')
  const [width, height] = size
  const compact = width < 660
  const reset = () => select(host.current).call(behavior.current.transform, defaultView(width, height))
  useEffect(() => {
    const el = host.current
    const observer = new ResizeObserver(() => setSize([el.clientWidth, el.clientHeight]))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  useEffect(() => {
    if (!width || !height) return
    const view = defaultView(width, height)
    const el = select(host.current)
    const pan = zoom()
      .extent([
        [0, 0],
        [width, height],
      ])
      .scaleExtent([view.k * 0.78, view.k * 12])
      .translateExtent([
        [-130, -150],
        [1130, 1060],
      ])
      .filter((e) => !e.target.closest('button') && (!e.button || e.type === 'wheel'))
      .on('zoom', (event) => setTransform(event.transform))
    behavior.current = pan
    el.call(pan).call(pan.transform, view)
    return () => el.on('.zoom', null)
  }, [width, height])
  useEffect(() => {
    if (!width || !height) return
    if (!selected) {
      reset()
      return
    }
    const [x, y] = anchors.get(selected.latest.country)
    const k = defaultView(width, height).k * 2.3
    select(host.current).call(
      behavior.current.transform,
      zoomIdentity.translate(width / 2 - x * k, height / 2 - y * k).scale(k),
    )
  }, [selected?.id, selected?.latest.country, width, height])
  const zoomBy = (factor) => select(host.current).call(behavior.current.scaleBy, factor)
  function handleMapKey(event) {
    if (
      event.target !== event.currentTarget ||
      event.metaKey ||
      event.ctrlKey ||
      event.altKey ||
      !behavior.current
    )
      return
    const pan = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }
    if (Object.hasOwn(pan, event.key)) {
      const [x, y] = pan[event.key]
      const step = (event.shiftKey ? 140 : 56) / transform.k
      select(host.current).call(behavior.current.translateBy, x * step, y * step)
    } else if (event.key === '+' || event.key === '=') zoomBy(1.5)
    else if (event.key === '-') zoomBy(1 / 1.5)
    else if (event.key === 'Home') reset()
    else return
    event.preventDefault()
  }
  const scale = transform.k / defaultView(width, height).k
  const focused = leaders.find((l) => l.id === hover) || selected
  const pins = width ? markers(leaders, transform, width, height, compact) : []
  const previewPin =
    !compact &&
    height >= 460 &&
    hover &&
    !selected &&
    !layers.open &&
    pins.find((p) => p.leader.id === hover)
  const card = useRef(null)
  const [cardHeight, setCardHeight] = useState(196)
  useLayoutEffect(() => {
    if (card.current?.offsetHeight) setCardHeight(card.current.offsetHeight)
  }, [previewPin?.leader?.latest])
  const showNames = names && (!compact || scale > 1.6)
  const labelSet =
    scale > 2 ? paths.map(({ name }) => [name, ...projection.invert(anchors.get(name))]) : landLabels
  const visibleLabels = []
  if (labels && width) {
    for (const [name, lon, lat] of [...labelSet, ...waterLabels]) {
      const [x, y] = transform.apply(projection([lon, lat]))
      const ocean = waterLabels.some((v) => v[0] === name)
      const half = name.length * (scale > 2 ? 3.5 : 4.4)
      if (
        (!compact && y > height - 105 && Math.abs(x - width / 2) < 450) ||
        (y < 78 && (x - half < 290 || x + half > width - 80)) ||
        (y > height - 170 && x + half > width - 76) ||
        x < half ||
        x > width - half ||
        y < 18 ||
        y > height - 18 ||
        pins.some(
          (p) =>
            Math.abs(p.x - x) < half + 30 &&
            y > p.y - (compact ? 43 : 61) &&
            y < p.y + (showNames ? 36 : 11),
        ) ||
        visibleLabels.some((l) => Math.abs(l.x - x) < half + l.half + 10 && Math.abs(l.y - y) < 22)
      )
        continue
      visibleLabels.push({ name, x, y, half, ocean })
    }
  }

  return (
    <section className={collapsed ? 'map collapsed' : 'map'} aria-label="World map of reported visits">
      <div
        className="surface"
        id="world-surface"
        role="group"
        tabIndex={0}
        aria-label="Interactive map. Arrow keys move the view, plus and minus zoom, and Home resets."
        onKeyDown={handleMapKey}
        ref={host}
        onClick={() => {
          layers.setOpen(false)
          if (selected) onSelect(null)
        }}
      >
        <svg width="100%" height="100%" className="geography" aria-hidden="true">
          <g transform={transform.toString()}>
            {showGrid && <path d={grid} className="graticule" />}
            <path className="coast" d={coast} />
            <Land active={focused?.latest.country} />
          </g>
          {visibleLabels.map(({ name, x, y, ocean }) => (
            <text
              key={name + x}
              x={x}
              y={y}
              className={ocean ? 'ocean' : scale > 2 ? 'country-label' : 'continent'}
            >
              {name}
            </text>
          ))}
          {pins
            .filter((p) => p.dx || p.dy)
            .map(({ leader, x, y, dx, dy }) => (
              <g key={leader.id}>
                <line
                  x1={x}
                  y1={y - 16}
                  x2={x - dx}
                  y2={y - dy}
                  stroke="var(--muted)"
                  strokeDasharray="3 2"
                />
                <circle cx={x - dx} cy={y - dy} r="3" fill="var(--muted)" />
              </g>
            ))}
        </svg>
        {pins.map(({ leader, x, y }) => {
          const { id, name, label, latest } = leader
          const description = name + ' • ' + locationLabel(latest) + ' • ' + dateLabel(latest.date)
          return (
            <button
              key={id}
              aria-label={description + ' • ' + latest.purpose}
              title={compact || height < 460 || selected ? description : undefined}
              className={'pin ' + (latest.abroad ? 'away ' : '') + (focused?.id === id ? 'highlight' : '')}
              style={{ left: x, top: y }}
              onClick={(e) => {
                e.stopPropagation()
                layers.setOpen(false)
                onSelect(leader)
              }}
              onFocus={() => onHover(id)}
              onBlur={() => onHover(null)}
              onMouseEnter={() => onHover(id)}
              onMouseLeave={() => onHover(null)}
            >
              <Portrait id={id} />
              {(showNames || focused?.id === id) && <span className="caption">{label}</span>}
            </button>
          )
        })}
        {previewPin && (
          <div
            ref={card}
            className="map-preview pop"
            aria-hidden="true"
            style={previewPosition(previewPin, pins, width, height, cardHeight)}
          >
            <strong>{previewPin.leader.name}</strong>
            <span>{locationLabel(previewPin.leader.latest)}</span>
            <time dateTime={previewPin.leader.latest.date}>{dateLabel(previewPin.leader.latest.date)}</time>
            <p>{previewPin.leader.latest.purpose}</p>
          </div>
        )}
      </div>
      {children}
      <div className="map-options" {...layers.container}>
        <button
          ref={layers.trigger}
          aria-label="Map layers"
          title="Map layers"
          aria-expanded={layers.open}
          className="square pop"
          onClick={() => layers.setOpen(!layers.open)}
        >
          <Layers />
        </button>
        {layers.open && (
          <div className="layer-list pop">
            <button onClick={() => setLabels(!labels)} aria-pressed={labels}>
              Map labels {labels && <Check />}
            </button>
            <button onClick={() => setNames(!names)} aria-pressed={names}>
              Leader names {names && <Check />}
            </button>
            <button onClick={() => setShowGrid(!showGrid)} aria-pressed={showGrid}>
              Grid lines {showGrid && <Check />}
            </button>
          </div>
        )}
        <button
          className="square pop toggle-map"
          aria-label={mapAction}
          title={mapAction}
          aria-controls="world-surface"
          aria-expanded={!collapsed}
          onClick={() => {
            layers.setOpen(false)
            setCollapsed(!collapsed)
          }}
        >
          {collapsed ? <PanelTopOpen /> : <PanelTopClose />}
        </button>
      </div>
      <div className="map-tools">
        <button className="pop square" onClick={reset} title="Reset map" aria-label="Reset map">
          {scale > 1.01 ? <RotateCcw /> : <Maximize />}
        </button>
        <div className="pop">
          <button
            className="square"
            aria-label="Zoom in"
            disabled={scale >= 11.99}
            onClick={() => zoomBy(1.5)}
          >
            <Plus />
          </button>
          <button
            className="square"
            aria-label="Zoom out"
            disabled={scale <= 0.781}
            onClick={() => zoomBy(1 / 1.5)}
          >
            <Minus />
          </button>
        </div>
      </div>
      <div className="legend pop">
        <span>
          <i />
          At home
        </span>
        <span>
          <i className="away" />
          Abroad
        </span>
      </div>
      <small className="credit">Natural Earth</small>
    </section>
  )
}
