import test from 'node:test'
import assert from 'node:assert/strict'
import { tracks, worlds, makeCourse } from '../src/course.js'
import { challengesFor, objectiveMet } from '../src/challenges.js'
import { dailyRace } from '../src/daily.js'
import { Race, STEP, lanes } from '../src/race.js'

function fly(g) {
  while (!g.player.finish && g.time < 110) {
    const p = g.player
    const target = g.layout.find((e) => e.s > p.s - 6)
    g.step(STEP, { steer: ((target ? lanes[target.lane] : 0) - p.x - 0.09 * p.vx) * 0.5, boost: true })
  }
  assert.ok(g.player.finish > 0)
}

function checkFlight(g) {
  let end = 0
  for (const a of g.track.stunts) {
    assert.ok(a.s - end >= 180 && a.length > 0)
    end = a.s + a.length
    assert.ok(end <= g.track.length - 180)
    const zone = g.layout.filter((e) => e.s >= a.s - 50 && e.s <= end + 60)
    if (a.type === 'loop') {
      assert.equal(zone.length, 2)
      assert.ok(zone.every((e) => e.pad && e.walls.length === 0 && e.lane === 1))
    } else {
      assert.equal(a.type, 'jump')
      assert.equal(zone.length, 0)
    }
    for (let s = a.s - 60; s <= end + 60; s += 5) {
      assert.deepEqual(g.course(s), { x: 0, y: 1.6, dx: 0, dy: 0 })
    }
  }
}
test('100 unique tracks keep acceleration continuous and ramps free of barriers', () => {
  assert.equal(tracks.length, 100)
  assert.equal(worlds.length, 12)
  assert.ok(tracks.every((t) => Number.isInteger(t.world) && worlds[t.world]))
  assert.equal(new Set(tracks.map((t) => worlds[t.world])).size, 12)
  const goals = tracks.map((_, i) =>
    challengesFor(i)
      .map((c) => c.text)
      .sort()
      .join('|')
  )
  assert.equal(new Set(goals).size, tracks.length)
  assert.equal(new Set(tracks.map((t) => t.seed)).size, tracks.length)
  assert.equal(new Set(tracks.map((t) => t.name)).size, tracks.length)
  for (const [i, t] of tracks.entries()) {
    assert.ok([0, 1, 2, 3].includes(t.theme))
    assert.ok([0, 1, 2, 3].includes(t.difficulty))
    if (i < 4) continue
    assert.ok(t.stunts.length > 0)
    checkFlight(new Race(i, undefined, true))
    const c = makeCourse(i)
    for (let s = 0; s < t.length; s += 2) {
      const { dx, dy } = c(s)
      assert.ok(Math.abs(dx) < 0.6 && Math.abs(dy) < 0.17, t.name)
      assert.ok(Math.abs(c(s + 1).dx - dx) < 0.015, t.name)
    }
  }
})
test('Every star is earnable by following an unobstructed line with the stock hull', () => {
  for (const [i, t] of tracks.entries()) {
    const tasks = challengesFor(i)
    assert.equal(new Set(tasks.map((task) => task.text)).size, 3)
    const g = new Race(i, undefined, true)
    assert.ok(tasks.every((task) => !task.test(g)))
    fly(g)
    assert.ok(objectiveMet(g))
    for (const task of tasks) assert.ok(task.test(g), t.name + ' / ' + task.text)
  }
})
test('A missed pad interrupts a streak and missing a loop pad costs its star', () => {
  const g = new Race(4, undefined, true)
  fly(g)
  const [loop, , streak] = challengesFor(4)
  const pads = g.layout.filter((e) => e.pad)
  const middle = pads[Math.floor(pads.length / 2)]
  middle.used = false
  assert.ok(!streak.test(g))
  assert.ok(loop.test(g))
  pads.find((e) => e.s > g.track.stunts[0].s).used = false
  assert.ok(!loop.test(g))
})
test('A complete UTC rotation offers all original courses with intact jumps and attainable gold', () => {
  const seen = new Set()
  for (let i = 0; i < 24; i++) {
    const g = dailyRace(undefined, Date.UTC(2026, 0, 1 + i))
    seen.add(g.variant)
    checkFlight(g)
    fly(g)
    assert.ok(g.player.finish <= 22)
  }
  assert.equal(seen.size, 24)
})
