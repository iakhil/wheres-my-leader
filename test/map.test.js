import { test } from 'node:test'
import assert from 'node:assert/strict'
import { markers, anchors, previewPosition } from '../src/geography.js'
import { zoomIdentity } from 'd3-zoom'

test('Co-located leaders get separate portraits tied to the same country', () => {
  const country = 'United States'
  const leaders = ['in', 'us'].map((id) => ({ id, latest: { country, abroad: id !== 'us' } }))
  const [x, y] = anchors.get(country)
  for (const width of [390, 1030]) {
    const transform = zoomIdentity.translate(width / 2 - x, 190 - y)
    const [home, away] = markers(leaders, transform, width, 400, width < 660)
    assert.equal(home.leader.id, 'us')
    assert.ok(away.x - home.x >= (width < 660 ? 36 : 54))
    assert.equal(home.x - home.dx, width / 2)
    assert.equal(away.x - away.dx, width / 2)
  }
})

test('preview uses a free part of the map and stays within the controls', () => {
  const pin = { x: 150, y: 289 }
  const other = { x: 340, y: 300 }
  const card = previewPosition(pin, [pin, other], 794, 688)
  assert.ok(card.top - 98 > other.y + 24 || card.top + 98 < other.y - 62)
  for (const point of [
    { x: 40, y: 70 },
    { x: 615, y: 410 },
  ]) {
    const { left, top } = previewPosition(point, [point], 660, 460)
    assert.ok(left >= 12 && left + 246 <= 660 - 78)
    assert.ok(top >= 174 && top + 98 <= 460 - 110)
  }
})
