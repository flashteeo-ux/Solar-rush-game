import { mix, clamp } from './race.js'

// Decouple recorded motion from both render rate and future physics changes.
// At 12 Hz a typical replay needs ~6 KiB of local storage, with no network.
export const samplesPerSecond = 12

// A full drift boost on Titan reaches 152 m/s. Round up for quantisation.
const maxStep = Math.ceil((152 * 10) / samplesPerSecond)

export function validReplay(data, time) {
  if (!Number.isFinite(time) || time <= 0) return false
  if (!Array.isArray(data) || data.length < 4 || data.length % 2 || data.length > 12000) return false
  if (Math.abs(data.length / 2 - 1 - time * samplesPerSecond) > 1.1) return false
  if (data[0] !== 0 || data[1] !== 0) return false
  for (let i = 2; i < data.length; i += 2) {
    if (!Number.isInteger(data[i]) || !Number.isInteger(data[i + 1])) return false
    if (data[i] < data[i - 2] || data[i] - data[i - 2] > maxStep || Math.abs(data[i + 1]) > 900)
      return false
  }
  return true
}

export function sampleReplay(race) {
  if (!race.solo) return
  const data = race.replay
  if (race.time * samplesPerSecond + 1e-6 >= data.length / 2) {
    data.push(Math.round(race.player.s * 10), Math.round(race.player.x * 100))
  }
}

export function atTime(data, time) {
  const i = time * samplesPerSecond
  const k = Math.floor(i) * 2
  if (!data || k < 0 || k + 3 >= data.length) return null
  const u = i % 1
  const s = mix(data[k], data[k + 2], u) / 10
  const x = mix(data[k + 1], data[k + 3], u) / 100
  const vx = ((data[k + 3] - data[k + 1]) * samplesPerSecond) / 100
  return { s, x, vx, roll: clamp(-vx * 0.017, -0.32, 0.32) }
}

// Invert the monotone, decimetre-resolution tape at the player's current
// distance. Comparing both pilots at the same point also works through loops.
export function ghostTime(data, metres, finish, length) {
  if (!data || data.length < 4 || !Number.isFinite(metres) || metres < 0) return null
  if (metres >= length) return finish
  const target = metres * 10
  let low = 0,
    high = data.length / 2 - 1
  if (target > data[2 * high]) {
    // Records are saved before the last partial sample interval.
    const last = data[2 * high] / 10
    const seconds = high / samplesPerSecond
    if (seconds >= finish || finish - seconds > 1.1 / samplesPerSecond) return null
    return mix(seconds, finish, (metres - last) / (length - last))
  }
  while (low < high) {
    const mid = (low + high) >>> 1
    if (data[mid * 2] < target) low = mid + 1
    else high = mid
  }
  if (!low) return 0
  const prev = data[2 * low - 2]
  return (low - 1 + (target - prev) / (data[2 * low] - prev)) / samplesPerSecond
}
