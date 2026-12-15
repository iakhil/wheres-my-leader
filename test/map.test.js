import { test } from 'node:test'
import assert from 'node:assert/strict'
import { markers, anchors } from '../src/geography.js'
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
