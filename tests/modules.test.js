import test from 'node:test'
import assert from 'node:assert/strict'
import { Race, STEP } from '../src/race.js'
import { encode, decode } from '../src/protocol.js'
import { raceApi } from '../server/api.js'
import { openDB } from '../server/sqlite.js'
import { fight, arsenal } from '../server/rockets.js'
test('module inputs keep steering and brakes intact', () => {
  for (let module = 0; module < 14; module++) {
    const cmd = { module, steer: 0.4, brake: true, boost: false }
    assert.deepEqual(decode(encode(cmd) | 3072), cmd)
  }
})
test('shared cooldown, new race and energy cap', () => {
  const g = new Race(4, undefined, true)
  g.step(STEP, { module: 1 })
  assert.equal(g.player.cloak, 420)
  for (let i = 0; i < 420; i++) g.step(STEP, { module: 2 })
  assert.equal(g.player.cloak, 0)
  assert.equal(g.player.phase, 0)
  for (let i = 0; i < 1739; i++) g.step(STEP)
  g.energy = 30
  g.step(STEP, { module: 3 })
  assert.ok(g.energy >= 75 && g.energy < 76)
  g.reset()
  assert.equal(g.player.cooldown, 0)
  g.step(STEP, { module: 3 })
  assert.equal(g.energy, 100)
})
test('phase ignores a barrier and cloak evades an incoming rocket', () => {
  const g = new Race(4, undefined, true)
  const wall = g.layout.find((e) => e.walls.length)
  g.player.x = (wall.walls[0] - 1) * 6.75
  g.player.s = wall.s
  g.step(STEP, { module: 2 })
  assert.equal(g.hits, 0)
  g.player.phase = 0
  g.step(STEP)
  assert.equal(g.hits, 1)
  g.reset()
  g.arsenal = arsenal()
  g.step(STEP, { module: 1 })
  const foe = { arsenal: arsenal() }
  foe.arsenal.shots.push({ target: 'a', key: 'q', end: 10 })
  fight(g, 'a', 10, 10, 0, [foe])
  assert.equal(g.arsenal.dodges, 1)
  assert.equal(g.arsenal.received, 0)
})
for (const rockets of [true, false])
  test('server validates model and cloak on retransmission, rockets=' + rockets, async (t) => {
    const db = openDB()
    t.after(() => db.close())
    const send = (id, op, now, body = {}) =>
      raceApi(db, { key: id.repeat(64), op, track: 4, kit: 0, compact: 1, ...body }, now)
    const a = await send('a', 'create', 1000, { rockets })
    const code = a.code
    await send('b', 'join', 1100, { code })
    const { start } = await send('a', 'go', 1200, { code, fill: false })
    const packet = { code, from: 0, inputs: Array(12).fill(100 | 4096), airframe: 14 }
    await send('a', 'drive', start + 100, packet)
    await send('a', 'drive', start + 100, packet)
    const state = await send('b', 'drive', start + 100, {
      code,
      from: 0,
      inputs: Array(12).fill(100 | (rockets ? 1024 : 0)),
      airframe: 9000
    })
    const me = state.players.find((r) => r.id === state.id)
    const hidden = state.players.find((r) => r.id === a.id)
    assert.equal(hidden.p.airframe, 14)
    assert.equal(hidden.p.cloak, 409)
    assert.equal(me.p.airframe, undefined)
    if (rockets) assert.ok(!me.arsenal.shots.some((s) => s.target === a.id))
    const next = await send('a', 'drive', start + 200, {
      code,
      from: 12,
      inputs: Array(12).fill(100 | 8192)
    })
    const p = next.players.find((r) => r.id === a.id).p
    assert.equal(p.phase, 0)
    assert.equal(p.cooldown, 2137)
    const lean = await send('a', 'sync', start + 201, { code, compact: 2 })
    const own = lean.players.find((r) => r.id === a.id)
    assert.deepEqual(rockets ? lean.snapshot.player : own.p, p)
    if (rockets) {
      assert.equal(own.p, undefined)
      assert.ok(JSON.stringify(lean).length < JSON.stringify(next).length)
    }
    await assert.rejects(
      send('a', 'drive', start + 300, { code, from: 24, inputs: [100 | (14 << 12)] }),
      { status: 400 }
    )
  })
import { readLoadout } from '../src/modules.js'
test('loadout validation and all ten additional powers', () => {
  assert.deepEqual(readLoadout([5, 4, 13]), [5, 4, 13])
  for (const bad of [[1, 1, 1], [4, 5, 14], [2, '4', 6], null])
    assert.deepEqual(readLoadout(bad), [1, 2, 3])
  function use(module, state = {}, input = {}) {
    const g = new Race(4, undefined, true)
    g.energy = 0
    Object.assign(g.player, state)
    g.step(STEP, { module, ...input })
    assert.equal(g.player.cooldown, 2160)
    return g
  }
  assert.ok(use(4).player.boost)
  assert.equal(use(5, { s: 104, x: 6 }).pads, 1)
  const tank = use(6, { x: 9 })
  assert.equal(tank.hits, 0)
  tank.arsenal = arsenal()
  fight(tank, 'a', 10, 10, 0, [{ arsenal: { shots: [{ target: 'a', key: 'r', end: 10 }] } }])
  assert.equal(tank.arsenal.blocks, 1)
  const fixed = use(7, { impact: 0.3, v: 20, vx: 5 })
  assert.ok(!fixed.player.impact && fixed.player.v > 90)
  assert.ok(use(8, {}, { steer: 1 }).player.vx > use(5, {}, { steer: 1 }).player.vx)
  assert.ok(use(9, {}, { boost: true }).player.boost)
  const rail = use(10, { x: 9 })
  assert.ok(!rail.hits && rail.player.vx < 0)
  assert.ok(use(11, { x: -5 }).player.vx > 0)
  assert.ok(use(12).player.v >= 150)
  const double = use(13, { s: 104 })
  assert.ok(double.energy >= 60 && double.player.padTimer > 1.7)
  for (let i = 0; i < 840; i++) double.step(STEP)
  assert.equal(double.player.power, 0)
})
