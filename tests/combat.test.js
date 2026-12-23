import test from 'node:test'
import assert from 'node:assert/strict'
import { Race, STEP, lanes, clamp } from '../src/race.js'
import { initCombat, tickCombat } from '../src/combat.js'

function fixture() {
  const events = []
  const g = new Race(4, (name, value) => events.push({ name, value }))
  initCombat(g)
  return { g, events, c: g.combat }
}

function tick(g, seconds, cmd = {}) {
  for (let i = 0; i < Math.round(seconds / STEP); i++) tickCombat(g, STEP, cmd)
}

test('Launch acquires a visible target, costs ammo and hits one rival, with a bounded effect lifetime', () => {
  const { g, c, events } = fixture()
  const rival = c.target
  assert.ok(rival)
  rival.v = 100
  tickCombat(g, STEP, { fire: true })
  assert.equal(c.ammo, 2)
  assert.equal(c.shots.length, 1)
  assert.equal(c.shots[0].target, rival)
  tick(g, 0.8, { fire: true })
  assert.equal(c.hits, 1)
  assert.equal(c.explosions.length, 1)
  assert.ok(rival.v < 55 && rival.impact > 0)
  assert.deepEqual(
    events.map((e) => e.name),
    ['fire', 'strike']
  )
  assert.equal(events.at(-1).value, rival.name)
  tick(g, 0.46, { fire: true })
  assert.equal(c.fired, 2)
  assert.equal(c.explosions.length, 0)
  assert.notEqual(c.shots[0].target, rival)
})

test('No fire consumption without a target, pad pickups refill to four exactly once', () => {
  const { g, c, events } = fixture()
  g.player.s = 250
  tick(g, 1, { fire: true })
  assert.equal(c.ammo, 3)
  assert.equal(c.target, null)
  assert.equal(c.fired, 0)
  g.pads = 2
  tick(g, 1)
  assert.equal(c.ammo, 4)
  assert.deepEqual(
    events.map((e) => e.name),
    ['ammo']
  )
  g.player.s = 0
  tick(g, 5.2, { fire: true })
  assert.equal(c.fired, 4)
  assert.equal(c.ammo, 0)
  g.pads++
  tickCombat(g, STEP)
  assert.equal(c.ammo, 1)
})

function threat() {
  const f = fixture()
  const { g, c } = f
  g.player.s = 85
  g.player.v = 100
  g.time = 3
  tickCombat(g, STEP)
  assert.ok(c.incoming > 1)
  assert.equal(c.shots.length, 1)
  assert.equal(c.shots[0].target, g.player)
  return f
}
test('Telegraphed attacks can cost speed. Later threats respect a cooldown', () => {
  const { g, c, events } = threat()
  tick(g, 0.9)
  assert.equal(c.received, 0)
  tick(g, 0.3)
  assert.equal(c.incoming, null)
  assert.equal(c.received, 1)
  assert.equal(g.player.v, 62)
  assert.equal(g.hits, 1)
  assert.equal(g.player.boost, false)
  assert.deepEqual(
    events.map((e) => e.name),
    ['lock', 'missileHit']
  )
  g.player.immune = g.player.impact = 0
  g.time = 6
  tickCombat(g, STEP)
  assert.equal(c.incoming, null)
})
test('Active shield blocks, then recharges after expiry', () => {
  const { g, c, events } = threat()
  tickCombat(g, STEP, { shield: true })
  assert.equal(g.player.shield, 1.2)
  tick(g, 1.15)
  assert.equal(c.blocks, 1)
  assert.equal(c.received, 0)
  assert.equal(g.player.v, 100)
  assert.ok(c.explosions[0].blocked)
  assert.deepEqual(
    events.map((e) => e.name),
    ['lock', 'shield', 'block']
  )
  tick(g, 0.1)
  assert.equal(c.shield, 0)
  tick(g, 2.5, { shield: true })
  assert.ok(c.charge > 0.49 && c.charge < 0.53)
  assert.equal(c.shield, 0)
  tick(g, 2.5)
  assert.equal(c.charge, 1)
})
test('Switching lane after guidance release evades the missile. Immune ships cannot be stacked', () => {
  const { g, c, events } = threat()
  while (c.incoming > 0.37) tickCombat(g, STEP)
  for (let i = 0; i < 48; i++) {
    g.player.x += 15 * STEP
    tickCombat(g, STEP)
  }
  assert.equal(c.dodges, 1)
  assert.equal(c.received, 0)
  assert.equal(c.incoming, null)
  assert.deepEqual(
    events.map((e) => e.name),
    ['lock', 'dodge']
  )
  for (const r of g.enemies) r.immune = 1
  g.player.s = 0
  tickCombat(g, STEP, { fire: true })
  assert.equal(c.target, null)
  assert.equal(c.fired, 0)
})
test('Restart clears all combat state. Solo, online, custom, daily and championship modes remain unarmed', () => {
  const { g, c } = threat()
  tickCombat(g, STEP, { fire: true, shield: true })
  g.reset()
  initCombat(g)
  assert.notEqual(g.combat, c)
  assert.equal(g.combat.shots.length, 0)
  assert.equal(g.combat.charge, 1)
  for (const kind of ['solo', 'online', 'cup', 'daily', 'custom']) {
    const fresh = new Race(4)
    fresh[kind] = true
    initCombat(fresh)
    tickCombat(fresh, STEP, { fire: true, shield: true })
    assert.equal(fresh.combat, undefined)
    assert.equal(fresh.player.shield, undefined)
  }
})
test('Full 120 Hz combat run over loop and jump gives repeatable results and rival battles', () => {
  function run() {
    const { g, c, events } = fixture()
    let sawRivals = false
    while (!g.player.finish && g.time < 120) {
      const gate = g.layout.find((r) => r.s > g.player.s - 6)
      const line = gate ? lanes[gate.lane] : 0
      const cmd = {
        steer: clamp((line - g.player.x - 0.09 * g.player.vx) * 0.5, -1, 1),
        boost: true,
        fire: true,
        shield: c.incoming !== null && c.incoming < 0.6
      }
      g.step(STEP, cmd)
      tickCombat(g, STEP, cmd)
      for (const shot of c.shots) {
        if (shot.owner !== g.player && shot.target !== g.player) sawRivals = true
        assert.ok(Number.isFinite(shot.v + shot.vx + shot.s + shot.x))
      }
      assert.ok(c.shots.filter((s) => s.target === g.player).length <= 1)
    }
    assert.ok(sawRivals)
    assert.ok(c.fired > 0 && c.hits > 0 && g.player.finish > 0)
    return { events, time: g.player.finish, position: g.position }
  }
  assert.deepEqual(run(), run())
})

test('A pilot who intended to dodge shields at a narrow gate instead', () => {
  const { g, c } = fixture()
  tickCombat(g, STEP, { fire: true })
  const shot = c.shots[0],
    p = shot.target
  shot.defense = 'evade'
  g.layout[p.index] = { s: p.s + 20, walls: [0, 2], lane: 1 }
  tick(g, 0.5)
  assert(p.shield > 0)
  assert.equal(p.evadeUntil, 0)
  assert.equal(c.hits, 0)
})
