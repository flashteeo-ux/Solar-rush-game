import { test } from 'node:test'
import assert from 'node:assert/strict'
import { apexRecord, apexSave, itinerary, standings, weekId } from '../src/apex.js'
import { validateProfile } from '../src/profile.js'
import { tracks } from '../src/course.js'
test('Apex starts Monday UTC, rotates through all tracks with no duplicates per week', () => {
  const monday = Date.UTC(2026, 11, 21)
  assert.equal(weekId(monday), weekId(monday - 1) + 1)
  const all = new Set()
  for (let w = 2600; w < 2700; w++) {
    const ids = itinerary(w)
    assert.equal(new Set(ids).size, 3)
    for (const id of ids) {
      assert.ok(tracks[id])
      all.add(id)
    }
  }
  assert.equal(all.size, tracks.length)
})
test('Apex keeps best times in save and resets at the next event', () => {
  const week = weekId(),
    p = validateProfile({ apex: { week: week - 1, times: [20000, 31000, 45000] } })
  assert.equal(apexRecord(p, week - 1, 1, 15), false)
  assert.equal(apexRecord(p, week, 1, 48.8), true)
  assert.equal(apexRecord(p, week, 1, 50), false)
  assert.equal(apexRecord(p, week, 3, 25), false)
  assert.deepEqual(validateProfile(JSON.parse(JSON.stringify(p))).apex, {
    week,
    times: [null, 48800, null]
  })
  assert.deepEqual(apexSave({ week, times: [true, -100, Infinity] }).times, [null, null, null])
})
test('Apex standings favour complete tours then fastest total', () => {
  const row = (pilot, ms) => ({ pilot, ms, sr_pilots: { name: pilot } })
  assert.deepEqual(
    standings([row('X', 10), row('Y', 25), row('Z', 30), row('Z', 18), row('Y', 25)]).map((x) => x.name),
    ['Z', 'Y', 'X']
  )
})
