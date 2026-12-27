import test from 'node:test'
import { strict as assert } from 'node:assert'
import { Group, MeshBasicMaterial } from 'three'
import { customParts } from '../src/bodykits.js'
import { liveries, readWorkshop, dressRivals } from '../src/workshop.js'
test('120 named finishes can be customized independently of one another', () => {
  assert.equal(liveries.length, 120)
  assert.equal(new Set(liveries.map((p) => p.name)).size, 120)
  assert.equal(new Set(liveries.map((p) => p.colors.join('/'))).size, 120)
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
    engine: 4,
    preset: 120,
    airframe: 27,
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
    for (let engine = 0; engine <= 3; engine++)
      for (let wing = 0; wing <= 3; wing++) {
        equip({ wing, engine })
        assert.equal(
          model.children.filter((c) => c.visible).length,
          Number(wing > 0) + Number(engine > 0)
        )
      }
  equip(null)
  assert.ok(model.children.every((c) => !c.visible))
  assert.equal(model.children.length, 6)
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

test('26 custom airframes have separate, mirrored meshes and survive profile import', () => {
  const model = new Group()
  const equip = customParts(model, {})
  for (let airframe = 1; airframe <= 26; airframe++) {
    const setup = readWorkshop({ enabled: true, preset: 79, airframe })
    assert.equal(readWorkshop(JSON.parse(JSON.stringify(setup))).airframe, airframe)
    equip(setup)
    const visible = model.children.filter((c) => c.visible)
    assert.equal(visible.length, 1)
    assert.equal(visible[0].name, 'hull' + airframe)
    visible[0].traverse((o) => {
      if (!o.isMesh) return
      const g = o.geometry
      g.computeBoundingBox()
      assert.ok(g.attributes.position.array.every(Number.isFinite))
      assert.ok(g.attributes.normal.array.every(Number.isFinite))
      assert.equal(g.boundingBox.min.x, -g.boundingBox.max.x)
    })
  }
  equip(null)
  assert.ok(model.children.every((c) => !c.visible))
})

import { cars, firstCar, models } from '../src/airframes.js'
import { carPanels } from '../src/cars.js'
import { validateProfile } from '../src/profile.js'
import { encodeLook, decodeLook, validLook } from '../src/finish-code.js'
import { raceApi } from '../server/api.js'
import { openDB } from '../server/sqlite.js'

test('The ten cars preserve IDs, paint, levels and podiums across profile imports', () => {
  assert.equal(firstCar, 17)
  assert.equal(cars.length, 10)
  assert.equal(new Set(models).size, 27)
  const silhouettes = new Set()
  for (const [index] of cars.entries()) {
    const airframe = firstCar + index
    for (const lite of [false, true]) {
      const triangles = carPanels(airframe, lite)
      const positions = triangles.flatMap(([, a, b, c]) => [...a, ...b, ...c])
      assert.ok(positions.every(Number.isFinite))
      if (lite) silhouettes.add(JSON.stringify(positions))
    }
    const p = validateProfile({
      workshop: { enabled: true, airframe, preset: 80 + index, pigment: 3 + (index % 3) }
    })
    p.logbook.xp[airframe] = 420
    p.mastery[airframe] = [4, 7]
    const saved = validateProfile(JSON.parse(JSON.stringify(p)))
    assert.equal(saved.workshop.airframe, airframe)
    assert.equal(saved.workshop.pigment, 3 + (index % 3))
    assert.equal(saved.logbook.xp[airframe], 420)
    assert.deepEqual(saved.mastery[airframe], [4, 7])
    assert.deepEqual(saved.workshop.colors, liveries[80 + index].colors)
  }
  assert.equal(silhouettes.size, 10)
  const legacy = validateProfile({
    workshop: { enabled: true, airframe: 14, preset: 79 },
    logbook: { xp: [300] }
  })
  assert.equal(models[legacy.workshop.airframe], 'Eclipse X')
  assert.equal(legacy.logbook.xp[0], 300)
  assert.equal(legacy.logbook.xp[26], 0)
  assert.equal(liveries[legacy.workshop.preset].name, 'Pulsar GT')
  assert.equal(validLook('a'.repeat(24) + '00600'), false)
})
test('Team race server delivers the new cars and effects to spectators', async (t) => {
  const db = openDB()
  t.after(() => db.close())
  for (const [index] of cars.entries()) {
    const key = (index + 1).toString(16).repeat(64)
    const send = (op, now, options = {}) => raceApi(db, { op, key, kit: 0, track: 4, ...options }, now)
    const { code, id } = await send('create', 100000, { rockets: true, squad: true })
    const { start } = await send('go', 100200, { code })
    const airframe = index + firstCar
    const workshop = readWorkshop({
      enabled: true,
      preset: 110 + index,
      airframe,
      pigment: 3 + (index % 3),
      wing: 1,
      engine: 2,
      number: 35
    })
    await send('drive', start + 100, {
      code,
      from: 0,
      inputs: [100, 100],
      airframe,
      look: encodeLook({ workshop })
    })
    const watch = await send('watch', start + 125, { code, key: 'f'.repeat(64) })
    const player = watch.players.find((p) => p.id === id).p
    assert.equal(player.airframe, airframe)
    const { preset, ...visuals } = workshop
    assert.deepEqual(decodeLook(player.look, player.airframe), visuals)
  }
})
test('A car in a local race brings four other factory cars without changing the online grid', () => {
  const workshop = readWorkshop({ enabled: true, airframe: 25 })
  const game = { variant: 99, rule: 'classic', enemies: Array.from({ length: 13 }, () => ({ kit: 2 })) }
  dressRivals({ ...game, online: {} }, workshop)
  assert.ok(game.enemies.every((p) => !p.look))
  dressRivals(game, workshop)
  const others = game.enemies.filter((p) => p.look)
  assert.equal(new Set(others.map((p) => p.airframe)).size, 4)
  assert.ok(others.every((p) => p.airframe !== 25 && p.kit === 2 && validLook(p.look)))
})
