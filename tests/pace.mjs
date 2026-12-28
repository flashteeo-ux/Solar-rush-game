// Recalibrate after physics or track changes with node tests/pace.mjs --write.
// Same fixed step, equipment and starting energy as the player's training run.
import { writeFile, readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { tracks } from '../src/course.js'
import { PracticeRace, trainingPath } from '../src/practice.js'
import { STEP, clamp, lanes } from '../src/race.js'
const times = []
let hits = 0,
  missed = 0
for (let i = 0; i < tracks.length; i++) {
  for (let sector = 1; sector <= 4; sector++) {
    const g = new PracticeRace(i, sector)
    const path = trainingPath(g)
    let slowest = 0
    for (let chassis = 0; chassis < 3; chassis++) {
      g.chassis = chassis
      // If a tight double lane change needs more lead, try again with
      // earlier steering and finally ease off the turbo.
      for (const lead of [0.14, 0.23, 0.29, 0.34, 0.4, 0.48, 0]) {
        g.reset()
        const p = g.player
        while (!p.finish && g.time < 90) {
          const goal = lead
            ? path(p.s + p.v * lead)
            : lanes[g.layout.find((e) => e.s > p.s - 4)?.lane ?? 1]
          const steer = clamp((goal - p.x - 0.115 * p.vx) * 0.47, -1, 1)
          g.step(STEP, { steer, boost: true, brake: !lead && Math.abs(goal - p.x) > 10 })
        }
        assert.ok(p.finish)
        if (!g.hits && g.pads === g.layout.filter((e) => e.pad).length) break
      }
      if (g.hits || g.pads !== g.layout.filter((e) => e.pad).length)
        console.log(
          'miss',
          i,
          sector,
          chassis,
          g.hits,
          g.layout.filter((x) => x.hit || (x.pad && !x.used)).map((e) => [e.s, e.lane])
        )
      hits += g.hits
      missed += g.layout.filter((e) => e.pad).length - g.pads
      slowest = Math.max(slowest, g.player.finish)
    }
    // Round the hardest target up to a tenth, with 2% for human reaction.
    times.push(Math.ceil(slowest * 10.2) * 100)
  }
}
console.log(
  times.length,
  'targets, 3 hulls each, collisions',
  hits,
  'missed pads',
  missed,
  'range',
  Math.min(...times),
  Math.max(...times)
)
assert.equal(hits, 0)
assert.equal(missed, 0)
const path = new URL('../src/practice-targets.json', import.meta.url)
if (process.argv.includes('--write')) await writeFile(path, JSON.stringify(times) + '\n')
else assert.deepEqual(JSON.parse(await readFile(path)), times)
