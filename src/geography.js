import atlas from 'world-atlas/countries-110m.json' with { type: 'json' }
import { feature } from 'topojson-client'
import { geoCentroid, geoMercator, geoPath } from 'd3-geo'

// Country-level label positions only. Keep the same anchor for all reports in a country.
export const projection = geoMercator()
  .scale(1000 / (2 * Math.PI))
  .translate([500, 500])
const path = geoPath(projection).digits(2)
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

// Move crowded flags only in screen space. Each displaced flag has a line to its country.
export function markers(leaders, transform, width, height, compact) {
  const placed = []
  const gap = compact ? (height < 255 ? 30 : 36) : 58
  const offsets = [[0, 0]]
  for (let n = 1; n <= 3; n++) {
    for (let i = 0; i < n * 8; i++) {
      const angle = (i * Math.PI) / (4 * n)
      offsets.push([Math.cos(angle) * gap * n, Math.sin(angle) * gap * n])
    }
  }
  for (const leader of [...leaders].sort((a, b) => Number(a.latest.abroad) - Number(b.latest.abroad))) {
    const [x, y] = transform.apply(anchors.get(leader.latest.country))
    if (x < 0 || y < 0 || x > width || y > height) continue
    const [dx, dy] =
      offsets.find(([dx, dy]) => {
        if (x + dx < gap / 2 || x + dx > width - gap / 2 || y + dy < gap || y + dy > height - 25)
          return false
        const px = x + dx,
          py = y + dy
        const edge = compact ? 47 : 76
        if (
          py < (compact ? (height < 255 ? 72 : 84) : 118) &&
          (px < (compact ? 156 : 290) || px > width - edge)
        )
          return false
        if (py > height - (compact ? 142 : 195) && px > width - edge) return false
        if (py > height - (compact ? 49 : 76) && px < (compact ? 152 : 190)) return false
        return !placed.some((p) => Math.hypot((p.x - px) * 1.08, p.y - py) < gap - 0.01)
      }) || offsets[0]
    placed.push({ leader, x: x + dx, y: y + dy, dx, dy })
  }
  return placed
}
