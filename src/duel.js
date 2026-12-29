import { tracks } from './course.js'
import { ghostTime, validReplay } from './replay.js'

// Sharing is local. Only track, time and two bytes per frame go in the URL
// fragment. The check word catches copy errors, it does not certify results.
const prefix = 'sr1-'
const limit = 16100
function checkWord(bytes) {
  let sum = 117
  for (let i = 0; i < bytes.length - 2; i++) sum = (sum * 31 + bytes[i]) & 65535
  return sum
}
function fits(index, time, replay) {
  if (!Number.isInteger(index) || !tracks[index] || !validReplay(replay, time)) return false
  const end = tracks[index].length
  const left = end - replay.at(-2) / 10
  return time >= end / 152 - 0.001 && left >= -2 && left <= 15
}

export function encodeDuel(index, run) {
  const { time, replay } = run ?? {}
  const ms = Math.round(time * 1000)
  if (!fits(index, ms / 1000, replay)) return null
  const bytes = new Uint8Array(5 + replay.length)
  const view = new DataView(bytes.buffer)
  bytes[0] = index
  view.setUint32(1, ms)
  for (let i = 2; i < replay.length; i += 2) {
    bytes[i + 3] = replay[i] - replay[i - 2]
    bytes[i + 4] = Math.round(replay[i + 1] / 8) + 128
  }
  view.setUint16(bytes.length - 2, checkWord(bytes))
  return (
    prefix +
    btoa(String.fromCharCode(...bytes))
      .replaceAll('+', '-')
      .replaceAll('/', '_')
      .replace(/=+$/, '')
  )
}

export function decodeDuel(input) {
  if (typeof input !== 'string' || input.length > limit + 300) return null
  const raw = input.trim()
  const mark = raw.indexOf('#duell=')
  const code = mark < 0 ? raw : raw.slice(mark + 7)
  if (code.length > limit || !/^sr1-[\w-]+$/.test(code)) return null
  const body = code.slice(prefix.length).replaceAll('-', '+').replaceAll('_', '/')
  let decoded
  try {
    decoded = atob(body)
  } catch {
    return null
  }
  if (decoded.length < 9 || decoded.length % 2 !== 1 || btoa(decoded).replace(/=+$/, '') !== body)
    return null
  const bytes = Uint8Array.from(decoded, (c) => c.charCodeAt(0))
  const view = new DataView(bytes.buffer)
  if (view.getUint16(bytes.length - 2) !== checkWord(bytes)) return null
  const index = bytes[0],
    time = view.getUint32(1) / 1000
  const replay = [0, 0]
  for (let i = 5; i < bytes.length - 2; i += 2) {
    const x = (bytes[i + 1] - 128) * 8
    if (Math.abs(x) > 904) return null
    replay.push(replay.at(-2) + bytes[i], Math.min(900, Math.max(-900, x)))
  }
  if (!fits(index, time, replay)) return null
  const end = tracks[index].length
  const splits = [1, 2, 3].map((k) => ghostTime(replay, (k * end) / 4, time, end))
  if (!splits.every((t, i) => t > 0 && t < time && (!i || t > splits[i - 1]))) return null
  return { index, time, splits, replay }
}

export function duelResult(time, ref) {
  const ms = Math.round(time * 1000) - Math.round(ref * 1000)
  const title = ms === 0 ? 'Gleichstand' : ms < 0 ? 'Duell gewonnen' : 'Geist war schneller'
  const margin =
    ms === 0
      ? 'Zeitgleich'
      : (Math.abs(ms) / 1000).toFixed(3).replace('.', ',') + ' s ' + (ms < 0 ? 'Vorsprung' : 'Rückstand')
  return { title, margin }
}

// Compare at identical distances, not at identical clock times. A pilot can
// lose a sector even while leading overall. Use the change in the gap here.
export function duelTrace(g) {
  const ref = g.duel
  if (!ref || !g.player.finish || !g.replay?.length) return null
  const length = g.track.length
  const lead = []
  for (let i = 0; i <= 100; i++) {
    const s = (length * i) / 100
    const a = ghostTime(g.replay, s, g.player.finish, length)
    const b = ghostTime(ref.replay, s, ref.time, length)
    if (!Number.isFinite(a) || !Number.isFinite(b)) return null
    lead.push(Math.round(b * 1000) - Math.round(a * 1000))
  }
  const losses = [0, 1, 2, 3].map((i) => lead[i * 25] - lead[(i + 1) * 25])
  const loss = Math.max(...losses)
  return { lead, losses, sector: loss > 5 ? losses.indexOf(loss) + 1 : null, loss }
}
