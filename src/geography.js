import atlas from 'world-atlas/countries-110m.json' with { type: 'json' }
import { feature, mesh } from 'topojson-client'
import { geoCentroid, geoMercator, geoPath, geoGraticule } from 'd3-geo'

// Country-level label positions only. Keep the same anchor for all reports in a country.
export const projection = geoMercator()
  .scale(1000 / (2 * Math.PI))
  .translate([500, 500])
const path = geoPath(projection).digits(2)
export const grid = path(geoGraticule().step([20, 20])())
export const coast = path(
  mesh(atlas, atlas.objects.countries, (a, b) => a === b && a.properties.name !== 'Antarctica'),
)
const overrides = {
  'United States': [-99, 38],
  Canada: [-107, 58],
  France: [2, 47],
  'United Kingdom': [-3, 54],
  Brazil: [-52, -11],
  India: [79, 22],
  China: [104, 36],
  Russia: [95, 61],
  Australia: [134, -25],
  Mexico: [-103, 23],
  Japan: [138, 37],
  Philippines: [123, 12],
  Indonesia: [116, -3],
  Vietnam: [107, 16],
  Norway: [10, 62],
  Malaysia: [102, 4],
  'New Zealand': [173, -41],
  Chile: [-71, -33],
  'Antigua and Barbuda': [-62, 17],
  Singapore: [104, 1],
  Malta: [14, 36],
  Bahrain: [51, 26],
  'Vatican City': [12, 42],
  Monaco: [7, 44],
  Maldives: [73, 4],
  Barbados: [-60, 13],
  Seychelles: [55, -5],
  Mauritius: [57, -20],
  'Hong Kong': [114, 22],
  Andorra: [1.5, 42.5],
  Samoa: [-172, -14],
}
const names = {
  'United States of America': 'United States',
  'Dominican Rep.': 'Dominican Republic',
  'Dem. Rep. Congo': 'Democratic Republic of the Congo',
  Congo: 'Republic of the Congo',
  'S. Sudan': 'South Sudan',
  'Bosnia and Herz.': 'Bosnia and Herzegovina',
  Macedonia: 'North Macedonia',
  'Eq. Guinea': 'Equatorial Guinea',
  eSwatini: 'Eswatini',
  'Central African Rep.': 'Central African Republic',
}
const countries = feature(atlas, atlas.objects.countries).features
export const anchors = new Map()
export const paths = countries
  .filter((f) => f.properties.name !== 'Antarctica')
  .map((f) => {
    const name = names[f.properties.name] || f.properties.name
    anchors.set(name, projection(geoCentroid(f)))
    return { name, d: path(f) }
  })
for (const [country, coords] of Object.entries(overrides)) anchors.set(country, projection(coords))

// Try small displacements first. Build the search pattern once, outside pan events.
const offsets = [[0, 0]]
for (let radius = 1; radius <= 32; radius++) {
  for (let i = 0; i < 16; i++) {
    const angle = (i * Math.PI) / 8
    offsets.push([(Math.cos(angle) * radius) / 10, (Math.sin(angle) * radius) / 10])
  }
}

export function markers(leaders, transform, width, height, compact) {
  const placed = []
  const gap = compact ? (height < 255 ? 33 : 40) : 76
  // Center a pair of portraits around a shared destination.
  const groups = new Map()
  for (const leader of [...leaders].sort((a, b) => Number(a.latest.abroad) - Number(b.latest.abroad))) {
    const { country } = leader.latest
    if (!groups.has(country)) groups.set(country, [])
    groups.get(country).push(leader)
  }
  for (const [country, group] of groups) {
    const [x, y] = transform.apply(anchors.get(country))
    if (x < 0 || y < 0 || x > width || y > height) continue
    group.forEach((leader, i) => {
      const shift = group.length >= 2 && i < 2 ? (i - 0.5) * gap : 0
      const [sx, sy] =
        offsets.find(([ox, oy]) => {
          const px = x + shift + ox * gap,
            py = y + oy * gap
          if (px < gap / 2 || px > width - gap / 2 || py < gap || py > height - 25) return false
          if (compact) {
            // Leave room for date and layer controls above, legend and zoom below.
            if (py < gap + 53 && (px < 238 || px > width - 114)) return false
            if (py > height - 56 && (px < 180 || px > width - 148)) return false
          } else {
            if (py < 118 && (px < 290 || px > width - 98)) return false
            if (py > height - 197 && px > width - 98) return false
            if (py > height - 124 && Math.abs(px - width / 2) < 450) return false
          }
          return !placed.some((p) => Math.abs(p.x - px) < gap - 0.1 && Math.abs(p.y - py) < gap - 0.1)
        }) || offsets[0]
      const dx = shift + sx * gap,
        dy = sy * gap
      placed.push({ leader, x: x + dx, y: y + dy, dx, dy })
    })
  }
  return placed
}

// Measure wrapped content in the browser and reserve space until it is rendered.
export function previewPosition(pin, pins, width, height, cardHeight = 196) {
  const cardWidth = 246
  const halfHeight = cardHeight / 2
  const center = pin.y - 26
  const bounds = (value, min, max) => Math.max(min, Math.min(value, max))
  let best
  for (const x of [pin.x + 48, pin.x - cardWidth - 48, pin.x - cardWidth / 2]) {
    for (const y of [
      center,
      center + halfHeight + 54,
      center + halfHeight + 65,
      center - halfHeight - 46,
      76 + halfHeight,
      height - 110 - halfHeight,
      ...pins.flatMap((p) => [p.y + 28 + halfHeight, p.y - 66 - halfHeight]),
    ]) {
      const left = bounds(x, 12, width - 78 - cardWidth)
      const top = bounds(y, 76 + halfHeight, height - 110 - halfHeight)
      const distance = Math.hypot(left + cardWidth / 2 - pin.x, top - center)
      let score = distance
      for (const other of pins) {
        // A few pixels of shadow overlap cost less than covering a face.
        const overlapX = Math.min(left + cardWidth, other.x + 40) - Math.max(left, other.x - 40)
        const overlapY = Math.min(top + halfHeight, other.y + 24) - Math.max(top - halfHeight, other.y - 62)
        if (overlapX > 0 && overlapY > 0) score += other === pin ? 100000 : 1000 + overlapX * overlapY
      }
      if (!best || score < best.score) best = { left, top, score }
    }
  }
  return { left: best.left, top: best.top }
}
