// Deterministic reference laps to compare difficulty presets.
// Run with node tests/racecraft.mjs
import { Race, STEP, lanes, clamp } from '../src/race.js'
import { tracks } from '../src/course.js'

function simulate(index, skill, precise) {
  const g = new Race(index)
  g.skill = skill
  const p = g.player
  let steer = 0
  for (let tick = 0; !p.finish; tick++) {
    if (g.time > 180) throw Error('Kein Zieleinlauf auf ' + g.track.name)
    const row = g.layout.find((r) => r.s > p.s - 6)
    const offset = (row ? lanes[row.lane] : 0) - p.x
    if (precise) steer = clamp((offset - 0.09 * p.vx) * 0.5, -1, 1)
    else if (tick % Math.round(0.25 / STEP) === 0) steer = Math.abs(offset) < 2 ? 0 : Math.sign(offset)
    g.step(STEP, { steer, boost: precise })
  }
  return g.position
}

for (const [skill, precise] of [
  ['rookie', false],
  ['sport', true],
  ['elite', true]
]) {
  const ranks = tracks.map((_, index) => simulate(index, skill, precise))
  console.log(skill, precise ? 'Lenken und Turbo' : 'Einsteiger', {
    Rennen: ranks.length,
    Siege: ranks.filter((p) => p === 1).length,
    Podest: ranks.filter((p) => p <= 3).length,
    Durchschnitt: (ranks.reduce((total, p) => total + p, 0) / ranks.length).toFixed(2)
  })
}
