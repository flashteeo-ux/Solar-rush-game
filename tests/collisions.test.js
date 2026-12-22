import test from 'node:test'
import assert from 'node:assert/strict'
import { tracks } from '../src/course.js'
import { Race, STEP, lanes } from '../src/race.js'

for (const [variant, track] of tracks.entries()) {
  test(track.name + ' / full-speed passes detect walls, pads and gaps on every lane', () => {
    const hits = []
    const race = new Race(
      variant,
      (type, detail) => {
        if (type === 'hit') hits.push(detail)
      },
      true
    )
    for (const row of race.layout) {
      for (const [lane, x] of lanes.entries()) {
        race.reset()
        hits.length = 0
        const p = race.player
        Object.assign(p, { x, s: row.s - 12, v: 129 })
        const label = 'Row ' + row.s + ', lane ' + lane
        for (let i = 0; i < 1 / STEP && p.s < row.s + 11; i++) {
          race.step(STEP, { boost: true })
        }
        assert.ok(p.s >= row.s + 11, label + ' must be traversable')
        const blocked = row.walls.includes(lane)
        assert.deepEqual(hits, blocked ? ['Barriere'] : [], label)
        assert.equal(race.hits, hits.length, label)
        assert.equal(race.pads, Number(row.pad && row.lane === lane), label)
      }
    }
  })
}

for (const side of [-1, 1]) {
  test((side < 0 ? 'Left' : 'Right') + ' rail / bounce, cooldown, recovery and second contact', () => {
    const hits = []
    const race = new Race(
      0,
      (type, detail) => {
        if (type === 'hit') hits.push(detail)
      },
      true
    )
    // Isolate the rails from oncoming turns, pickups and other impacts.
    race.course = () => ({ x: 0, y: 0, dx: 0, dy: 0 })
    race.layout = []
    const p = race.player
    Object.assign(p, { x: side * 8.89, vx: side * 10, v: 80 })
    race.step(STEP)
    assert.ok(p.vx * side < 0 && p.v < 80)
    assert.ok(p.immune > p.impact && p.impact > 0)
    assert.deepEqual(hits, ['Bande'])
    const charge = race.energy
    for (let i = 0; i < 0.15 / STEP; i++) {
      race.step(STEP, { steer: side, boost: true })
      assert.ok(Math.abs(p.x) < 9)
      assert.equal(p.boost, false)
    }
    assert.ok(race.energy >= charge)
    for (let i = 0; i < 2 / STEP && p.immune > 0; i++) {
      race.step(STEP, { steer: -p.x / 8, boost: true })
    }
    assert.equal(p.immune, 0)
    assert.equal(p.impact, 0)
    assert.ok(p.boost && p.v > 80 && Math.abs(p.x) < 3)
    assert.equal(race.hits, 1)
    for (let i = 0; i < 1 / STEP && race.hits === 1; i++) race.step(STEP, { steer: side })
    assert.deepEqual(hits, ['Bande', 'Bande'])
    assert.equal(race.hits, 2)
  })
}
