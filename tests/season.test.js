import test from 'node:test'
import { strict as assert } from 'node:assert'
import { Race, STEP, lanes, clamp } from '../src/race.js'
import { tracks } from '../src/course.js'
import { readSeason, table, complete } from '../src/cup.js'
import { dailyRace, medal } from '../src/daily.js'

function drive(g) {
  while (!g.player.finish && g.time < 120) {
    const row = g.layout.find((r) => r.s > g.player.s - 6)
    const offset = (row ? lanes[row.lane] : 0) - g.player.x - 0.09 * g.player.vx
    g.step(STEP, { steer: clamp(offset * 0.5, -1, 1), boost: true })
  }
  assert.ok(g.player.finish > 0)
}
test('Cup survives a reload between each race', () => {
  let profile = readSeason({})
  for (const v of tracks.slice(0, 24).keys()) {
    const g = new Race(v)
    g.cup = true
    drive(g)
    complete(profile, g)
    profile = readSeason(JSON.parse(JSON.stringify(profile)))
    assert.equal(profile.rounds.length, v + 1)
    assert.equal(table(profile.rounds)[0].score, 25 * (v + 1))
  }
  assert.equal(profile.wins, 24)
  assert.equal(profile.cups, 1)
  assert.ok(profile.xp >= 800)
})
test('Last race breaks ties and corrupt orders are discarded', () => {
  assert.equal(
    table([
      [0, 1, 2, 3],
      [1, 0, 2, 3]
    ])[0].i,
    1
  )
  assert.deepEqual(readSeason({ rounds: [[0, 0, 1, 2]] }).rounds, [])
})
test('Daily course changes at midnight UTC and supports all environments', () => {
  const start = Date.UTC(2026, 0, 1)
  const day = 86400000
  const first = dailyRace(undefined, start)
  assert.deepEqual(first.layout, dailyRace(undefined, start + day - 1).layout)
  assert.notDeepEqual(first.layout, dailyRace(undefined, start + day).layout)
  for (let i = 0; i < 8; i++) {
    const g = dailyRace(undefined, start + i * day)
    drive(g)
    assert.ok(g.player.finish <= 25)
    g.reset()
    assert.equal(g.player.s, 0)
  }
  assert.deepEqual([22, 25, 29, 30].map(medal), ['Gold', 'Silber', 'Bronze', 'Ziel erreicht'])
})
