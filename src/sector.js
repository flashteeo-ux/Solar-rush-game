export function durations(time, splits) {
  const ends = [0, ...splits, time]
  return splits.map((_, i) => ends[i + 1] - ends[i]).concat(time - ends[3])
}
export function readSectors(raw, record) {
  const best = record ? durations(record.time, record.splits) : null
  if (!best) return null
  return best.map((s, i) => (Number.isFinite(raw?.[i]) && raw[i] > 0 ? Math.min(s, raw[i]) : s))
}
export function improveSectors(previous, run) {
  const times = durations(run.time, run.splits)
  return times.map((s, i) => Math.min(s, previous?.[i] ?? Infinity))
}
export function analysisFor(g, profile) {
  const best = (g.solo ? profile?.soloSectors : profile?.raceSectors)?.[g.variant]
  if (!best || g.daily || g.rule !== 'classic' || g.armed) return null
  const now = durations(g.player.finish, g.splitTimes)
  const losses = now.map((s, i) => s - best[i])
  const loss = Math.max(...losses)
  return { ideal: best.reduce((a, b) => a + b, 0), sector: losses.indexOf(loss) + 1, loss }
}
