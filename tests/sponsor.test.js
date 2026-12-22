import test from 'node:test'
import assert from 'node:assert/strict'
import {
  readSponsor,
  sponsorAction,
  sponsorButton,
  sponsorReward,
  sponsorScreen
} from '../src/sponsor.js'
import { readWorkshop } from '../src/workshop.js'

function profile() {
  return { sponsor: readSponsor(), workshop: readWorkshop({ wing: 1, engine: 2, number: 42 }) }
}
const race = (patches) => ({ player: { finish: 80 }, pads: 3, position: 2, ...patches })

test('Invalid saves recover independently and keep valid pack ownership', () => {
  assert.deepEqual(readSponsor({ contract: -1, credits: Infinity, owned: [1, 'true', true] }), {
    contract: 1,
    credits: 0,
    owned: [false, false, true, false]
  })
  assert.deepEqual(readSponsor({ credits: -500, owned: 'bad' }), readSponsor())
})

test('Count only finished offline races once, applying just one selected sponsor', () => {
  const p = profile(),
    run = race()
  assert.equal(sponsorReward(p, race({ online: true })), 0)
  assert.equal(sponsorReward(p, race({ player: { finish: 0 } })), 0)
  assert.equal(sponsorReward(p, run), 105)
  assert.equal(sponsorReward(p, run), 0)
  assert.equal(sponsorAction(p, 'signSponsor', 0), true)
  assert.equal(sponsorReward(p, race({ solo: true })), 50)
  assert.equal(sponsorReward(p, race()), 125)
  assert.equal(sponsorAction(p, 'signSponsor', 2), true)
  assert.equal(sponsorReward(p, race({ combat: { hits: 1 } })), 50)
  assert.equal(sponsorReward(p, race({ combat: { hits: 2 } })), 150)
  assert.equal(p.sponsor.credits, 480)
})

test('Shop prevents overdrafts and allows free re-equipping after reload', () => {
  const p = profile()
  assert.equal(sponsorAction(p, 'sponsorPaint', 0), false)
  sponsorReward(p, race())
  for (const id of [-1, 0.1, '1', 99]) assert.equal(sponsorAction(p, 'sponsorPaint', id), false)
  assert.equal(sponsorAction(p, 'sponsorPaint', 0), true)
  assert.equal(p.sponsor.credits, 5)
  const equipped = readWorkshop(p.workshop)
  assert.deepEqual(equipped, p.workshop)
  assert.deepEqual([equipped.enabled, equipped.wing, equipped.engine, equipped.number], [true, 1, 2, 42])
  p.workshop.colors[0] = '#ffffff'
  p.sponsor = readSponsor(JSON.parse(JSON.stringify(p.sponsor)))
  assert.equal(sponsorAction(p, 'sponsorPaint', 0), true)
  assert.equal(p.sponsor.credits, 5)
  assert.deepEqual(p.workshop, equipped)
})

test('Garage and sponsor modal show current balance, active contract and available packs', () => {
  const p = profile()
  sponsorReward(p, race())
  assert.match(sponsorButton(p), /105 CR/)
  sponsorScreen(p, (_, html) => {
    assert.match(html, /105 CR/)
    assert.match(html, /Flux · Aktiv/)
    assert.equal(html.match(/disabled/g).length, 3)
    assert.match(html, /Kaufen · 100 CR/)
  })
})
