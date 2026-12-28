import { trainingMedal } from '../src/practice-medals.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { tracks } from '../src/course.js'
import { STEP, layoutFor, lanes } from '../src/race.js'
import { ghostTime, sampleReplay } from '../src/replay.js'
import { PracticeRace, trainingPath, section, scoreTraining, readTraining } from '../src/practice.js'
import { validateProfile, record } from '../src/profile.js'
import { logFinish } from '../src/progress.js'
import { capture, playback, markHighlight } from '../src/reel.js'

test('All courses divide into four consecutive timed flying starts, including loops', () => {
  const keys = new Set()
  for (const [i, track] of tracks.entries()) {
    let endpoint = 0
    const layout = []
    for (let n = 1; n <= 4; n++) {
      const events = []
      const g = new PracticeRace(i, n, (name) => events.push(name))
      const { start, end, key } = g.practice
      keys.add(key)
      assert.equal(start, endpoint)
      assert.equal(g.player.s, start)
      assert.equal(g.player.v, 90)
      assert.equal(g.energy, 65)
      assert.equal(g.enemies.length, 0)
      assert.ok(g.layout.every((e) => e.s >= start && e.s < end))
      layout.push(...g.layout.map((e) => e.s))
      const path = trainingPath(g)
      assert.equal(path(start), g.player.x)
      for (const e of g.layout) assert.equal(path(e.s), lanes[e.lane])
      const initialX = g.player.x
      while (!g.player.finish && g.time < 90) {
        g.step(STEP)
        sampleReplay(g)
      }
      assert.ok(g.player.s >= end && g.player.s < end + 2, i + ' ' + n)
      assert.ok(g.player.finish <= g.time && g.player.finish > g.time - STEP)
      assert.equal(events.filter((e) => e === 'finish').length, 1)
      assert.ok(!events.includes('split'))
      assert.equal(ghostTime(g.replay, start, g.player.finish, end), 0)
      assert.equal(ghostTime(g.replay, end, g.player.finish, end), g.player.finish)
      g.reset()
      assert.equal(g.player.x, initialX)
      assert.equal(g.player.s, start)
      assert.equal(g.hits, 0)
      assert.ok(g.layout.every((e) => !e.used && !e.hit))
      endpoint = end
    }
    assert.equal(endpoint, track.length)
    assert.deepEqual(
      layout,
      layoutFor(i).map((e) => e.s)
    )
  }
  assert.equal(keys.size, 400)
  assert.throws(() => section(0, 0), RangeError)
  assert.throws(() => section(tracks.length, 1), RangeError)
})
test('Only fastest session ghost and persistent training time change', () => {
  const profile = validateProfile({ training: { 0: -1, 1: 9000, 2: '8', 3: 1.2, 400: 99 } })
  assert.deepEqual(profile.training, { 1: 9000 })
  assert.deepEqual(readTraining(null), {})
  const g = new PracticeRace(0, 2, () => {})
  assert.equal(scoreTraining(g, profile.training), null)
  g.player.finish = 10
  const first = g.replay
  assert.equal(scoreTraining(g, profile.training).best, false)
  g.reset()
  g.player.finish = 11
  scoreTraining(g, profile.training)
  assert.equal(g.practice.ghost.replay, first)
  g.reset()
  g.player.finish = 8.6
  assert.equal(scoreTraining(g, profile.training).best, true)
  assert.equal(g.practice.ghost.replay, g.replay)
  assert.deepEqual(validateProfile(profile).training, { 1: 8600 })
  const old = JSON.stringify(profile)
  g.splitTimes = [2, 4, 6]
  assert.equal(record(profile, g).saved, false)
  assert.equal(logFinish(profile, g), '')
  assert.equal(JSON.stringify(profile), old)
})
test('Replay marks key moments only, bounds duplicate cues and interpolates motion', () => {
  const g = new PracticeRace(0, 1, () => {})
  g.highlights = []
  g.reel = []
  g.fullReel = true
  capture(g)
  g.time = 1
  g.energy = 30
  g.player.v = 110
  capture(g)
  markHighlight(g, 'driftBoost', 72)
  markHighlight(g, 'driftBoost', 72)
  markHighlight(g, 'boost')
  markHighlight(g, 'split', 2)
  assert.deepEqual(g.highlights, [
    { time: 1, label: 'Drift-Boost · 72 %' },
    { time: 1, label: 'Sektor 3' }
  ])
  assert.equal(playback(g, 0.5).player.v, 100)
  assert.equal(playback(g, 0.5).energy, 65)
  assert.equal(playback(g, 1).energy, 30)
  for (let i = 2; i < 200; i++) {
    g.time = i
    markHighlight(g, 'pad')
  }
  markHighlight(g, 'finish')
  assert.equal(g.highlights.length, 91)
  assert.equal(g.highlights.at(-1).label, 'Ziel')
})
test('Every sector has three inclusive medal thresholds and a next goal', () => {
  for (let i = 0; i < 400; i++) {
    const bronze = trainingMedal(i).target
    const silver = trainingMedal(i, bronze).target
    const gold = trainingMedal(i, silver).target
    assert.ok(0 < gold && gold < silver && silver < bronze)
    assert.equal(trainingMedal(i, bronze + 1).name, '')
    assert.equal(trainingMedal(i, bronze).name, 'Bronze')
    assert.equal(trainingMedal(i, silver).name, 'Silber')
    assert.equal(trainingMedal(i, gold).name, 'Gold')
  }
})
