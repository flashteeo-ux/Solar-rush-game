import test from 'node:test'
import { strict as assert } from 'node:assert'
import { drive } from '../src/ai.js'
import { Race, STEP, lanes } from '../src/race.js'

function scenario() {
  const g = new Race(0)
  const [r, traffic] = g.enemies
  g.enemies = [r, traffic]
  g.field = [r, traffic, g.player]
  g.layout = []
  Object.assign(r, { s: 1200, x: 0, v: 95, index: 1, lane: 1 })
  Object.assign(g.player, { s: 1220, x: 0, v: 57 })
  Object.assign(traffic, { s: 1180, x: lanes[0], v: 140 })
  return { g, r, traffic }
}

test('A faster car approaching on the left forces a committed pass on the right', () => {
  const { g, r } = scenario()
  drive(g, r, 0, STEP, lanes)
  assert.equal(r.passLane, 2)
  assert.ok(r.vx > 0 && r.boost && r.slingshotUntil > 0)
  g.player.s = 900
  for (let i = 0; i < 30; i++) {
    g.time += STEP
    drive(g, r, 0, STEP, lanes)
    assert.equal(r.passLane, 2)
    assert.ok(r.passUntil > g.time)
  }
})

test('A blocked pass or a narrow gate prevents a last-second lane change', () => {
  const { g, r, traffic } = scenario()
  g.field.push({ ...traffic, x: lanes[2] })
  drive(g, r, 0, STEP, lanes)
  assert.equal(r.passLane, null)
  g.field.pop()
  g.combat = {}
  g.time = 0.25
  r.evadeUntil = 0.8
  g.layout[1] = { s: 1230, lane: 1, walls: [0, 2] }
  drive(g, r, 0, STEP, lanes)
  assert.equal(r.passLane, null)
})

test('Missile avoidance chooses a clear lane away from aim, only during combat', () => {
  const { g, r, traffic } = scenario()
  g.player.s = traffic.s = 900
  r.evadeUntil = 0.6
  r.evadeX = -3
  drive(g, r, 0, STEP, lanes)
  assert.equal(r.passLane, null)
  g.combat = {}
  g.time = 0.15
  drive(g, r, 0, STEP, lanes)
  assert.equal(r.passLane, 2)
  assert.equal(r.evadeUntil, 0)
  assert.equal(r.slingshotUntil, 0)
})

test('Driver styles retain different battery reserves before a pass', () => {
  const { g, r, traffic } = scenario()
  r.energy = 30
  drive(g, r, 0, STEP, lanes)
  assert.equal(r.slingshotUntil, 0)
  const other = scenario()
  other.r.style = traffic.style
  other.r.energy = 30
  drive(other.g, other.r, 0, STEP, lanes)
  assert.ok(other.r.slingshotUntil > 0)
})

test('Identical starts separate the three levels, with Sport the default', () => {
  function distance(skill) {
    const g = new Race(0)
    g.skill = skill
    for (let i = 0; i < 15 / STEP; i++) g.step(STEP, {})
    return g.enemies.reduce((sum, r) => sum + r.s, 0)
  }
  const sport = distance('sport')
  assert.equal(distance(), sport)
  assert.ok(distance('rookie') < sport)
  assert.ok(sport < distance('elite'))
})

test('A closing queue with both sides occupied triggers a lift and conserves energy', () => {
  const { g, r, traffic } = scenario()
  g.field.push({ ...traffic, x: lanes[2] })
  r.boost = true
  const energy = r.energy
  drive(g, r, 0, STEP, lanes)
  assert.equal(r.holdBoost, true)
  assert.equal(r.boost, false)
  assert(r.v < 95 && r.energy > energy)
  g.time = 0.2
  g.player.s = 1050
  drive(g, r, 0, STEP, lanes)
  assert.equal(r.holdBoost, false)
  assert(r.boost)
})

test('A pass stays open beside the rival and ends when the rear clears', () => {
  const { g, r } = scenario()
  drive(g, r, 0, STEP, lanes)
  g.time = 0.5
  r.x = lanes[2]
  g.player.s = r.s - 2
  drive(g, r, 0, STEP, lanes)
  assert(r.passUntil > g.time)
  g.time = 0.8
  g.player.s = r.s - 14
  drive(g, r, 0, STEP, lanes)
  assert.equal(r.passingId, null)
  assert(r.passUntil < g.time)
})

test('A driver with no turbo charges on the open side and passes a moving leader', () => {
  const { g, r, traffic } = scenario()
  r.energy = 0
  g.player.s = r.s + 11
  g.player.v = 78
  traffic.s = 900
  let sliding = false,
    burst = false,
    passed = false
  for (let i = 0; i < 160; i++) {
    g.time += STEP
    g.player.s += g.player.v * STEP
    drive(g, r, 0, STEP, lanes)
    if (r.drifting) sliding = true
    if (r.driftTime > 0 && r.boost && sliding) burst = true
    if (r.s > g.player.s && burst && Math.abs(r.x - g.player.x) > 4.85) passed = true
  }
  assert.ok(sliding)
  assert.ok(burst)
  assert.ok(passed)
})
test('A wall or a new car on the exit cancels a charged pass', () => {
  for (const wall of [true, false]) {
    const { g, r, traffic } = scenario()
    drive(g, r, 0, STEP, lanes)
    assert.ok(r.drifting)
    r.x = lanes[2]
    r.driftCharge = 0.55
    if (wall) g.layout[1] = { s: r.s + 34, lane: 1, walls: [2] }
    else Object.assign(traffic, { x: r.x, s: r.s + 4 })
    drive(g, r, 0, STEP, lanes)
    assert.ok(!r.driftTime && !r.drifting && !r.driftCharge)
  }
})
