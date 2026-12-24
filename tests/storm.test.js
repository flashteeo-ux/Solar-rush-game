import test from 'node:test'
import assert from 'node:assert/strict'
import { Race, STEP, lanes } from '../src/race.js'
import { season, prize, standing, fork } from '../src/storm.js'
import { capture, playback } from '../src/reel.js'
test('storm points reward each rank once and expire next month', () => {
  const p = { storm: season(), sponsor: { credits: 0 } }
  const g = { position: 1, variant: 4, extra: { breaks: 5 } }
  assert.equal(prize(p, g).credits, 150)
  assert.equal(prize(p, g).credits, 0)
  for (let i = 0; i < 10; i++) {
    g.variant = i
    prize(p, g)
  }
  assert.equal(standing(p.storm).name, 'Legende')
  assert.equal(p.sponsor.credits, 750)
  assert.equal(standing(season({ ...p.storm, month: '2001-01' })).points, 0)
})
test('storm only allows boosted breaches, bonus lane charges separately', () => {
  for (const rule of ['storm', 'classic']) {
    const g = new Race(4)
    g.rule = rule
    g.reset()
    const e = g.layout.find((e) => fork(e) >= 0)
    g.player.s = e.s
    g.player.x = lanes[e.walls[0]]
    g.step(STEP, { boost: true })
    assert.equal(g.hits, rule === 'storm' ? 0 : 1)
    if (rule === 'storm') assert.equal(g.extra.breaks, 1)
    g.reset()
    g.player.s = e.s
    g.player.x = lanes[fork(e)]
    g.energy = 10
    g.step(STEP)
    assert.equal(Math.floor(g.energy), rule === 'storm' ? 55 : 10)
  }
})
test('highlight is bounded, interpolated and isolated from simulation', () => {
  const g = new Race(4)
  g.reel = []
  for (let i = 0; i < 1400; i++) {
    capture(g)
    g.step(STEP)
  }
  assert.equal(g.reel.length, 241)
  const r = playback(g, 7)
  assert.ok(r.cockpit && r.player.s < g.player.s)
  assert.equal(playback(g, 20), null)
})
