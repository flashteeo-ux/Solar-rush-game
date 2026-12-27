import test from 'node:test'
import assert from 'node:assert/strict'
import { validateProfile } from '../src/profile.js'
import { selectModel, readWorkshop } from '../src/workshop.js'

test('A legacy workshop survives a visit to a new car, reload and profile import', () => {
  const old = readWorkshop({
    enabled: true,
    airframe: 5,
    preset: 38,
    number: 83,
    engine: 2,
    wing: 3,
    colors: ['#ffecca']
  })
  const p = validateProfile({ workshop: old })
  assert.ok(selectModel(p, 25))
  assert.equal(p.workshop.preset, 88)
  p.workshop.colors[1] = '#222222'
  p.workshop.number = 19
  p.favorites.push(25, 5)
  const imported = validateProfile(JSON.parse(JSON.stringify(p)))
  assert.ok(selectModel(imported, 5))
  assert.deepEqual(imported.workshop, old)
  imported.workshop.colors[1] = '#999999'
  assert.ok(selectModel(imported, 25))
  assert.equal(imported.workshop.colors[1], '#222222')
  assert.equal(imported.workshop.number, 19)
  assert.deepEqual(imported.favorites, [5, 25])
})
test('Workshop copies the current paint only on the first visit to a model', () => {
  const p = validateProfile({ workshop: { enabled: true, airframe: 17, preset: 115 } })
  selectModel(p, 22, true)
  assert.equal(p.workshop.preset, 115)
  p.workshop.colors[0] = '#ffffff'
  selectModel(p, 17, true)
  assert.notEqual(p.workshop.colors[0], '#ffffff')
  selectModel(p, 22)
  assert.equal(p.workshop.colors[0], '#ffffff')
})
test('Malformed collection data cannot unlock models or transfer master paint', () => {
  const valid = readWorkshop({ enabled: true, airframe: 17, pigment: 2 })
  const designs = Array.from({ length: 30 }, (_, airframe) => ({ ...valid, airframe }))
  designs[3] = valid
  const p = validateProfile({ favorites: [null, -1, 2, 2, 16, 15, 26, 27, 0.5, '5'], designs })
  assert.deepEqual(p.favorites, [2, 26])
  assert.equal(p.designs.length, 27)
  for (const id of [15, 16, 3]) assert.equal(p.designs[id], null)
  for (const id of [15, 16, -1, '2', 1.5, 27]) assert.equal(selectModel(p, id), false)
  selectModel(p, 17)
  assert.equal(p.workshop.pigment, 0)
  p.mastery[17] = [1, 3, 5, 7, 9]
  p.workshop.pigment = 2
  selectModel(p, 18, true)
  assert.equal(p.workshop.pigment, 0)
  selectModel(p, 17)
  assert.equal(p.workshop.pigment, 2)
})
