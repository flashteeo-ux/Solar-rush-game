import test from 'node:test'
import assert from 'node:assert/strict'
import { matchingTracks } from '../src/atlas.js'
import { validateProfile } from '../src/profile.js'
import { ghostTime, validReplay, sampleReplay } from '../src/replay.js'
import { Race, STEP } from '../src/race.js'
import { ReviewClock } from '../src/reel.js'

test('Favorites are validated, deduplicated and independent of unlocked stars', () => {
  const p = validateProfile({ favorites: [2], favoriteTracks: [99, -1, 99, '4', 4, 200, null] })
  assert.deepEqual(p.favoriteTracks, [99, 4])
  assert.deepEqual(p.favorites, [2])
  const query = { search: '', world: -1, difficulty: -1, type: 'favorites' }
  assert.deepEqual(matchingTracks(query, p), [4, 99])
  assert.deepEqual(matchingTracks({ ...query, search: '  bEyOnd ' }, p), [99])
  assert.deepEqual(matchingTracks({ ...query, search: '#05' }, p), [4])
  assert.deepEqual(matchingTracks({ ...query, world: 11, difficulty: 3 }, p), [99])
  assert.deepEqual(matchingTracks({ ...query, world: 11, difficulty: 0 }, p), [])
  assert.deepEqual(validateProfile(JSON.parse(JSON.stringify(p))).favoriteTracks, p.favoriteTracks)
  assert.deepEqual(validateProfile({ favoriteTracks: '99' }).favoriteTracks, [])
})

test('Search on track number composes with stunts and incomplete objectives', () => {
  const p = validateProfile({})
  const query = { search: '100', world: 11, difficulty: 3, type: 'loop' }
  assert.deepEqual(matchingTracks(query, p), [99])
  assert.deepEqual(matchingTracks({ ...query, type: 'jump' }, p), [])
  p.stars[99] = 7
  assert.deepEqual(matchingTracks({ ...query, type: 'open' }, p), [])
})

test('Ghost delta uses first arrival, interpolates across samples and covers the finish', () => {
  const data = [0, 0, 80, 0, 80, 10, 180, 20]
  const at = (s) => ghostTime(data, s, 0.3, 24)
  assert.equal(at(0), 0)
  assert.equal(at(8), 1 / 12)
  assert.equal(at(13), 2.5 / 12)
  assert.equal(at(21), 0.275)
  assert.equal(at(24), 0.3)
  assert.equal(at(-1), null)
  assert.equal(ghostTime(null, 10, 1, 20), null)
})

test('A boosted Titan tape survives the maximum speed of a drift release', () => {
  const g = new Race(4, undefined, true)
  g.chassis = 2
  Object.assign(g.player, { v: 152, driftTime: 1.6, driftPower: 1 })
  for (let i = 0; i < 120; i++) {
    g.step(STEP)
    sampleReplay(g)
  }
  assert.ok(g.replay.some((s, i) => i >= 2 && i % 2 === 0 && s - g.replay[i - 2] > 125))
  assert.ok(validReplay(g.replay, g.time))
  assert.equal(validReplay([0, 0, 128, 0], 1 / 12), false)
  assert.equal(validReplay([0, 0, 90, 0], NaN), false)
})

test('Review speed changes, pause and bounded jumps keep a continuous recording position', () => {
  const clock = new ReviewClock(30000, 1000)
  clock.cycle(2000)
  assert.equal(clock.position(2500), 2000)
  clock.toggle(2500)
  clock.cycle(4500)
  assert.equal(clock.position(6000), 2000)
  clock.seek(-100, 6200)
  assert.equal(clock.position(6250), 0)
  clock.toggle(7000)
  assert.equal(clock.position(8000), 250)
  clock.seek(60000, 8100)
  assert.equal(clock.position(8100), 30000)
})
