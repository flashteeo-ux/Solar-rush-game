import { Race, lanes } from './race.js'
import { tracks } from './course.js'

export function readTraining(saved) {
  const times = {}
  for (let i = 0; i < tracks.length * 4; i++) {
    const value = saved?.[i]
    if (Number.isInteger(value) && value > 0 && value <= 600000) times[i] = value
  }
  return times
}

export function section(index, sector) {
  if (!tracks[index] || !Number.isInteger(sector) || sector < 1 || sector > 4) throw RangeError('Sector')
  const length = tracks[index].length / 4
  return {
    key: index * 4 + sector - 1,
    sector,
    start: (sector - 1) * length,
    end: sector * length,
    length
  }
}

// Keep absolute course coordinates, even when the section starts upside down.
// Only the stopwatch and progress bar are local to the selected sector.
export class PracticeRace extends Race {
  constructor(index, sector, emit) {
    super(index, emit, true)
    this.practice = section(index, sector)
    const { start, end } = this.practice
    this.layout = this.layout.filter((e) => e.s >= start && e.s < end)
    this.reset()
  }
  reset() {
    super.reset()
    if (!this.practice) return
    const { start } = this.practice
    const first = this.layout[0]
    const x = first && first.s - start < 95 ? lanes[first.lane] : 0
    Object.assign(this.player, { s: start, x, v: 90 })
    this.replay = [Math.round(start * 10), Math.round(x * 100)]
    this.split = 3
  }
  move(p, dt) {
    const from = p.s
    super.move(p, dt)
    const { end } = this.practice
    if (p.s >= end) p.finish = this.time - (dt * (p.s - end)) / (p.s - from)
  }
}

export function scoreTraining(g, times) {
  if (!g.practice || !g.player.finish) return null
  const key = g.practice.key
  const ms = Math.round(g.player.finish * 1000)
  const previous = times[key]
  const best = !previous || ms < previous
  if (best) times[key] = ms
  // Only the fastest tape of this training session lives in memory. It can
  // contain absolute distances beyond the start of the standard ghost format.
  if (!g.practice.ghost || g.player.finish < g.practice.ghost.time)
    g.practice.ghost = { time: g.player.finish, replay: g.replay }
  return { best, ms, previous, record: times[key] }
}

// A suggested path, never a steering input. Hold the lane through the pad
// before easing across the available space to the next open lane.
export function trainingPath(g) {
  const nodes = [{ s: g.practice.start, x: g.player.x }]
  for (const row of g.layout) {
    const last = nodes.at(-1)
    const x = lanes[row.lane]
    if (row.s > last.s) nodes.push({ s: row.s, x })
  }
  return (s) => {
    const next = nodes.findIndex((n) => n.s > s)
    if (next === -1) return nodes.at(-1).x
    if (!next) return nodes[0].x
    const a = nodes[next - 1],
      b = nodes[next]
    const flat = Math.min(9, (b.s - a.s) * 0.1)
    const t = Math.max(0, Math.min(1, (s - a.s - flat) / (b.s - a.s - 2 * flat)))
    return a.x + (b.x - a.x) * t * t * (3 - 2 * t)
  }
}
