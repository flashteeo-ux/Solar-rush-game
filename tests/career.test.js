import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readCareer, award, trophyCount, contractsScreen } from '../src/career.js'
const sunday = Date.UTC(2026, 0, 4, 23, 59, 59)
const profile = () => ({ xp: 0, career: readCareer(null, sunday) })
const finish = () => ({
  track: { difficulty: 3, stunts: [{ type: 'loop' }, { type: 'jump' }] },
  player: { finish: 21 },
  hits: 0,
  pads: 15,
  maxSpeed: 465,
  field: Array(14),
  position: 1,
  chassis: 2,
  energy: 70
})
test('UTC contracts reset on midnight and Monday but lifetime trophies persist', () => {
  const p = profile()
  const g = finish()
  assert.ok(award(p, g, sunday) > 0)
  const next = readCareer(JSON.parse(JSON.stringify(p.career)), sunday + 1000)
  assert.equal(next.day.stats.finish, 0)
  assert.equal(next.week.stats.finish, 0)
  assert.equal(next.stats.finish, 1)
  const sat = readCareer(p.career, sunday - 86400000)
  assert.equal(sat.day.stats.finish, 0)
  assert.equal(sat.week.stats.finish, 1)
  assert.equal(trophyCount(next), trophyCount(p.career))
})
test('Only complete offline finishes count, once per run', () => {
  const p = profile()
  const g = finish()
  assert.equal(award(p, { ...g, online: true }, sunday), 0)
  assert.equal(award(p, { ...g, player: { finish: 0 } }, sunday), 0)
  const prize = award(p, g, sunday)
  assert.equal(award(p, g, sunday), 0)
  assert.equal(p.xp, prize)
  assert.equal(p.career.stats.pads, 15)
})
test('All 200 milestones can be earned and capped, including daily and weekly XP', () => {
  const p = profile()
  const modes = [
    {},
    { rule: 'team' },
    { rule: 'elimination' },
    { rule: 'boss' },
    { cup: true },
    { solo: true },
    { solo: true, daily: 2 }
  ]
  for (let j = 0; j < 190; j++) {
    for (const meta of modes) award(p, { ...finish(), chassis: j % 3, ...meta }, sunday)
  }
  assert.equal(trophyCount(p.career), 200)
  assert.equal(p.xp, 20 * 475 + 150 + 750)
  const reloaded = JSON.parse(JSON.stringify(p))
  assert.equal(award(reloaded, finish(), sunday), 0)
  contractsScreen(
    p,
    (name, html) => {
      assert.match(html, /200 \/ 200/)
      assert.equal(html.match(/class="earned"/g).length, 200)
    },
    sunday
  )
})
test('Invalid data is recovered without adopting unknown counters', () => {
  const c = readCareer({ stats: { pads: -5, finish: '9', secret: true }, day: null })
  assert.equal(trophyCount(c), 0)
  assert.equal(c.stats.secret, undefined)
})
