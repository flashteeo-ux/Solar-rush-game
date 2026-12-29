import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, PerspectiveCamera } from 'three'
import { vectorWorld } from '../src/vector.js'
import { flightPath } from '../src/flight.js'
import { Race } from '../src/race.js'
import { tracks } from '../src/course.js'

function render() {
  let data
  const draw = vectorWorld(
    {
      render(scene) {
        const geo = scene.children[0].geometry
        const { array } = geo.getAttribute('position').data
        const size = geo.drawRange.count * 6
        assert.ok(size > 0 && size <= array.length)
        data = array.slice(0, size)
      }
    },
    [],
    new Group()
  )
  const camera = new PerspectiveCamera()
  return (race, course, s) => {
    draw(race, { s }, course, camera, 1)
    return data
  }
}
test('Streamed track matches a cold build on every course, including rewind, loop and distance thresholds', () => {
  const cached = render(),
    cold = render()
  for (let i = 0; i < tracks.length; i++) {
    const g = new Race(i)
    g.cockpit = true
    g.enemies = []
    const { course } = flightPath(g.course, g.track)
    const at = g.track.stunts?.find((e) => e.type === 'loop')?.s ?? 120
    for (const s of [
      at,
      at + 0.1,
      at + 4.99,
      at + 5,
      at + 11.75,
      at + 391,
      g.track.length - 45,
      at - 1
    ]) {
      const a = cached(g, course, s)
      const b = cold(g, (m) => course(m), s)
      assert.ok(Buffer.from(a.buffer).equals(Buffer.from(b.buffer)), g.track.name + ' ' + s)
    }
  }
})
test('Nearby frames reuse geometry without freezing interactive pads', () => {
  const g = new Race(0)
  g.cockpit = true
  g.enemies = []
  g.track = { ...g.track, stunts: [] }
  g.layout = [{ s: 180, lane: 1, pad: true, walls: [] }]
  const { course } = flightPath(g.course, g.track)
  const draw = render()
  let calls = 0
  const measure = (s) => {
    calls++
    return course(s)
  }
  const before = draw(g, measure, 120.25)
  const initial = calls
  calls = 0
  const after = draw(g, measure, 120.35)
  assert.ok(calls < initial / 3)
  assert.deepEqual(before, after)
  g.layout[0].pad = false
  assert.ok(draw(g, measure, 120.35).length < after.length)
})
