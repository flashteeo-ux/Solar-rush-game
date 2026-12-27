import test from 'node:test'
import assert from 'node:assert/strict'
import { raceApi } from '../server/api.js'
import { openDB } from '../server/sqlite.js'
import { raceLink, superseded } from '../src/link.js'
import { validateProfile } from '../src/profile.js'
import { medalRun, podium } from '../src/masters.js'
import { Race, STEP, lanes } from '../src/race.js'
import { altitude, fork } from '../src/storm.js'
for (const rockets of [false, true])
  test(
    'Private cup awards three rounds only, identical on both clients, rockets=' + rockets,
    async (t) => {
      const db = openDB()
      t.after(() => db.close())
      let now = 1000,
        code
      const send = (key, op, body = {}) =>
        raceApi(db, { key: key.repeat(64), op, code, track: 4, kit: 0, ...body }, now)
      const host = await send('1', 'create', { series: true, rockets })
      code = host.code
      for (let leg = 1; leg <= 3; leg++) {
        const join = await send('2', 'join')
        assert.equal(join.leg, leg)
        assert.equal(join.rockets, rockets)
        const { start } = await send('1', 'go', { fill: false })
        now = start + 60000
        for (const [id, finish] of [
          [host.id, 45000],
          [join.id, 46000]
        ]) {
          await db
            .prepare("UPDATE racers SET finish=?,sim='{}',stamp=? WHERE room=? AND id=?")
            .bind(finish, now, code, id)
            .run()
        }
        const table = await send('1', 'round')
        assert.deepEqual(table.standings, [
          [host.id, leg * 10],
          [join.id, leg * 8]
        ])
        assert.deepEqual((await send('2', 'round')).standings, table.standings)
        await assert.rejects(send('2', 'again'), { status: 403 })
        if (leg === 3) await assert.rejects(send('1', 'again'), { status: 409 })
        else {
          const next = (await send('1', 'again')).next
          assert.equal((await send('1', 'again')).next, next)
          code = next
        }
      }
    }
  )
test('Master gold needs five different podium tracks on the selected airframe', () => {
  const p = validateProfile({ workshop: { enabled: true, airframe: 4, pigment: 2 } })
  assert.equal(p.workshop.pigment, 0)
  for (let i = 0; i < 5; i++) {
    const g = new Race(i)
    g.position = 1
    g.player.finish = 41
    medalRun(p, g)
    medalRun(p, g)
    assert.equal(p.mastery[4].length, i + 1)
    assert.match(podium(g), /Du/)
  }
  p.workshop.pigment = 2
  assert.equal(validateProfile(p).workshop.pigment, 2)
  p.workshop.airframe = 2
  assert.equal(validateProfile(p).workshop.pigment, 0)
})
test('Storm elevated lane bypasses a barrier and returns to ground', () => {
  const g = new Race(0)
  g.rule = 'storm'
  g.reset()
  const i = g.layout.findIndex((e) => fork(e) >= 0)
  const e = g.layout[i],
    next = g.layout[i + 1]
  g.player.s = e.s
  g.player.x = lanes[fork(e)]
  g.step(STEP, { boost: true })
  g.player.s = next.s
  g.player.x = lanes[next.walls[0]]
  assert(altitude(g.player) > 2.55)
  g.step(STEP)
  assert.equal(g.hits, 0)
  g.player.s = g.player.arcEnd
  assert.equal(altitude(g.player), 0)
})
test('Socket matches reordered replies and releases pending inputs for HTTP fallback', async (t) => {
  let ws
  t.mock.property(
    globalThis,
    'WebSocket',
    class {
      readyState = 1
      constructor() {
        ws = this
      }
      send() {}
      close() {
        this.readyState = 3
      }
    }
  )
  Object.defineProperty(globalThis, 'location', {
    configurable: true,
    value: new URL('https://localhost/')
  })
  t.after(() => delete globalThis.location)
  const link = raceLink()
  link.connect()
  const a = link.send({}),
    b = link.send({})
  ws.onmessage({ data: JSON.stringify({ seq: 2, status: 200 }) })
  assert.equal((await b).seq, 2)
  const c = link.send({})
  ws.onerror()
  assert.equal(await a, superseded)
  assert.equal(await c, null)
  assert.equal(link.ready, false)
})
