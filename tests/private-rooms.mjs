// Explicit opt-in only. Two private unranked rooms, one short exchange each.
import { randomBytes } from 'node:crypto'
import { setTimeout as wait } from 'node:timers/promises'
import assert from 'node:assert/strict'
if (process.env.SOLAR_PRIVATE_MATCH !== '1') throw Error('Live test requires SOLAR_PRIVATE_MATCH=1')
const origin = 'https://solar-rush-world-series-24.ict-bz-blj-0425.chatgpt.site'
const timings = []
const seen = new Set()
async function run(index) {
  const keys = [0, 1].map(() => randomBytes(32).toString('hex'))
  let code
  async function api(i, op, params = {}) {
    const t = performance.now()
    const res = await fetch(origin + '/api/race', {
      method: 'POST',
      headers: { origin, 'content-type': 'application/json' },
      signal: AbortSignal.timeout(5200),
      body: JSON.stringify({ code, op, track: 4, key: keys[i], kit: 0, compact: 1, ...params })
    })
    assert.equal(res.status, 200)
    const data = await res.json()
    if (op === 'drive') timings.push(performance.now() - t)
    return data
  }
  try {
    const a = await api(0, 'create', { rockets: true })
    code = a.code
    assert(!seen.has(code))
    seen.add(code)
    const b = await api(1, 'join')
    const ids = [a.id, b.id].sort()
    const { start } = await api(0, 'go', { fill: false })
    await wait(start - Date.now() + 120)
    const ticks = [0, 0]
    const last = await Promise.all(
      [0, 1].map(async (i) => {
        let own
        for (let n = 0; n < 16; n++) {
          const from = ticks[i],
            end = Math.min(from + 600, Math.floor((Date.now() - start) * 0.12))
          if (end <= from) {
            await wait(75)
            continue
          }
          const inputs = Array.from(
            { length: end - from },
            (_, j) =>
              100 |
              (i === 0 && from + j >= 52 && from + j < 220
                ? 1024
                : i === 1 && index === 1 && from + j >= 205
                  ? 2048
                  : 0)
          )
          const d = await api(i, 'drive', { from, inputs })
          assert.equal(d.code, code)
          assert.deepEqual(d.players.map((p) => p.id).sort(), ids)
          own = d.players.find((p) => p.id === d.id)
          ticks[i] = own.tick
          if (own.tick > 615) break
          await wait(155)
        }
        return own.arsenal
      })
    )
    console.log(
      'Room',
      index + 1,
      ticks,
      'shots',
      last[0].fired,
      'hits',
      last[1].received,
      'blocks',
      last[1].blocks
    )
    assert(last[0].fired > 0)
    assert(index === 0 ? last[1].received > 0 : last[1].blocks > 0)
  } finally {
    if (code) await Promise.allSettled([0, 1].map((i) => api(i, 'leave')))
  }
}
await Promise.all([run(0), run(1)])
timings.sort((a, b) => a - b)
console.log(
  timings.length,
  'packets',
  [0.5, 0.95, 1].map((p) => Math.round(timings[Math.ceil(p * timings.length) - 1]))
)
