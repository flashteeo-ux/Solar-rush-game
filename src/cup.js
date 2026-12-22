import { tracks } from './course.js'
import { challengesFor } from './challenges.js'
import { rivalNames } from './ai.js'
export const cupLength = 24
export const pilots = ['Du', ...rivalNames]
const points = [25, 20, 16, 13, 11, 9, 8, 7, 6, 5, 4, 3, 2, 1]
export function readSeason(saved) {
  const rounds = saved.rounds
  const valid =
    Array.isArray(rounds) &&
    rounds.length <= cupLength &&
    rounds.every(
      (row) =>
        Array.isArray(row) && row.length === pilots.length && pilots.every((_, i) => row.includes(i))
    )
  const stat = (k) => (Number.isSafeInteger(saved[k]) && saved[k] > 0 ? saved[k] : 0)
  return {
    rounds: valid ? rounds : [],
    stars: tracks.map((_, i) => (Number.isInteger(saved.stars?.[i]) ? saved.stars[i] & 7 : 0)),
    xp: stat('xp'),
    wins: stat('wins'),
    starts: stat('starts'),
    cups: stat('cups'),
    chassis: [1, 2].includes(saved.chassis) ? saved.chassis : 0,
    wide: saved.wide === true
  }
}
export function table(rounds) {
  const rows = pilots.map((name, i) => ({ name, i, score: 0 }))
  for (const order of rounds) order.forEach((id, j) => (rows[id].score += points[j]))
  const final = rounds.at(-1)
  return rows.sort(
    (a, b) => b.score - a.score || (final ? final.indexOf(a.i) - final.indexOf(b.i) : a.i - b.i)
  )
}
export function complete(profile, g) {
  let xp = 50 + g.pads * 5 + (g.solo ? 0 : points[g.position - 1] * 4)
  if (g.daily) {
    if (g.player.finish <= 25) xp += 50
  } else {
    const i = g.variant
    challengesFor(i).forEach(({ test }, j) => {
      if (!(profile.stars[i] & (1 << j)) && test(g)) {
        profile.stars[i] |= 1 << j
        xp += 50
      }
    })
  }
  profile.xp += xp
  profile.starts++
  if (
    !g.solo &&
    (['team', 'boss', 'elimination', 'rush', 'cargo', 'stunt'].includes(g.rule)
      ? g.modeWon
      : g.position === 1)
  )
    profile.wins++
  if (g.cup && profile.rounds.length === g.variant) {
    const order = g.field
      .map((r, i) => ({ i, time: r.finish || Infinity, s: r.s }))
      .sort((a, b) => a.time - b.time || b.s - a.s)
    profile.rounds.push(order.map((r) => r.i))
    if (profile.rounds.length === cupLength && table(profile.rounds)[0].i === 0) profile.cups++
  }
  return xp
}
