import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Race, STEP, lanes, clamp } from '../src/race.js'
import { tracks } from '../src/course.js'
import { sampleReplay } from '../src/replay.js'
import { decodeDuel, encodeDuel, duelResult, duelTrace } from '../src/duel.js'
test('All 100 courses share the solo run without the profile or changes to timing', () => {
  for (let i = 0; i < tracks.length; i++) {
    const g = new Race(i, () => {}, true)
    g.chassis = i % 3
    while (!g.player.finish && g.time < 180) {
      const next = g.layout.find((e) => e.s > g.player.s - 6)
      g.step(STEP, {
        steer: clamp(((lanes[next?.lane] || 0) - g.player.x - 0.09 * g.player.vx) * 0.5, -1, 1),
        boost: true
      })
      sampleReplay(g)
    }
    const time = g.player.finish
    const code = encodeDuel(i, { time, replay: g.replay })
    assert.ok(code, tracks[i].name)
    assert.equal(encodeDuel(i, { time, replay: g.replay, key: 'ignored', username: 'ignored' }), code)
    const ghost = decodeDuel('https://example.org/#duell=' + code)
    g.duel = ghost
    const trace = duelTrace(g)
    assert.equal(trace.lead.length, 101)
    assert.ok(trace.lead.every((n) => n === 0))
    assert.equal(trace.sector, null)
    assert.equal(ghost.index, i)
    assert.equal(ghost.time, Math.round(time * 1000) / 1000)
    assert.equal(ghost.replay.length, g.replay.length)
    for (let n = 0; n < g.replay.length; n++)
      assert.ok(Math.abs(ghost.replay[n] - g.replay[n]) <= (n % 2 ? 4 : 0))
    assert.ok(ghost.splits.every((t, k) => Math.abs(t - g.splitTimes[k]) < 0.05))
    assert.equal(decodeDuel(code.slice(0, -2)), null)
    const changed = code.slice(0, 9) + (code[9] === 'B' ? 'A' : 'B') + code.slice(10)
    assert.equal(decodeDuel(changed), null)
  }
})
test('Malformed invites and unfinished recordings cannot become ghosts', () => {
  for (const s of [
    '',
    'abc',
    'sr1-zz',
    'sr1-a.'.repeat(20),
    null,
    42,
    {},
    '#duell=sr1-' + 'a'.repeat(50000),
    'sr1-' + btoa('0'.repeat(100))
  ])
    assert.equal(decodeDuel(s), null)
  assert.equal(encodeDuel(999, null), null)
  assert.equal(encodeDuel(0, { time: 1, replay: Array(26).fill(0) }), null)
  assert.equal(encodeDuel(0, { time: 40, replay: null }), null)
})
test('Results compare the displayed milliseconds', () => {
  assert.equal(duelResult(40.0013, 40.001).title, 'Gleichstand')
  assert.equal(duelResult(40.0016, 40.001).margin, '0,001 s Rückstand')
  assert.equal(duelResult(39.96, 40.001).margin, '0,041 s Vorsprung')
})

test('Training focuses on the greatest sector loss even if the winner led throughout', () => {
  const tape = (distances) => distances.flatMap((s) => [s * 10, 0])
  const ref = { replay: tape([0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100]), time: 10 / 12 }
  const g = {
    track: { length: 100 },
    duel: ref,
    player: { finish: 9 / 12 },
    replay: tape([0, 12, 24, 36, 48, 60, 72, 84, 92, 100])
  }
  const trace = duelTrace(g)
  assert.ok(trace.lead.every((v) => v >= 0))
  assert.equal(trace.sector, 4)
  assert.equal(trace.lead.at(-1), 83)
})
