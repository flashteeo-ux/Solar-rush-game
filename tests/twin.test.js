import test from 'node:test'
import assert from 'node:assert/strict'
import { Race, STEP } from '../src/race.js'
import { tracks } from '../src/course.js'
import { validReplay, atTime } from '../src/replay.js'
import { observe, remember, twinCount, twinRun, readTwin } from '../src/twin.js'

function drive(profile, g, x, boost = false) {
  while (!g.player.finish && g.time < 200) {
    const cmd = { steer: (x - g.player.x - 0.12 * g.player.vx) * 0.35, boost }
    observe(g, cmd)
    g.step(STEP, cmd)
  }
  assert.ok(g.player.finish)
  assert.equal(remember(profile, g), true)
  assert.equal(remember(profile, g), false)
}
test('A twin learns player line, adapts to subsequent runs, and simulates each hull', () => {
  const p = { twin: readTwin() }
  assert.equal(twinRun(p, 4), null)
  const g = new Race(4, undefined, true)
  drive(p, g, 5)
  const run = twinRun(p, 4)
  assert.ok(atTime(run.replay, 1).x > 3)
  assert.equal(twinCount(p, 4), 1)
  g.reset()
  drive(p, g, -5, true)
  const revised = twinRun(p, 4)
  assert.ok(Math.abs(atTime(revised.replay, 1).x) < 1.5)
  assert.equal(twinCount(p, 4), 2)
  const restored = { twin: readTwin(JSON.parse(JSON.stringify(p.twin))) }
  assert.deepEqual(twinRun(restored, 4), revised)
  for (const chassis of [0, 1, 2]) {
    const r = twinRun(restored, 4, chassis)
    assert.equal(r.splits.length, 3)
    assert.ok(validReplay(r.replay, r.time))
  }
  assert.notEqual(twinRun(p, 4, 1).time, twinRun(p, 4, 2).time)
})
test('Turbo preference changes behavior, incomplete races and other modes do not train', () => {
  const a = {},
    b = {}
  const g = new Race(0, undefined, true)
  observe(g, { boost: true })
  assert.equal(remember(a, g), false)
  g.reset()
  drive(a, g, 0)
  g.reset()
  drive(b, g, 0, true)
  assert.ok(atTime(twinRun(b, 0).replay, 1).s > atTime(twinRun(a, 0).replay, 1).s)
  for (const mode of ['online', 'custom', 'daily', 'chase', 'twin']) {
    g.reset()
    g[mode] = true
    observe(g, {})
    g.player.finish = 3
    assert.equal(remember(a, g), false)
    delete g[mode]
  }
  assert.equal(twinCount(a, 0), 1)
  assert.equal(twinCount(a, 4), 0)
})
test('Saved model size and validity are bounded by course geometry', () => {
  const table = tracks.map((t) => ({
    seed: t.seed,
    n: 1,
    data: 'A'.repeat(Math.ceil(t.length / 25) * 4)
  }))
  assert.ok(JSON.stringify(readTwin(table)).length < 110000)
  table[0].data += 'A'
  table[1].data = table[1].data.replace('A', '?')
  table[2].n = -1
  table[3].seed = Infinity
  assert.deepEqual(readTwin(table).slice(0, 4), [null, null, null, null])
  const p = {}
  drive(p, new Race(99), 0, true)
  assert.ok(twinRun(p, 99).time > 0)
})
