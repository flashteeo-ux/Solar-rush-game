import { tracks } from './course.js'
export const legNames = ['Zeitflug', 'Rivalen', 'Raketen']
export const weekId = (now = Date.now()) => Math.floor((now / 1000 - 345600) / 604800)
export const itinerary = (week) => [0, 37, 71].map((n) => (week * 19 + n) % tracks.length)
export function apexSave(data) {
  return {
    week: Number.isInteger(data?.week) ? data.week : -1,
    times: legNames.map((_, i) => {
      const ms = data?.times?.[i]
      return Number.isInteger(ms) && ms >= 5000 && ms < 3600000 ? ms : null
    })
  }
}
export function apexRecord(profile, week, leg, seconds) {
  const ms = Math.round(seconds * 1000)
  if (
    week !== weekId() ||
    !Number.isInteger(leg) ||
    leg < 0 ||
    leg > 2 ||
    !Number.isInteger(ms) ||
    ms < 5000 ||
    ms >= 3600000
  )
    return false
  if (profile.apex.week !== week) profile.apex = apexSave({ week })
  if (profile.apex.times[leg] && profile.apex.times[leg] <= ms) return false
  profile.apex.times[leg] = ms
  return true
}
export function standings(rows) {
  const board = new Map()
  for (const r of rows) {
    const p = board.get(r.pilot) ?? { ...r.sr_pilots, total: 0, legs: 0 }
    p.total += r.ms
    p.legs++
    board.set(r.pilot, p)
  }
  return [...board.values()].sort((a, b) => b.legs - a.legs || a.total - b.total)
}
