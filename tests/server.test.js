import { test } from 'node:test'
import assert from 'node:assert/strict'
import { raceApi, handle } from '../server/api.js'
import { openDB } from '../server/sqlite.js'
import { encode, decode } from '../src/protocol.js'
import { Race, STEP, lanes, clamp } from '../src/race.js'
import { tracks } from '../src/course.js'

function setup(t) {
  const db = openDB()
  t.after(() => db.close())
  return (pilot, op, now, params = {}) =>
    raceApi(db, { op, track: 4, kit: 1, key: pilot.repeat(64), ...params }, now)
}
test('Room host, capacity, private listing, synchronized launch, stale packets and forged times', async (t) => {
  const send = setup(t)
  const { code } = await send('1', 'create', 1000)
  assert.equal((await send('2', 'board', 1200)).rooms.length, 0)
  await assert.rejects(send('1', 'go', 1300, { code, fill: false }))
  for (const id of '2345678') await send(id, 'join', 1400, { code })
  await assert.rejects(send('9', 'join', 1500, { code }))
  await assert.rejects(send('2', 'go', 1500, { code }))
  const { start } = await send('1', 'go', 1600, { code })
  assert.equal((await send('2', 'sync', 1700, { code })).start, start)
  await assert.rejects(send('9', 'join', 1800, { code }))
  const packet = { code, from: 0, inputs: Array(120).fill(356), finish: 1, ms: 1, s: 9999 }
  await assert.rejects(send('3', 'drive', start - 10, packet))
  await assert.rejects(send('2', 'drive', start + 300, { ...packet, inputs: [999999] }))
  await send('2', 'drive', start + 500, packet)
  const { players, id } = await send('2', 'drive', start + 500, packet)
  assert.equal(players.find((p) => p.id === id).tick, 60)
  assert.equal((await send('4', 'board', start + 700)).scores.length, 0)
  await assert.rejects(send('2', 'drive', start + 12000, packet))
})
test('Each ranked course matches the client simulation, despite lost acknowledgements. Only best result counts.', async (t) => {
  const send = setup(t)
  let clock = 1
  for (const track of tracks.keys()) {
    for (const fast of [true, false]) {
      const { start, code, id } = await send('a', 'trial', clock, { track })
      const race = new Race(track, undefined, true)
      race.chassis = 1
      let from = 0,
        my
      while (!race.player.finish && from < 20000) {
        const inputs = []
        for (let i = 0; i < 240 && !race.player.finish; i++) {
          const next = race.layout.find((e) => e.s > race.player.s - 6)
          const cmd = encode({
            steer: clamp(
              ((next ? lanes[next.lane] : 0) - race.player.x - 0.09 * race.player.vx) * 0.5,
              -1,
              1
            ),
            boost: fast
          })
          inputs.push(cmd)
          race.step(STEP, decode(cmd))
        }
        const stamp = start + Math.ceil(race.time * 1000) + 10
        if (!from) await send('a', 'drive', stamp, { code, from, inputs })
        my = (await send('a', 'drive', stamp, { code, from, inputs })).players.find((r) => r.id === id)
        from += inputs.length
        assert.equal(my.tick, from)
        assert.ok(Math.abs(my.p.s - race.player.s) < 1e-6)
      }
      assert.ok(my.finish > 0)
      assert.equal(my.finish, Math.round(1000 * race.player.finish))
      const { scores } = await send('b', 'board', start + 150000, { track })
      assert.equal(scores.length, 1)
      if (fast) assert.equal(scores[0].ms, my.finish)
      else assert.ok(scores[0].ms <= my.finish)
      clock += 320000
    }
  }
})
test('Reject cross-origin submissions', async () => {
  const res = await handle(
    new Request('https://race.test/api/race', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'https://unknown.test' },
      body: '{}'
    })
  )
  assert.equal(res.status, 403)
})

test('Abandoned lobbies do not fill slots, and an inactive host is not advertised', async (t) => {
  const send = setup(t)
  const { code } = await send('1', 'create', 10000, { listed: true })
  for (const id of '2345678') await send(id, 'join', 12000, { code })
  await send('2', 'sync', 31000, { code })
  assert.equal((await send('9', 'board', 33000)).rooms.length, 0)
  await assert.rejects(send('9', 'join', 33000, { code }))
  await send('1', 'sync', 33500, { code })
  const joined = await send('9', 'join', 34000, { code })
  assert.equal(joined.players.length, 3)
})
test('Private rematch freezes one vote per finisher, keeps rockets and host, rejects strangers', async (t) => {
  const db = openDB()
  t.after(() => db.close())
  let code
  const send = (id, op, track = 4) =>
    raceApi(db, { key: id.repeat(64), op, code, kit: 2, rockets: true, track }, 1000)
  code = (await send('1', 'create')).code
  await send('2', 'join')
  await send('1', 'go')
  await assert.rejects(send('1', 'vote'))
  db.prepare("UPDATE racers SET finish=50000,sim='{}' WHERE room=?").bind(code).run()
  await assert.rejects(send('3', 'round'))
  await assert.rejects(send('2', 'again'))
  await assert.rejects(send('2', 'vote', 1000))
  await send('2', 'vote', 8)
  await send('2', 'vote', 5)
  assert.deepEqual((await send('1', 'vote', 5)).ballot, [[5, 2]])
  const [a, b] = await Promise.all([send('1', 'again'), send('1', 'again')])
  assert.equal(a.next, b.next)
  assert.equal((await send('2', 'round')).next, a.next)
  code = a.next
  const next = await send('2', 'join')
  assert.equal(next.track, 5)
  assert.equal(next.rockets, true)
  assert.equal(next.players.length, 2)
})

test('Space drift carries momentum, brakes cancel and online inputs keep weapon and module bits separate', async (t) => {
  const send = setup(t)
  const { code, start } = await send('a', 'trial', 1000)
  const cmd = { steer: 1, drift: true, boost: false, brake: false, module: 13 }
  assert.deepEqual(decode(encode(cmd) | 3072), cmd)
  const inputs = Array(26).fill(encode({ ...cmd, module: 0 }))
  const online = await send('a', 'drive', start + 250, { code, from: 0, inputs })
  const g = new Race(4, undefined, true)
  g.chassis = 1
  for (const n of inputs) g.step(STEP, decode(n))
  assert.ok(g.player.drifting)
  assert.equal(online.players[0].p.x, g.player.x)
  const normal = structuredClone(g.player)
  g.step(STEP, { drift: true })
  const vx = g.player.vx
  g.player = normal
  g.step(STEP, {})
  assert.ok(vx > g.player.vx)
  assert.ok(!g.player.drifting)
  g.step(STEP, { ...cmd, brake: true })
  assert.ok(!g.player.drifting)
})

test('Longer slides charge energy and grant a faster, longer free burst only on release', () => {
  const run = (ticks, stop = {}) => {
    const g = new Race(0, undefined, true)
    g.layout = []
    g.energy = 5
    g.player.v = 80
    for (let i = 0; i < ticks; i++) g.step(STEP, { steer: Math.floor(i / 30) % 2 ? -1 : 1, drift: true })
    assert.equal(g.hits, 0)
    assert.ok(!g.player.boost)
    const before = g.energy
    g.step(STEP, stop)
    assert.ok(g.energy >= before)
    return g
  }
  const short = run(28),
    long = run(118),
    full = run(240)
  assert.ok(short.energy > 5 + 28 * STEP * 20)
  assert.ok(long.energy > short.energy)
  assert.equal(full.player.driftPower, 1)
  assert.ok(
    short.player.driftTime > 0 &&
      short.player.driftTime < long.player.driftTime &&
      long.player.driftTime < full.player.driftTime
  )
  for (const g of [short, long, full]) {
    g.player.v = 80
    g.step(STEP, {})
  }
  assert.ok(short.player.v < long.player.v && long.player.v < full.player.v)
  assert.ok(!run(5).player.boost)
  assert.ok(!run(40, { brake: true }).player.boost)
  assert.ok(!run(40, { drift: true, steer: 1 }).player.boost)
})
test('Server keeps drift charge across packets and confirms the same boost as the driver', async (t) => {
  const send = setup(t)
  const { code, start } = await send('a', 'trial', 1000)
  const g = new Race(4, undefined, true)
  g.chassis = 1
  let from = 0
  for (const [n, cmd] of [
    [25, { drift: true, steer: 1 }],
    [25, { drift: true, steer: -1 }],
    [15, {}]
  ]) {
    const inputs = Array(n).fill(encode(cmd))
    for (const v of inputs) g.step(STEP, decode(v))
    const data = await send('a', 'drive', start + Math.ceil(((from + n) * 1000) / 120), {
      from,
      code,
      inputs
    })
    const p = data.players[0].p
    assert.equal(p.driftCharge, g.player.driftCharge)
    assert.equal(p.v, g.player.v)
    assert.equal(p.driftTime, g.player.driftTime)
    from += n
  }
  assert.ok(g.player.driftTime > 0)
})
