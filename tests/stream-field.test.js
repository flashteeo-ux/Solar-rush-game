import test from 'node:test'
import assert from 'node:assert/strict'
import { raceApi } from '../server/api.js'
import { openDB } from '../server/sqlite.js'

// Exercise the hosted batch path with the same SQL and a real SQLite
// transaction. Count database trips, including any accidental side reads.
function fixture(t) {
  const db = openDB()
  t.after(() => db.close())
  let trips = 0
  const service = {
    localId: db.localId,
    prepare(sql) {
      return {
        bind(...values) {
          const q = db.prepare(sql).bind(...values)
          const call = (method) => () => {
            trips++
            return q[method]()
          }
          return {
            first: call('first'),
            all: call('all'),
            run: call('run'),
            batch: { run: sql.startsWith('SELECT') ? q.all : q.run }
          }
        }
      }
    },
    batch(commands) {
      trips++
      return db.batch(commands.map((q) => q.batch))
    }
  }
  let code
  const send = async (key, op, now, params = {}, cache = null) => {
    const response = await raceApi(
      service,
      { key: key.repeat(64), track: 0, kit: 0, op, code, ...params },
      now,
      cache
    )
    code = response.code
    return response
  }
  return { send, db, trips: () => trips }
}

for (const [rockets, squad, fill] of [
  [false, false, false],
  [false, false, true],
  [true, false, true],
  [true, true, true]
]) {
  test(
    'WebSocket commits mixed grids in one trip and verifies the finish ' +
      JSON.stringify({ rockets, squad, fill }),
    async (t) => {
      const { send, db, trips } = fixture(t)
      const { id } = await send('a', 'create', 1000, { rockets, squad })
      await send('b', 'join', 1100)
      const { start } = await send('a', 'go', 1200, { fill })
      const cache = {}
      let from = 0,
        last,
        previousAI = 0,
        shots = 0
      for (let i = 1; i <= 390; i++) {
        const now = start + i * 200
        const before = trips()
        last = await send(
          'a',
          'drive',
          now,
          { from, inputs: Array(24).fill(100 | (rockets ? 1024 : 0)) },
          cache
        )
        const me = last.players.find((p) => p.id === id)
        assert.equal(last.players.length, fill ? 8 : 2)
        if (i > 1 && (!me.finish || rockets)) {
          assert.equal(last.batched, true)
          assert.equal(trips() - before, 1)
        }
        if (fill) {
          const ai = last.players.filter((p) => p.bot)
          const high = Math.max(...ai.map((b) => b.tick))
          assert.ok(high >= previousAI)
          previousAI = high
          if (rockets) shots += ai.reduce((n, r) => n + r.arsenal.shots.length, 0)
        }
        if (me.finish) break
        from = me.tick
      }
      const finish = last.players.find((p) => p.id === id).finish
      assert.ok(finish > 0)
      if (fill) assert.ok(previousAI > 2400)
      if (rockets) assert.ok(shots > 0)
      for (const table of ['scores', 'weekly_best', 'season_best']) {
        const rows = db
          .prepare('SELECT id,ms FROM ' + table)
          .bind()
          .all().results
        assert.equal(rows.length, rockets ? 0 : 1)
        if (!rockets) {
          assert.equal(rows[0].ms, finish)
          assert.equal(rows[0].id, id)
        }
      }
    }
  )
}

test('Two clients advancing the same AI tick read the same committed field', async (t) => {
  const { send } = fixture(t)
  await send('a', 'create', 1000, { rockets: true })
  await send('b', 'join', 1100)
  const { start } = await send('a', 'go', 1200)
  const streams = [{}, {}]
  for (let i = 0; i < 15; i++) {
    const [a, b] = await Promise.all(
      ['a', 'b'].map((key, j) =>
        send(
          key,
          'drive',
          start + (i + 1) * 150,
          { from: i * 18, inputs: Array(18).fill((j ? 10 : 190) | 1024) },
          streams[j]
        )
      )
    )
    assert.deepEqual(
      a.players.filter((p) => p.bot),
      b.players.filter((p) => p.bot)
    )
    assert.equal(a.batched, true)
    assert.equal(b.batched, true)
  }
})

test('Cold start and HTTP recovery use two round trips with six bots and preserve the winning update', async (t) => {
  const { send, trips } = fixture(t)
  await send('a', 'create', 1100, { rockets: true })
  await send('b', 'join', 1300)
  const { start } = await send('a', 'go', 1400)
  const socket = {}
  const drive = (i, lane) =>
    send('a', 'drive', start + i * 100, { from: 0, inputs: Array(i * 12).fill(100 | 1024) }, lane)
  let before = trips()
  const first = await drive(1, socket)
  assert.equal(first.batched, true)
  assert.equal(trips() - before, 2)
  before = trips()
  const fallback = await drive(2, null)
  assert.equal(trips() - before, 2)
  const retry = await drive(3, socket)
  assert.deepEqual(retry.snapshot, fallback.snapshot)
  const next = await drive(4, socket)
  assert.equal(next.players.find((p) => p.id === next.id).tick, 48)
  assert.equal(next.players.filter((p) => p.bot).length, 6)
})
