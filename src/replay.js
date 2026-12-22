import { mix, clamp } from './race.js'

// Decouple recorded motion from both render rate and future physics changes.
// At 12 Hz a typical replay needs ~6 KiB of local storage, with no network.
export const samplesPerSecond = 12

export function validReplay(data, time) {
  if (!Array.isArray(data) || data.length < 4 || data.length % 2 || data.length > 12000) return false
  if (Math.abs(data.length / 2 - 1 - time * samplesPerSecond) > 1.1) return false
  if (data[0] !== 0 || data[1] !== 0) return false
  for (let i = 2; i < data.length; i += 2) {
    if (!Number.isInteger(data[i]) || !Number.isInteger(data[i + 1])) return false
    if (data[i] < data[i - 2] || data[i] - data[i - 2] > 125 || Math.abs(data[i + 1]) > 900) return false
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
