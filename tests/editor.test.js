import test from 'node:test'
import assert from 'node:assert/strict'
import { createDraft, shareCode, parseCode, place, customRace } from '../src/editor.js'
import { tracks } from '../src/course.js'
import { STEP } from '../src/race.js'
test('Seeded editor codes round-trip across all worlds', () => {
  for (const v of tracks.keys()) {
    for (const seed of [0, 999999]) {
      const d = createDraft(v, seed)
      const code = shareCode(d)
      assert.equal(shareCode(parseCode(code.toLowerCase())), code)
      assert.deepEqual(
        parseCode(code).rows.map((r) => r.s),
        d.rows.map((r) => r.s)
      )
    }
  }
})
test('Editor protects loop gates, open lane and pad, rejects invalid codes', () => {
  const d = createDraft(4)
  assert.equal(place(d, 0, 0, 'wall'), '')
  assert.equal(place(d, 0, 2, 'wall'), '')
  assert.ok(place(d, 0, 1, 'wall'))
  assert.ok(
    place(
      d,
      d.rows.findIndex((r) => r.s > 300 && r.s < 820),
      1,
      'wall'
    )
  )
  const code = shareCode(d)
  for (const input of [
    null,
    {},
    'SR4-10-3',
    '<script>',
    code.slice(0, -1),
    code + '0',
    'a'.repeat(2000)
  ])
    assert.throws(() => parseCode(input))
  d.rows[0].walls = [0, 1, 2]
  assert.throws(() => parseCode(shareCode(d)))
  d.rows[0].walls = [1]
  assert.throws(() => parseCode(shareCode(d)))
})
test('Custom time trial resets hit flags and does not mutate the draft', () => {
  const d = createDraft(4)
  place(d, 0, 1, 'wall')
  const g = customRace(d)
  const code = shareCode(d)
  assert.ok(g.solo && g.custom)
  for (let i = 0; i < 11000 && !g.player.finish; i++) g.step(STEP)
  assert.ok(g.player.finish > 0 && g.layout[0].hit)
  g.reset()
  assert.equal(g.layout[0].hit, false)
  assert.deepEqual(g.layout[0].walls, [1])
  assert.equal(shareCode(d), code)
})
