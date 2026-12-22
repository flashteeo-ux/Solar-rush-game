import test from 'node:test'
import assert from 'node:assert/strict'
import { Race, STEP, lanes, clamp } from '../src/race.js'
import { modeStatus, modeResult, teamScore, advanceMode } from '../src/modes.js'
import { readLearning, learn, train } from '../src/ai.js'

function create(rule, events = []) {
  const g = new Race(4, (name, value) => events.push([name, value]))
  g.rule = rule
  g.reset()
  return g
}
function complete(g, steer = true) {
  while (!g.knockedOut && !g.player.finish && g.time < 80) {
    const p = g.player
    const r = g.layout.find((r) => r.s > p.s - 6)
    g.step(STEP, {
      steer: steer ? clamp(((r ? lanes[r.lane] : 0) - p.x - 0.09 * p.vx) * 0.5, -1, 1) : 0,
      boost: true
    })
  }
  assert.ok(g.knockedOut || g.player.finish)
  return g
}

test('Seven pilots on each team and 105 points per race', () => {
  const g = create('team')
  assert.equal(g.field.filter((r) => r.team === 0).length, 7)
  assert.equal(g.field.filter((r) => r.team === 1).length, 7)
  assert.match(modeStatus(g), /Gold .*Cyan/)
  complete(g)
  const [gold, cyan] = teamScore(g)
  assert.equal(gold + cyan, 105)
  assert.equal(g.modeWon, gold > cyan)
  assert.ok(g.modeWon)
  assert.match(modeResult(g), /Teamsieg/)
  g.reset()
  complete(g, false)
  assert.ok(!g.modeWon)
  assert.match(modeResult(g), /Niederlage/)
})

test('Elimination drops two at each gate, leaving a final duel', () => {
  const events = []
  const g = complete(create('elimination', events))
  assert.deepEqual(
    events.filter(([type]) => type === 'cut').map(([, n]) => n),
    [12, 10, 8, 6, 4, 2]
  )
  assert.equal(g.enemies.length, 1)
  assert.equal(modeStatus(g), 'Finalduell')
  assert.equal(g.position, 1)
  assert.ok(g.modeWon)
  assert.equal(events.at(-1)[0], 'finish')
  assert.equal(g.knockedOut, false)
})

test('Knockout is terminal and emits no false finish, restart restores all pilots', () => {
  const events = []
  const g = complete(create('elimination', events), false)
  assert.ok(g.knockedOut)
  assert.ok(!g.player.finish)
  assert.ok(g.position >= 3 && g.position <= 14)
  assert.equal(events.at(-1)[0], 'knockout')
  assert.match(modeResult(g), /Ausgeschieden/)
  const t = g.time
  g.step(STEP)
  assert.equal(g.time, t)
  assert.equal(events.filter(([e]) => e === 'knockout').length, 1)
  g.reset()
  assert.equal(g.cuts, 0)
  assert.equal(g.knockedOut, false)
  assert.equal(g.enemies.length, 13)
})

test('Learning Apex can be beaten and remembers complete attempts', () => {
  const g = create('boss')
  const memory = readLearning()
  assert.equal(g.field.length, 2)
  assert.equal(g.enemies[0].name, 'Apex')
  assert.match(modeStatus(g), /Apex/)
  complete(g)
  assert.ok(g.modeWon)
  assert.ok(g.drifts > 0)
  learn(g, memory)
  g.reset()
  train(g, memory)
  assert.equal(g.trainingLevel, 1)
  assert.ok(g.policy.some((row) => row.some(Boolean)))
  complete(g, false)
  assert.ok(!g.modeWon)
})

test('Curved slides require clean release, cannot be farmed or overfill battery', () => {
  const events = []
  const g = create('boss', events)
  Object.assign(g.player, { v: 110, vx: 16 })
  const slide = () => {
    for (let i = 0; i < 28; i++) advanceMode(g, STEP, 1, false, 0.01)
  }
  const release = () => advanceMode(g, STEP, 0, false, 0)
  slide()
  advanceMode(g, STEP, 0, true, 0.01)
  release()
  assert.equal(g.drifts, 0)
  slide()
  g.player.immune = 0.5
  release()
  assert.equal(g.drifts, 0)
  g.player.immune = 0
  slide()
  release()
  assert.equal(g.energy, 77)
  assert.equal(g.drifts, 1)
  slide()
  release()
  assert.equal(g.drifts, 1)
  g.driftCooldown = 0
  g.energy = 99
  slide()
  release()
  assert.equal(g.energy, 100)
  assert.deepEqual(events, [
    ['drift', 12],
    ['drift', 1]
  ])
})

test('Time trials and cups cannot inherit special rules or drift rewards', () => {
  for (const solo of [true, false]) {
    const g = create('boss')
    g.solo = solo
    g.cup = !solo
    g.reset()
    assert.equal(g.rule, 'classic')
    assert.equal(modeStatus(g), '')
    assert.equal(modeResult(g), '')
    complete(g)
    assert.equal(g.drifts, 0)
    assert.equal(g.field.length, solo ? 1 : 14)
  }
})
