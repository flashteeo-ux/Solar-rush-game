import test from 'node:test'
import assert from 'node:assert/strict'
import { raceApi } from '../server/api.js'
import { openDB } from '../server/sqlite.js'
import { fight, arsenal } from '../server/rockets.js'
function setup(t) {
  const db = openDB()
  t.after(() => db.close())
  return (key, op, now, params = {}) =>
    raceApi(db, { key: key.repeat(64), track: 4, kit: 0, op, ...params }, now)
}
test('Private and open rocket rooms, replay-safe shot, shield, impact, no ranking', async (t) => {
  const send = setup(t)
  const a = await send('a', 'create', 1000, { rockets: true })
  const { code } = a
  assert.equal(a.rockets, true)
  assert.equal((await send('b', 'board', 1050)).rooms.length, 0)
  const b = await send('b', 'join', 1100, { code })
  assert.equal(b.rockets, true)
  const { start } = await send('a', 'go', 1200, { code })
  const me = (d) => d.players.find((r) => r.id === d.id)
  const drive = (id, from, n, buttons = 0) =>
    send(id, 'drive', start + Math.ceil(((from + n) * 1000) / 120), {
      code,
      from,
      inputs: Array(n).fill(100 | buttons)
    })
  await drive('b', 0, 12)
  await drive('a', 0, 12)
  const fire = await drive('a', 12, 12, 1024)
  assert.equal(me(fire).arsenal.ammo, 2)
  assert.equal(me(fire).arsenal.shots[0].target, b.id)
  assert.deepEqual(me(await drive('a', 12, 12, 1024)).arsenal, me(fire).arsenal)
  await drive('b', 12, 108)
  await drive('a', 24, 96)
  const blocked = await drive('b', 120, 84, 2048)
  assert.equal(me(blocked).arsenal.blocks, 1)
  await drive('a', 120, 84)
  await drive('b', 204, 12)
  const shot = await drive('a', 204, 12, 1024)
  assert.equal(me(shot).arsenal.fired, 2)
  const hit = await drive('b', 216, 168)
  assert.equal(me(hit).arsenal.received, 1)
  assert.ok(me(hit).p.impact > 0)
  assert.equal(me(hit).arsenal.landed[a.id], 1)
  let last = shot
  for (let i = 216; !me(last).finish && i < 20000; i += 480) last = await drive('a', i, 480, 256)
  assert.ok(me(last).finish)
  assert.deepEqual((await send('a', 'board', start + 180000)).scores, [])
  assert.deepEqual((await send('a', 'week', start + 180000)).rows, [])
  const pub = await send('a', 'create', start + 181000, { listed: true, rockets: true })
  assert.equal(
    (await send('c', 'board', start + 181100)).rooms.find((r) => r.code === pub.code).rockets,
    1
  )
})
test('Ranked and classic rooms reject weapon bits, including forged mode flag', async (t) => {
  const send = setup(t)
  const { code, start, rockets } = await send('a', 'trial', 1000, { rockets: true })
  assert.equal(rockets, false)
  await assert.rejects(send('a', 'drive', start + 250, { code, rockets: true, from: 0, inputs: [1124] }))
})
test('Changing lanes after lock evades, pads resupply and cooldown limits fire', () => {
  const g = { arsenal: arsenal(), player: { s: 10, x: 0 }, pads: 0 }
  const attacker = { id: 'a', active: true, tick: 1, player: { s: 20, x: 0, v: 0 }, arsenal: arsenal() }
  attacker.arsenal.shots = [{ target: 'b', key: 'a-1', end: 200 }]
  for (let t = 1; t <= 200; t++) {
    if (t === 160) g.player.x = 6
    if (t === 180) g.pads++
    fight(g, 'b', t, t, 1024, [attacker])
  }
  assert.equal(g.arsenal.dodges, 1)
  assert.equal(g.arsenal.received, 0)
  assert.equal(g.arsenal.fired, 1)
  assert.equal(g.arsenal.ammo, 3)
})
test('Eight concurrent pilots, stable target selection and no double damage from a salvo', async (t) => {
  const send = setup(t)
  const { code } = await send('1', 'create', 1000, { rockets: true })
  const keys = [...'12345678']
  for (const key of keys.slice(1)) await send(key, 'join', 1100, { code })
  await assert.rejects(send('9', 'join', 1200, { code }))
  const { start, players } = await send('1', 'go', 1300, { code })
  assert.equal(players.length, 8)
  const drive = (from, n, buttons) =>
    Promise.all(
      keys.map((id) =>
        send(id, 'drive', start + Math.ceil(((from + n) * 1000) / 120), {
          code,
          from,
          inputs: Array(n).fill(100 | buttons)
        })
      )
    )
  await drive(0, 12, 0)
  await drive(12, 12, 1024)
  await drive(24, 180, 0)
  const end = await send('1', 'sync', start + 1800, { code })
  assert.equal(
    end.players.reduce((s, r) => s + r.arsenal.fired, 0),
    8
  )
  assert.equal(
    end.players.reduce((s, r) => s + r.arsenal.blocks + r.arsenal.received, 0),
    8
  )
  assert.ok(end.players.every((r) => r.arsenal.received <= 1))
})
