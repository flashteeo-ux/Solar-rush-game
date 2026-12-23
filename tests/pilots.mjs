// Fixed player commands, 30 seconds per course. Count new contact episodes,
// not the number of physics ticks spent touching another hull.
import { Race, STEP } from '../src/race.js'
import { initCombat, tickCombat } from '../src/combat.js'
for (const mode of ['sport', 'elite', 'rocket']) {
  let metres = 0,
    contacts = 0,
    walls = 0,
    pads = 0,
    waste = 0
  const courses = [0, 1, 2, 3, 4, 8, 14, 25, 36, 52, 73, 99]
  for (const track of courses) {
    const g = new Race(track)
    g.skill = mode === 'elite' ? 'elite' : 'sport'
    if (mode === 'rocket') initCombat(g)
    const separate = g.separate
    g.separate = function (a, b) {
      if (
        !a.finish &&
        !b.finish &&
        Math.abs(a.s - b.s) < 6.6 &&
        ((a.s - b.s) / 6.6) ** 2 + ((a.x - b.x) / 4.85) ** 2 < 1
      ) {
        if (g.time - (a.touch ?? -1) > 0.3 && g.time - (b.touch ?? -1) > 0.3) contacts++
        a.touch = b.touch = g.time
      }
      separate.call(g, a, b)
    }
    for (let t = 0; t < 30 / STEP; t++) {
      const cmd = {
        steer: Math.sin(t / 116) * 0.35,
        boost: t % 360 < 120,
        fire: true,
        shield: t % 820 < 15
      }
      g.step(STEP, cmd)
      for (const r of g.enemies) {
        if (r.immune === 1) walls++
        if (r.padTimer > 0.84 && !r.onPad) pads++
        r.onPad = r.padTimer > 0.84
        if (
          r.boost &&
          !r.padTimer &&
          g.field.some(
            (o) => o !== r && !o.finish && o.s > r.s && o.s - r.s < 11 && Math.abs(o.x - r.x) < 3.5
          )
        )
          waste += STEP
      }
      if (g.combat) tickCombat(g, STEP, cmd)
    }
    for (const r of g.enemies) metres += Math.min(r.s, g.track.length)
  }
  console.log(mode, {
    metres: Math.round(metres / (courses.length * 13)),
    contacts,
    walls,
    pads,
    blockedBoostSeconds: Math.round(waste)
  })
}
