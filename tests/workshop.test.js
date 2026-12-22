import test from 'node:test'
import { strict as assert } from 'node:assert'
import { Group, MeshBasicMaterial } from 'three'
import { customParts } from '../src/bodykits.js'
import { liveries, readWorkshop } from '../src/workshop.js'
test('Fifty named finishes can be customized independently of one another', () => {
  assert.equal(liveries.length, 50)
  assert.equal(new Set(liveries.map((p) => p.name)).size, 50)
  assert.equal(new Set(liveries.map((p) => p.colors.join('/'))).size, 50)
  for (const [preset, finish] of liveries.entries()) {
    const profile = readWorkshop({ enabled: true, preset, number: 99, engine: 1, wing: 2 })
    assert.deepEqual(profile.colors, finish.colors)
    assert.equal(profile.colors.length, 4)
    for (const hex of profile.colors) assert.match(hex, /^#[a-f0-9]{6}$/)
    profile.colors[0] = '#ddffee'
    assert.notDeepEqual(profile.colors, finish.colors)
    assert.deepEqual(readWorkshop(JSON.parse(JSON.stringify(profile))), profile)
  }
})
test('Invalid garage settings use safe stock values', () => {
  const bad = {
    wing: -1,
    engine: 3,
    preset: 50,
    enabled: 1,
    number: '07',
    colors: ['bad', '#123', null, '#fffffx']
  }
  assert.deepEqual(readWorkshop(bad), readWorkshop())
  assert.equal(readWorkshop({ number: 0 }).number, 0)
})
test('Optional wing and nozzle meshes use finite geometry, mirror evenly and are cached per ship', () => {
  const model = new Group()
  const materials = Object.fromEntries(
    ['Carbon', 'Amber', 'Porcelain', 'Vermilion', 'Plasma', 'Titanium'].map((key) => [
      key,
      new MeshBasicMaterial()
    ])
  )
  const equip = customParts(model, materials)
  for (let i = 0; i < 2; i++)
    for (let engine = 0; engine <= 2; engine++)
      for (let wing = 0; wing <= 2; wing++) {
        equip({ wing, engine })
        assert.equal(
          model.children.filter((c) => c.visible).length,
          Number(wing > 0) + Number(engine > 0)
        )
      }
  equip(null)
  assert.ok(model.children.every((c) => !c.visible))
  assert.equal(model.children.length, 4)
  model.traverse((o) => {
    if (!o.isMesh) return
    assert.ok(Object.values(materials).includes(o.material))
    const g = o.geometry
    g.computeBoundingBox()
    assert.ok(g.attributes.position.array.every(Number.isFinite))
    assert.ok(g.attributes.normal.array.every(Number.isFinite))
    assert.equal(g.boundingBox.min.x, -g.boundingBox.max.x)
    assert.ok(g.boundingBox.max.x < 3.3)
  })
})
