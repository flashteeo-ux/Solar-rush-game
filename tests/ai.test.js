import test from 'node:test'
import { strict as assert } from 'node:assert'
import { Race, lanes, clamp, STEP } from '../src/race.js'
import { rivalNames, readLearning, train, learn } from '../src/ai.js'
import { tracks } from '../src/course.js'

function play(g) {
  while (!g.player.finish && g.time < 150) {
    const p = g.player
    const row = g.layout.find((r) => r.s > p.s - 6)
    const desired = (row ? lanes[row.lane] : 0) - p.x - p.vx * 0.09
    g.step(STEP, { steer: clamp(desired * 0.5, -1, 1), boost: true })
  }
  assert.ok(g.player.finish)
  return g
}

test('Fourteen pilots start with distinct positions and deterministic names', () => {
  const race = new Race(0)
  assert.equal(race.field.length, 14)
  assert.equal(new Set(rivalNames).size, 13)
  assert.deepEqual(
    race.enemies.map((r) => r.name),
    rivalNames
  )
  for (const [i, a] of race.field.entries())
    for (const b of race.field.slice(i + 1))
      assert.ok(Math.abs(a.x - b.x) > 4.85 || Math.abs(a.s - b.s) > 6.6)
})

test('A complete race teaches lane and turbo choices, stored once per race', () => {
  const saved = readLearning()
  const g = new Race(0)
  learn(g, saved)
  assert.equal(saved[0], null)
  play(g)
  learn(g, saved)
  learn(g, saved)
  assert.equal(saved[0].races, 1)
  assert.equal(saved[1], null)
  assert.ok(saved[0].rows.some((row) => row.slice(0, 3).some((v) => v > 0)))
  assert.ok(saved[0].rows.some((row) => row[3] > 0))
  assert.ok(saved[0].rows.every((row) => row.every((v) => Number.isFinite(v) && Math.abs(v) <= 1)))
  const restore = readLearning(JSON.parse(JSON.stringify(saved)))
  assert.deepEqual(restore, saved)
  g.reset()
  train(g, restore)
  assert.equal(g.trainingLevel, 1)
  assert.deepEqual(g.policy, saved[0].rows)
  const copy = new Race(0)
  train(copy, saved)
  assert.deepEqual(play(g).enemies, play(copy).enemies)
})

test('With the same player inputs, the trained field gains ground on all four terrains', () => {
  for (let v = 0; v < 4; v++) {
    const memory = readLearning()
    const speeds = []
    for (let i = 0; i < 6; i++) {
      const race = new Race(v)
      train(race, memory)
      play(race)
      learn(race, memory)
      speeds.push(
        race.enemies.reduce(
          (total, e) => total + Math.min(race.track.length, e.s) / (e.finish || race.time),
          0
        ) / race.enemies.length
      )
    }
    assert.ok(speeds[5] > speeds[0], tracks[v].name + ' mean rival speed in m/s: ' + speeds)
  }
})

test('Solo timing is independent of visible network rivals, learning and draft', () => {
  const memory = readLearning()
  learn(play(new Race(0)), memory)
  const g = new Race(0, undefined, true)
  g.online = true
  const peer = { s: 10, x: 0, v: 0 }
  g.enemies.push(peer)
  g.field.push(peer)
  train(g, memory)
  assert.equal(g.trainingLevel, 0)
  play(g)
  learn(g, memory)
  assert.equal(memory[0].races, 1)
  assert.deepEqual(peer, { s: 10, x: 0, v: 0 })
  assert.deepEqual(g.player, play(new Race(0, undefined, true)).player)
})

test('Invalid local learning data is bounded by track and seed', () => {
  const saved = readLearning([
    { seed: tracks[0].seed, races: 42, rows: [[NaN, 3, -10, -1], null] },
    { seed: tracks[1].seed + 1, races: 3, rows: [[0, 1, 0, 0]] }
  ])
  assert.deepEqual(saved[0].rows, [
    [0, 1, -1, 0],
    [0, 0, 0, 0]
  ])
  assert.equal(saved[1], null)
  const g = new Race(0)
  train(g, saved)
  assert.equal(g.trainingLevel, 10)
  play(g)
  learn(g, saved)
  assert.equal(saved[0].races, 43)
  assert.equal(saved[0].rows.length, g.layout.length)
})
