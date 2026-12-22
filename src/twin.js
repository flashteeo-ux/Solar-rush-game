import { tracks } from './course.js'
import { Race, STEP, clamp, mix } from './race.js'
import { sampleReplay, validReplay } from './replay.js'

// A small imitation policy indexed by distance, not elapsed time. Learn a
// driving line and steering, acceleration and braking preferences in 25 m
// intervals. Race.reset() replaces player, discarding any unfinished samples.
const observations = new WeakMap()
const spacing = 25
const size = (t) => Math.ceil(t.length / spacing)
const eligible = (g) =>
  !g.armed && !g.online && !g.custom && !g.daily && !g.chase && !g.twin && g.rule === 'classic'

export function observe(g, cmd = {}) {
  if (!eligible(g) || g.player.finish) return
  const p = g.player
  let bins = observations.get(p)
  if (!bins) observations.set(p, (bins = []))
  const i = Math.floor(Math.max(0, p.s) / spacing)
  if (i >= size(g.track)) return
  const b = (bins[i] ??= [0, 0, 0, 0, 0])
  b[0] += clamp(p.x / 9, -1, 1)
  b[1] += clamp(cmd.steer || 0, -1, 1)
  b[2] += cmd.boost && !cmd.brake ? 1 : 0
  b[3] += cmd.brake ? 1 : 0
  b[4]++
}

// Four 6-bit values per bin keep all 100 policies under 105k characters.
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
function value(data, i, channel) {
  const n = alphabet.indexOf(data[i * 4 + channel])
  return channel < 2 ? (n - 31) / 31 : n / 63
}

export function readTwin(saved) {
  return tracks.map((track, i) => {
    const entry = saved?.[i]
    if (
      entry?.seed !== track.seed ||
      !Number.isSafeInteger(entry.n) ||
      entry.n < 1 ||
      typeof entry.data !== 'string' ||
      entry.data.length !== 4 * size(track) ||
      /[^A-Za-z0-9_-]/.test(entry.data)
    )
      return null
    return { seed: track.seed, n: Math.min(1e6, entry.n), data: entry.data }
  })
}

export function twinCount(profile, index) {
  return profile.twin?.[index]?.n || 0
}

export function remember(profile, g) {
  const bins = observations.get(g.player)
  if (!bins || !eligible(g) || !g.player.finish) return false
  observations.delete(g.player)
  const i = g.variant
  const table = (profile.twin ??= readTwin())
  const prev = table[i]
  const n = (prev?.n || 0) + 1
  let data = ''
  for (let k = 0; k < size(g.track); k++) {
    const row = bins[k]
    if (!row) return false
    for (let c = 0; c < 4; c++) {
      let x = row[c] / row[4]
      // Keep adapting after four runs. A new driving style gradually takes over.
      if (prev) x = mix(value(prev.data, k, c), x, 1 / Math.min(n, 4))
      data += alphabet[Math.round(c < 2 ? 31 + 31 * x : 63 * x)]
    }
  }
  table[i] = { seed: g.track.seed, n: Math.min(n, 1e6), data }
  return true
}

export function twinRun(profile, index, chassis = 0) {
  const entry = profile.twin?.[index]
  if (!entry || !tracks[index]) return null
  const g = new Race(index, undefined, true)
  g.chassis = [0, 1, 2].includes(chassis) ? chassis : 0
  const last = size(g.track) - 1
  const { data } = entry
  // Drive the selected hull afresh. A feedback controller corrects for
  // different cornering forces, missing slipstream and removed collisions.
  while (!g.player.finish && g.time < 450) {
    const p = g.player
    const u = clamp(p.s / spacing - 0.5, 0, last)
    const i = Math.floor(u)
    const j = Math.min(last, i + 1)
    const sample = (c) => mix(value(data, i, c), value(data, j, c), u - i)
    const lead = clamp(u + (p.v * 0.14) / spacing, 0, last)
    const a = Math.floor(lead)
    const line = 9 * mix(value(data, a, 0), value(data, Math.min(a + 1, last), 0), lead - a)
    const steer = clamp(sample(1) + 0.28 * (line - p.x - p.vx * 0.14), -1, 1)
    // Spread fractional use across each cell, preserving short turbo taps.
    const phase = (p.s / spacing) % 1
    const brake = phase < sample(3)
    g.step(STEP, { steer, brake, boost: !brake && phase >= 1 - sample(2) })
    sampleReplay(g)
  }
  const time = g.player.finish
  return time && validReplay(g.replay, time) ? { time, splits: g.splitTimes, replay: g.replay } : null
}
