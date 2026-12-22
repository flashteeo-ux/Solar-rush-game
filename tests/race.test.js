import test from 'node:test'
import assert from 'node:assert/strict'
import { tracks, makeCourse } from '../src/course.js'
import { Race, STEP, lanes, layoutFor } from '../src/race.js'

function start(variant = 0, solo = true) {
  const events = []
  const race = new Race(variant, (type, detail) => events.push({ type, detail }), solo)
  const count = (type) => events.filter((e) => e.type === type).length
  return { race, events, count }
}

for (const [variant, track] of tracks.entries()) {
  test(track.name + ' / analytic slopes match the road, including camera lookahead', () => {
    const course = makeCourse(variant)
    const h = 1e-4
    for (let s = -60; s <= track.length + 650; s += 3) {
      const before = course(s - h),
        after = course(s + h),
        point = course(s)
      for (const axis of ['x', 'y']) {
        const slope = (after[axis] - before[axis]) / (2 * h)
        assert.ok(Math.abs(slope - point['d' + axis]) < 1e-6, axis + ' at s=' + s)
      }
    }
  })

  test(track.name + ' / encounters are ordered, reproducible and leave an open lane', () => {
    const layout = layoutFor(variant)
    assert.deepEqual(layout, layoutFor(variant))
    assert.ok(layout.some((e) => e.pad))
    assert.ok(layout.some((e) => e.walls.length))
    let last = 0
    for (const { s, lane, walls } of layout) {
      assert.ok(s > last && s < track.length)
      assert.ok(Number.isFinite(lanes[lane]))
      assert.ok(walls.every((wall) => Number.isFinite(lanes[wall])))
      assert.equal(new Set(walls).size, walls.length)
      assert.ok(!walls.includes(lane))
      last = s
    }
  })

  for (const solo of [false, true]) {
    test(
      track.name + (solo ? ' / time trial' : ' / rivals') + ' / complete race and freeze after finish',
      () => {
        const { race, events, count } = start(variant, solo)
        assert.equal(race.enemies.length === 0, solo)
        // Follow each opening at fixed simulation steps, independent of render FPS.
        const limit = Math.ceil(track.length / (10 * STEP))
        for (let i = 0; !race.player.finish && i < limit; i++) {
          const p = race.player
          const next = race.layout.find((e) => e.s > p.s)
          const before = p.s
          race.step(STEP, { steer: ((next ? lanes[next.lane] : 0) - p.x) / 3, boost: true })
          assert.ok(p.s >= before && p.v >= 0 && Number.isFinite(p.x))
          assert.ok(race.energy >= 0 && race.energy <= 100)
          assert.ok(race.position >= 1 && race.position <= race.enemies.length + 1)
        }
        const p = race.player
        assert.ok(p.s >= track.length, 'simulation exceeded the watchdog')
        assert.ok(p.finish > race.time - STEP && p.finish <= race.time)
        const ahead = race.enemies.filter((other) => other.finish && other.finish < p.finish)
        assert.equal(race.position, 1 + ahead.length)
        assert.deepEqual(
          events.filter((e) => e.type === 'split').map((e) => e.detail),
          [0, 1, 2]
        )
        const times = [0, ...race.splitTimes, p.finish]
        assert.ok(times.slice(1).every((value, i) => value > times[i]))
        assert.equal(race.pads, count('pad'))
        assert.equal(race.hits, count('hit'))
        assert.equal(count('finish'), 1)
        const final = JSON.stringify({ race, events })
        race.step(STEP, { steer: 1, boost: true })
        assert.equal(JSON.stringify({ race, events }), final)
      }
    )
  }
}

test('Turbo consumes stored power, braking overrides it, and releasing it recharges', () => {
  const { race, count } = start()
  const normal = new Race(0, undefined, true)
  const energy = race.energy
  for (let i = 0; i < 12; i++) {
    race.step(STEP, { boost: true })
    normal.step(STEP)
  }
  assert.ok(race.player.v > normal.player.v)
  assert.ok(race.energy < energy)
  assert.equal(count('boost'), 1)
  const spent = race.energy
  race.step(STEP, { boost: true, brake: true })
  assert.equal(race.player.boost, false)
  race.step(STEP)
  assert.ok(race.energy > spent)
})

test('A single pad grants one charge and temporarily powers boost without draining the battery', () => {
  const { race, count } = start()
  const pad = race.layout.find((e) => e.pad)
  Object.assign(race.player, { x: lanes[pad.lane], s: pad.s })
  race.energy = 0
  race.step(STEP)
  const charge = race.energy
  assert.ok(charge > 0)
  race.step(STEP, { boost: true })
  assert.ok(race.player.boost)
  assert.ok(race.energy >= charge)
  assert.equal(count('pad'), 1)
  assert.equal(race.pads, 1)
})

test('Facing a barrier costs speed once and briefly protects against repeat collisions', () => {
  const { race, count } = start()
  const wall = race.layout.find((e) => e.walls.length)
  const p = race.player
  Object.assign(p, { x: lanes[wall.walls[0]], s: wall.s, v: 70 })
  race.step(STEP)
  assert.ok(p.v < 70 && p.impact > 0 && p.immune > 0)
  assert.equal(count('hit'), 1)
  race.step(STEP, { boost: true })
  assert.equal(p.boost, false)
  assert.equal(count('hit'), 1)
})

test('Reset clears used pads and damage and restores the exact same starting grid', () => {
  const { race } = start(0, false)
  const original = JSON.stringify(race)
  const pad = race.layout.find((e) => e.pad)
  Object.assign(race.player, { x: lanes[pad.lane], s: pad.s })
  race.step(STEP)
  race.hit(0.5, 1, 'test')
  assert.ok(race.pads && race.hits)
  race.reset()
  assert.equal(JSON.stringify(race), original)
})

test('Steering saturates at full lock and a rail strike pushes the ship back inward', () => {
  for (const sign of [-1, 1]) {
    const { race, count } = start()
    const twin = new Race(0, undefined, true)
    for (let i = 0; i < 2 / STEP && !race.hits; i++) {
      race.step(STEP, { steer: sign })
      twin.step(STEP, { steer: 3 * sign })
    }
    assert.equal(count('hit'), 1)
    assert.ok(sign * race.player.x > 0)
    assert.ok(sign * race.player.vx < 0)
    assert.deepEqual(race.player, twin.player)
  }
})

test('An identical control sequence reproduces rival behavior and race events after restart', () => {
  const { race, events } = start(0, false)
  function replay() {
    events.length = 0
    for (let i = 0; i < 8 / STEP; i++) {
      race.step(STEP, { steer: Math.sin(3 * i * STEP), boost: i % 100 < 60 })
    }
    return structuredClone({ enemies: race.enemies, player: race.player, events })
  }
  const initial = replay()
  race.reset()
  assert.deepEqual(replay(), initial)
})
