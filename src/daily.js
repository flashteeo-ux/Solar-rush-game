import { Race, layoutFor } from './race.js'
import { makeCourse } from './course.js'

export function dailyRace(emit, now = Date.now()) {
  const day = Math.floor(now / 86400000)
  // Keep the original daily rotation and date-specific records stable.
  const variant = ((day % 24) + 24) % 24
  const g = new Race(variant, emit, true)
  const length = 2400
  g.daily = day
  g.track = {
    ...g.track,
    name: 'Tagessprint',
    length,
    seed: Math.imul(day, 2654435761),
    // A clipped loop would abruptly roll the camera at the finish.
    stunts: g.track.stunts.filter((a) => a.s + a.length <= length - 180)
  }
  g.layout = layoutFor(variant, g.track)
  const base = g.course,
    phase = day * 1.785
  // Vary the new curves at their control points. The flight sections must
  // stay straight even on a daily course with a different set of bends.
  if (variant >= 4) g.course = makeCourse(variant, phase)
  else
    g.course = (s) => {
      const c = base(s)
      const angle = s / 87 + phase
      const a = 6 * (1 - Math.cos(s / 119))
      return {
        ...c,
        x: c.x + a * Math.sin(angle),
        dx: c.dx + (6 / 119) * Math.sin(s / 119) * Math.sin(angle) + (a / 87) * Math.cos(angle)
      }
    }
  g.reset()
  return g
}
export function medal(t) {
  return t <= 22 ? 'Gold' : t <= 25 ? 'Silber' : t <= 29 ? 'Bronze' : 'Ziel erreicht'
}
