import { strict as assert } from 'node:assert'
import test from 'node:test'
import { STEP, lanes, clamp } from '../src/race.js'
import { makeChase, chaseStatus, chaseSummary } from '../src/chase.js'
import { tracks } from '../src/course.js'

function drive(g, expert = true) {
  while (!g.caught && !g.player.finish && g.time < 140) {
    const row = g.layout.find((r) => r.s > g.player.s - 6)
    const offset = (row ? lanes[row.lane] : 0) - g.player.x - 0.09 * g.player.vx
    g.step(STEP, expert ? { steer: clamp(offset * 0.5, -1, 1), boost: true } : {})
  }
}
for (const type of ['pursuit', 'relay']) {
  test(type + ' gives one outcome and resets timers, field and police', () => {
    const outcomes = []
    const game = makeChase(type, 0, (k) => {
      if (['caught', 'finish'].includes(k)) outcomes.push(k)
    })
    assert.equal(game.solo, true)
    const start = chaseStatus(game)
    assert.equal(game.field.length, type === 'pursuit' ? 3 : 1)
    drive(game, false)
    game.step(STEP)
    assert.deepEqual(outcomes, ['caught'])
    assert.equal(game.player.finish, 0)
    game.reset()
    assert.equal(chaseStatus(game), start)
    drive(game)
    game.step(STEP)
    assert.deepEqual(outcomes, ['caught', 'finish'])
    assert.match(chaseSummary(game), /3,60 km/)
  })
  test(type + ' can be won on all courses with precise steering and boost', () => {
    for (const [index, t] of tracks.entries()) {
      const game = makeChase(type, index)
      drive(game)
      assert.ok(game.player.finish, t.name)
    }
  })
}
test('Relay continues across track rollover with a bounded bonus on retry', () => {
  const last = makeChase('relay', tracks.length - 1)
  drive(last)
  const first = makeChase('relay', 0, undefined, last)
  const budget = first.remaining
  assert.equal(first.leg, 2)
  assert.equal(first.metres, last.track.length)
  assert.ok(budget < 17)
  first.step(STEP)
  first.reset()
  assert.equal(first.remaining, budget)
  drive(first)
  assert.ok(first.player.finish)
})
