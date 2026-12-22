import test from 'node:test'
import { strict as assert } from 'node:assert'
import { flightPath } from '../src/flight.js'
import { makeCourse, tracks } from '../src/course.js'

test('Every loop inverts, every jump clears the deck and each exit rejoins the intact road', () => {
  for (const [id, track] of tracks.entries()) {
    const { course, ground } = flightPath(makeCourse(id), track)
    for (const { type, s, length } of track.stunts) {
      const top = course(s + length / 2)
      const entry = course(s)
      const exit = course(s + length)
      if (type === 'loop') {
        assert.equal(top.loop, true)
        assert.ok(Math.abs(top.pitch - Math.PI) < 1e-9)
        assert.ok(Math.abs(top.y - entry.y - length / Math.PI) < 0.001)
        assert.ok(Math.abs(entry.z - exit.z) < 1e-9)
        assert.ok(Math.abs(entry.x - exit.x) > 23)
      } else {
        assert.ok(top.jump && top.air > 9)
        assert.equal(exit.air, 0)
      }
      for (let u = s - 1; u <= s + length + 1; u += 0.5) {
        const p = course(u)
        const q = course(u + 0.001)
        const ds = Math.hypot(q.x - p.x, q.y + q.air - p.y - p.air, q.z - p.z)
        assert.ok(ds > 0.00099 && ds < 0.0012, track.name)
        assert.ok(Math.abs(Math.sin(q.flightPitch - p.flightPitch)) < 0.001)
        assert.ok(Math.abs(ground(-p.z).x - p.x) < 16)
      }
    }
  }
})
