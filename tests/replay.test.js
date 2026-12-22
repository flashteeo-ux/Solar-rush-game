import test from 'node:test'
import assert from 'node:assert/strict'
import { atTime, validReplay, sampleReplay } from '../src/replay.js'
import { Race, STEP } from '../src/race.js'
import { record, loadProfile, getRecord } from '../src/profile.js'

test('Time trial record roundtrip preserves a sampled ghost, including a collision', (t) => {
  const prev = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  let value
  Object.defineProperty(globalThis, 'localStorage', {
    value: { getItem: () => value, setItem: (_, s) => (value = s) },
    configurable: true
  })
  t.after(() =>
    prev ? Object.defineProperty(globalThis, 'localStorage', prev) : delete globalThis.localStorage
  )
  const profile = loadProfile()
  profile.index = 0
  profile.solo = true
  const game = new Race(
    0,
    (kind) => {
      if (kind === 'finish') record(profile, game)
    },
    true
  )
  const samples = []
  for (let i = 0; i < 12000 && !game.player.finish; i++) {
    game.step(STEP, { steer: Math.sin(i / 95), boost: i % 170 > 33 })
    sampleReplay(game)
    samples.push([game.time, game.player.s, game.player.x])
  }
  assert.ok(game.hits > 0)
  const saved = getRecord(loadProfile())
  assert.ok(validReplay(saved.replay, saved.time))
  for (const [time, s, x] of samples.slice(0, -11)) {
    const ghost = atTime(saved.replay, time)
    assert.ok(Math.abs(ghost.x - x) < 0.8)
    assert.ok(Math.abs(ghost.s - s) < 2)
  }
  assert.equal(atTime(saved.replay, saved.time + 1), null)
  assert.equal(atTime(saved.replay, -1), null)
  game.reset()
  assert.deepEqual(game.replay, [0, 0])
})

test('Corrupt and oversized ghosts are rejected', () => {
  for (const data of [
    null,
    'hello',
    [],
    [1, 1],
    [0, 0, 1, NaN],
    [0, 0, 125, 999],
    [0, 0, 9999, 0],
    Array(12002).fill(0)
  ]) {
    assert.equal(validReplay(data, 0.1), false)
  }
})
