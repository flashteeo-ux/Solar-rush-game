import test from 'node:test'
import assert from 'node:assert/strict'
import { Race, STEP } from '../src/race.js'
import { stages, available, finishFlux, total, readFlux } from '../src/flux.js'
import { validateProfile } from '../src/profile.js'
import { analysisFor, improveSectors, readSectors } from '../src/sector.js'

test('Flux league: all gates reachable, rewards paid only once and retained', () => {
  const profile = validateProfile({})
  assert.equal(available(profile.flux, 4), false)
  assert.equal(available(profile.flux, 8), false)
  assert.deepEqual(readFlux([{ ms: -1, mask: 7 }])[0], { ms: 0, mask: 0, rings: 0 })
  for (const [i, v] of stages.entries()) {
    assert.ok(available(profile.flux, i))
    const g = new Race(v)
    g.fluxStage = i
    g.reset()
    g.skill = 'sport'
    assert.equal(g.field.length, 2)
    assert.equal(g.flux.gates.length, 10)
    assert.ok(g.flux.gates[9].s > g.track.length * 0.85)
    while (!g.player.finish && g.time < 190) {
      const a = g.layout.find((r) => r.s > g.player.s - 6),
        ring = g.flux.gates[g.flux.you.next]
      const goal = ring && (!a || ring.s <= a.s) && ring.s - g.player.s < 158 ? ring : a
      g.step(STEP, {
        steer: ((goal?.lane ?? 1) - 1) * 6.75 - g.player.x - g.player.vx * 0.12,
        boost: true
      })
    }
    assert.ok(g.player.finish)
    assert.equal(g.flux.you.hits, 10, 'stage ' + i)
    assert.equal(g.flux.you.bursts, 3)
    assert.ok(g.flux.rival.hits > 0)
    assert.equal(g.position, 1)
    assert.equal(finishFlux(profile, g).cr, 225)
    assert.equal(finishFlux(profile, g).cr, 0)
  }
  assert.equal(total(validateProfile(JSON.parse(JSON.stringify(profile))).flux), 36)
})
test('sector ideal and largest loss are specific to each mode', () => {
  const first = readSectors(null, { time: 40, splits: [10, 20, 30] })
  const raceSectors = [improveSectors(first, { time: 40, splits: [9, 21, 31] })]
  const g = { variant: 0, rule: 'classic', player: { finish: 40 }, splitTimes: [9, 21, 31] }
  assert.deepEqual(analysisFor(g, { raceSectors }), { ideal: 38, sector: 2, loss: 2 })
  assert.equal(analysisFor({ ...g, solo: true }, { raceSectors }), null)
})
