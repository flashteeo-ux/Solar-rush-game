import test from 'node:test'
import assert from 'node:assert/strict'
import { Race, STEP } from '../src/race.js'
import { encode, decode } from '../src/protocol.js'
import { raceApi } from '../server/api.js'
import { openDB } from '../server/sqlite.js'
import { fight, arsenal } from '../server/rockets.js'
test('module inputs keep steering and brakes intact', () => {
  for (let module = 0; module < 4; module++) {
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
  })
