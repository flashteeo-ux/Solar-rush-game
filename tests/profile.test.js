import test from 'node:test'
import assert from 'node:assert/strict'
import { formatTime, getRecord, loadProfile, record, save, unlocked } from '../src/profile.js'

function storage(t, data = null) {
  let raw = JSON.stringify(data)
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const store = {
    getItem() {
      return raw
    },
    setItem(key, value) {
      raw = value
    }
  }
  Object.defineProperty(globalThis, 'localStorage', { value: store, configurable: true })
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous)
    else delete globalThis.localStorage
  })
  return store
}

const run = (time, solo = false, position = 1) => ({
  variant: 1,
  solo,
  position,
  player: { finish: time },
  splitTimes: [10, 20, 30]
})

test('solo and race bests persist separately, with one paint award per podium track', (t) => {
  storage(t)
  const p = loadProfile()
  p.index = 1
  const solo = run(38, true)
  assert.deepEqual(record(p, solo), { best: true, previous: undefined, prize: false, saved: true })
  solo.splitTimes.fill(0)
  assert.equal(getRecord(p), null)
  assert.equal(unlocked(p, 3), false)
  assert.equal(record(p, run(41, false, 4)).prize, false)
  assert.deepEqual(record(p, run(43, false, 3)), { best: false, previous: 41, prize: true, saved: true })
  assert.equal(unlocked(p, 3), true)
  assert.deepEqual(record(p, run(40)), { best: true, previous: 41, prize: false, saved: true })
  p.paint = 3
  p.solo = true
  assert.ok(save(p))
  const restored = loadProfile()
  assert.deepEqual(getRecord(restored), { time: 38, splits: [10, 20, 30] })
  assert.equal(restored.paint, 3)
  assert.equal(restored.places[1], 1)
  restored.solo = false
  assert.equal(getRecord(restored).time, 40)
  assert.equal(getRecord(restored, 0), null)
})

test('legacy data and corrupt slots are recovered independently', (t) => {
  const valid = { time: 39, splits: [9, 18, 29] }
  const store = storage(t, {
    records: [valid, { time: '23', splits: [1, 2, 3] }, { time: 30, splits: [4, 12, 11] }],
    places: [4, -1, 1],
    paint: 3,
    index: 500,
    sound: false,
    music: 'off',
    quality: -7
  })
  const p = loadProfile()
  assert.deepEqual(p.records, [valid, ...Array(99).fill(null)])
  assert.deepEqual(p.soloRecords, Array(100).fill(null))
  assert.deepEqual(p.places, [4, 0, 1, ...Array(97).fill(0)])
  assert.deepEqual([p.paint, p.index, p.sound, p.music, p.quality], [0, 0, false, true, 0])
  store.setItem('', '{')
  assert.equal(getRecord(loadProfile()), null)
})

test('incomplete runs give no rewards and blocked storage keeps the session playable', (t) => {
  const store = storage(t)
  store.getItem = store.setItem = () => {
    throw Error('storage disabled')
  }
  const p = loadProfile()
  assert.equal(record(p, run(0)).best, false)
  assert.equal(unlocked(p, 3), false)
  assert.deepEqual(record(p, run(38)), { best: true, previous: undefined, prize: true, saved: false })
  assert.equal(getRecord(p, 1).time, 38)
  assert.equal(unlocked(p, 3), true)
})

test('race clock displays milliseconds and rolls over at the minute', () => {
  assert.equal(formatTime(59.9996), '01:00,000')
  assert.equal(formatTime(0.007), '00:00,007')
  assert.equal(formatTime(null), '––:––,–––')
})

test('last driven track is independent of menu selection and rejects malformed imports', (t) => {
  for (const lastTrack of [0, 99, -1, 100, 3.5, '4', {}, null]) {
    storage(t, { index: 5, lastTrack })
    const p = loadProfile()
    assert.equal(p.index, 5)
    assert.equal(p.lastTrack, lastTrack === 0 || lastTrack === 99 ? lastTrack : null)
  }
})
