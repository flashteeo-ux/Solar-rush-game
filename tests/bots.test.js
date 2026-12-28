import { test } from 'node:test'
import assert from 'node:assert/strict'
import { raceApi } from '../server/api.js'
import { openDB } from '../server/sqlite.js'
import { callsign } from '../src/protocol.js'

function fixture(t) {
  const db = openDB()
  t.after(() => db.close())
  return (key, op, now, params = {}) =>
    raceApi(db, { kit: 0, track: 4, key: key.repeat(64), op, compact: 0, ...params }, now)
}
for (const [rockets, squad] of [
  [false, false],
  [true, false],
  [true, true]
])
  test(
    'Shared server AI completes ' +
      (squad ? '4v4' : rockets ? 'rocket' : 'classic') +
      ' race without AI leaderboard entries',
    async (t) => {
      const send = fixture(t)
      const { code } = await send('a', 'create', 1000, { rockets, squad, listed: rockets })
      const lobby = await send('b', 'join', 1100, { code })
      assert.equal(lobby.players.length, 2)
      const grid = await send('a', 'go', 1200, { code })
      const { start } = grid
      assert.equal(grid.players.length, 8)
      assert.equal(grid.players.filter((p) => p.bot).length, 6)
      assert.equal(new Set(grid.players.map((p) => p.id)).size, 8)
      assert.deepEqual((await send('b', 'sync', 1300, { code })).players, grid.players)
      await assert.rejects(send('c', 'join', 1400, { code }))
      const sliding = new Set(),
        boosted = new Set()
      let from = [0, 0],
        last
      for (let t = 1; t <= 360; t++) {
        const now = start + t * 250
        const results = await Promise.all(
          ['a', 'b'].map((k, i) =>
            send(k, 'drive', now, {
              code,
              from: from[i],
              inputs: Array(30).fill(100 | (i ? 256 : 0) | (rockets ? 1024 : 0))
            })
          )
        )
        for (const [i, r] of results.entries()) from[i] = r.players.find((p) => p.id === r.id).tick
        const bots = (r) => r.players.filter((p) => p.bot)
        assert.deepEqual(bots(results[0]), bots(results[1]))
        last = results[0]
        for (const b of bots(last)) {
          if (b.p.drifting) sliding.add(b.id)
          if (b.p.driftTime > 0 && b.p.boost && sliding.has(b.id)) boosted.add(b.id)
          assert.match(callsign(b.id), /^KI · /)
          assert(Number.isFinite(b.p.s + b.p.v + b.p.x) && !b.stale)
        }
        if (last.players.every((p) => p.finish)) break
      }
      assert.ok(boosted.size > 0, 'server bots charge and release a drift boost')
      assert(last.players.every((p) => p.finish))
      const final = await send('b', 'sync', start + 91000, { code })
      assert.deepEqual(final.players, last.players)
      const bots = last.players.filter((p) => p.bot)
      if (rockets) {
        assert(bots.some((p) => p.arsenal.fired > 0))
        assert(bots.some((p) => p.arsenal.blocks > 0))
        assert(bots.some((p) => p.arsenal.received > 0))
      } else assert(bots.every((p) => !p.arsenal))
      const board = await send('a', 'board', start + 92000)
      assert.equal(board.scores.length, rockets ? 0 : 2)
      assert(!board.scores.some((p) => p.id.startsWith('ai-')))
      assert.equal((await send('a', 'week', start + 92001)).rows.length, rockets ? 0 : 2)
    }
  )
test('Fill from one to eight humans at start, with lobby departures and opt-out', async (t) => {
  const send = fixture(t)
  for (let n = 1; n <= 8; n++) {
    const host = String(n)
    const { code } = await send(host, 'create', 1000, { rockets: true })
    for (const guest of 'abcdef0'.slice(0, n - 1)) await send(guest, 'join', 1100, { code })
    if (n < 8) {
      await send('9', 'join', 1150, { code })
      await send('9', 'leave', 1160, { code })
    }
    const r = await send(host, 'go', 1200, { code })
    assert.equal(r.players.filter((p) => p.bot).length, 8 - n)
    assert.equal(r.players.length, 8)
  }
  const { code } = await send('a', 'create', 1300)
  await send('b', 'join', 1400, { code })
  assert.equal((await send('a', 'go', 1500, { code, fill: false })).players.length, 2)
})

test('Solo host can hit AI, receive AI fire and poll the same result after a retry', async (t) => {
  const send = fixture(t)
  const { code, id } = await send('a', 'create', 1000, { rockets: true })
  const { start } = await send('a', 'go', 1200, { code })
  let from = 0,
    incoming = false,
    hit = false
  for (let n = 1; n <= 125; n++) {
    const now = start + 200 * n
    const input = { code, from, inputs: Array(24).fill(100 | 1024 | (n < 30 ? 256 : 0)) }
    const result = await send('a', 'drive', now, input)
    const me = result.players.find((p) => p.id === id)
    from = me.tick
    for (const bot of result.players.filter((p) => p.bot)) {
      if (bot.arsenal.shots.some((q) => q.target === id)) incoming = true
      if (bot.arsenal.landed[id] > 0) hit = true
    }
    if (n === 15) assert.deepEqual((await send('a', 'drive', now, input)).players, result.players)
  }
  assert(incoming)
  assert(hit)
})
