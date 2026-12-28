import test from 'node:test'
import assert from 'node:assert/strict'
import { DriveWindow } from '../src/netstate.js'
import { initNetCombat, previewCombat, onlineEffects, reconcile } from '../src/netcombat.js'
import { Race } from '../src/race.js'
import { arsenal } from '../server/rockets.js'
import { credentials } from '../src/registration.js'
test('Registration codes tolerate formatting but reject truncation and invalid input', () => {
  const original = 'a'.repeat(16) + 'b'.repeat(32)
  assert.deepEqual(credentials(original), credentials(original.toUpperCase().match(/.{8}/g).join('- ')))
  for (const invalid of [original.slice(1), original + '0', 'z'.repeat(48), ''])
    assert.throws(() => credentials(invalid))
})
test('Overlapping requests do not rewind progress after reordering', () => {
  const link = new DriveWindow()
  assert.equal(link.period(true), 100)
  const one = link.send(0),
    two = link.send(130)
  assert.equal(link.receive(two, 550, 31, 0), true)
  assert.equal(link.receive(one, 720, 12, 31), false)
  assert.equal(link.inflight, 0)
  assert.equal(link.period(true), 292)
})
test('Shield and shot appear before a round trip, no duplicate effects on confirmation', () => {
  const events = [],
    g = new Race(4, (name) => events.push(name), true)
  initNetCombat(g)
  const target = { id: 'b', s: g.player.s + 15, x: 0, target: {} }
  g.enemies = [target]
  g.online = { id: 'a', players: [{ id: 'a' }, { id: 'b' }] }
  onlineEffects(g, 0)
  previewCombat(g, 3072, 1)
  previewCombat(g, 3072, 2)
  g.time = 0.02
  onlineEffects(g, 0.02)
  assert.equal(g.combat.ammo, 2)
  assert.ok(g.combat.shield > 1)
  assert.equal(g.combat.shots.length, 1)
  const snapshot = { player: { ...g.player }, time: 0.02 }
  const me = {
    tick: 2,
    arsenal: { ...arsenal(), fired: 1, ammo: 2, shieldEnd: 145, ready: 181, recharge: 745 }
  }
  reconcile(g, { snapshot, players: [] }, me, [])
  assert.deepEqual(events, ['shield', 'fire'])
  assert.equal(g.combat.pendingShot, null)
  assert.equal(g.combat.pendingShield, 0)
  assert.equal(g.combat.ammo, 2)
})
test('Rejected provisional shot restores ammo after acknowledgement', () => {
  const g = new Race(4, () => {}, true)
  initNetCombat(g)
  g.combat.target = { id: 'b' }
  previewCombat(g, 1024, 5)
  assert.equal(g.combat.ammo, 2)
  const data = { snapshot: { player: { ...g.player } }, players: [] }
  reconcile(g, data, { tick: 4, arsenal: arsenal() }, [])
  assert.equal(g.combat.ammo, 2)
  reconcile(g, data, { tick: 5, arsenal: arsenal() }, [])
  assert.equal(g.combat.ammo, 3)
})
test('steady high latency allows faster snapshots, jitter restores conservative window', () => {
  const link = new DriveWindow()
  for (let i = 0; i < 5; i++) link.receive(link.send(i * 300), 600, i, 0)
  assert.equal(link.period(true), 200)
  assert.equal(link.capacity(), 3)
  assert.equal(link.capacity(true), 4)
  link.receive(link.send(1800), 3000, 6, 5)
  assert.equal(link.capacity(), 2)
})
test('stable links ramp up gradually and keep an emergency slot', () => {
  const link = new DriveWindow()
  for (let i = 1; i <= 12; i++) link.receive(link.send(i * 100), 380, i, i - 1)
  assert.equal(link.capacity(), 4)
  assert.equal(link.capacity(true), 5)
  assert.equal(link.period(true), 100)
  link.receive(link.send(1300), 2500, 13, 12)
  assert.equal(link.capacity(), 2)
})

test('Drive timers survive rapid input edges and reclaim bounded WebSocket jitter', () => {
  const w = new DriveWindow()
  w.send(0)
  assert.equal(w.plan(7, true, true, false), 31)
  assert.equal(w.plan(10, true, true, false), null)
  assert.equal(w.plan(12, true, true, true), 20)
  assert.equal(w.plan(39, true, true, true), null)
  w.send(40)
  assert.equal(w.plan(42, true, true, false), null)
  w.receive(1, 40, 4, 0)
  assert.equal(w.plan(45, true, true, false), 27)
  assert.equal(w.due, 72)
  w.send(150)
  w.receive(2, 110, 6, 4)
  assert.equal(w.plan(150, true, true, false), 38)
  w.send(193)
  w.receive(3, 43, 9, 6)
  assert.equal(w.plan(193, true, false, false), 100)
})
