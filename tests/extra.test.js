import test from 'node:test'
import assert from 'node:assert/strict'
import { Race, STEP } from '../src/race.js'
import { extraStart, extraHud, extraResult, extraStep } from '../src/extra.js'

function race(rule) {
  const g = new Race(4)
  g.rule = rule
  extraStart(g)
  return g
}

test('Boss Rush counts each marker once and uses finish time for the last duel', () => {
  const g = race('rush')
  assert.match(extraHud(g), /Sable/)
  g.player.s = 1200
  extraStep(g, STEP)
  extraStep(g, STEP)
  assert.equal(g.extra.wins, 1)
  assert.match(extraHud(g), /Kira/)
  g.player.s = 2400
  g.enemies[1].s = 2450
  extraStep(g, STEP)
  assert.match(extraHud(g), /Apex/)
  g.player.s = 3600
  g.player.finish = 36
  g.enemies[2].finish = 36.001
  extraStep(g, STEP)
  assert.equal(g.modeWon, true)
  assert.match(extraResult(g), /2\/3/)
})

test('Cargo needs both the deadline and integrity, pads repair once', () => {
  for (const [hits, delay, won] of [
    [2, 0, true],
    [3, 0, false],
    [0, 0.1, false]
  ]) {
    const g = race('cargo')
    g.hits = hits
    g.pads = 1
    extraStep(g, STEP)
    extraStep(g, STEP)
    assert.equal(g.extra.integrity, Math.min(100, 108 - 25 * hits))
    g.player.finish = g.extra.deadline + delay
    extraStep(g, STEP)
    assert.equal(g.modeWon, won)
  }
})

test('Stunt scoring chains drift, pad and fast loop exit, then resets on damage or timeout', () => {
  const g = race('stunt')
  g.drifts++
  extraStep(g, STEP)
  g.pads++
  extraStep(g, STEP)
  g.player.s = 821
  g.player.v = 96
  extraStep(g, STEP)
  extraStep(g, STEP)
  assert.equal(g.extra.score, 150 + 200 + 750)
  g.hits++
  extraStep(g, STEP)
  assert.equal(g.extra.chain, 0)
  g.pads++
  extraStep(g, STEP)
  extraStep(g, 4.1)
  assert.equal(g.extra.chain, 0)
  g.player.finish = 36
  extraStep(g, STEP)
  assert.equal(g.modeWon, g.extra.goal <= 1200)
})

test('All three modes integrate with fixed race ticks and restart cleanly', () => {
  for (const rule of ['rush', 'cargo', 'stunt']) {
    const g = new Race(4)
    g.rule = rule
    g.reset()
    const start = extraHud(g)
    for (let i = 0; !g.player.finish && i < 120 * 80; i++) g.step(STEP, { boost: true })
    assert.ok(g.player.finish)
    assert.ok(extraResult(g))
    g.reset()
    assert.equal(extraHud(g), start)
  }
})
