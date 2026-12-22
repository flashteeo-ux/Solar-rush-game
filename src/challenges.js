import { tracks } from './course.js'
// Each card has three independent targets. They can be cleared on different
// runs and work in both time trials and races, with any of the three hulls.
const pads = (count) => ({
  text: 'Nutze mindestens ' + count + ' Turbofelder',
  test: (g) => g.pads >= count
})
const damage = (limit) => ({
  text: limit ? 'Höchstens ' + limit + ' Treffer bis ins Ziel' : 'Erreiche das Ziel ohne Treffer',
  test: (g) => g.hits <= limit
})
const time = (seconds) => ({
  text: 'Erreiche das Ziel in unter ' + seconds + ' Sekunden',
  test: (g) => g.player.finish < seconds
})
const speed = (kmh) => ({
  text: 'Erreiche mindestens ' + kmh + ' km/h',
  test: (g) => Math.floor(g.maxSpeed) >= kmh
})
const sector = (index, seconds) => ({
  text: 'Fliege Sektor ' + index + ' in unter ' + seconds + ' s',
  test: (g) => {
    const t = [0, ...g.splitTimes, g.player.finish]
    return t[index] - t[index - 1] < seconds
  }
})
const reserve = (count) => ({
  text: 'Mit mindestens ' + count + ' % Turbo ins Ziel',
  test: (g) => g.energy >= count
})
const streak = (count) => ({
  text: 'Triff ' + count + ' Turbofelder in Folge',
  test: (g) => {
    let chain = 0
    for (const gate of g.layout) {
      if (!gate.pad) continue
      chain = gate.used ? chain + 1 : 0
      if (chain >= count) return true
    }
    return false
  }
})
const loops = {
  text: 'Triff alle Looping-Turbofelder',
  test: (g) => {
    const gates = g.layout.filter(
      (gate) =>
        gate.pad &&
        g.track.stunts.some((a) => a.type === 'loop' && gate.s >= a.s && gate.s <= a.s + a.length)
    )
    return gates.length > 0 && gates.every((gate) => gate.used)
  }
}
const line = (side) => ({
  text: 'Triff alle Turbofelder ' + ['links', 'in der Mitte', 'rechts'][side],
  test: (g) => {
    const gates = g.layout.filter((gate) => gate.pad && gate.lane === side)
    return gates.length > 0 && gates.every((gate) => gate.used)
  }
})
const perfect = {
  text: 'Triff jedes Turbofeld',
  test: (g) => g.layout.every((gate) => !gate.pad || gate.used)
}
const cards = [
  [pads(9), speed(450), time(36)],
  [damage(3), streak(7), reserve(30)],
  [time(50), line(0), damage(0)],
  [{ ...pads(16), text: 'Nutze 16 Turbofelder im Hafen' }, sector(4, 11), time(43)],
  [loops, speed(455), streak(8)],
  [pads(8), damage(2), sector(4, 10)],
  [speed(460), loops, time(39)],
  [damage(3), sector(2, 12), line(2)],
  [loops, pads(14), time(38)],
  [sector(4, 12), streak(9), damage(0)],
  [pads(11), line(1), sector(2, 11)],
  [loops, damage(2), reserve(50)],
  [streak(7), sector(1, 12), perfect],
  [damage(3), line(0), time(47)],
  [sector(4, 13), loops, streak(14)],
  [pads(16), reserve(35), time(50)],
  [loops, damage(2), sector(3, 13)],
  [streak(10), line(2), time(51)],
  [pads(19), loops, reserve(50)],
  [sector(3, 14), damage(2), perfect],
  [loops, streak(15), time(54)],
  [damage(2), sector(4, 15), loops],
  [streak(12), time(59), damage(0)],
  [loops, sector(4, 17), perfect],
  ...tracks.slice(24).map((t, i) => {
    const first = pads(Math.floor(t.length / 450))
    const clean = damage(3 - t.difficulty)
    const quick = time(Math.ceil(t.length / (106 + 2 * t.difficulty)) + 1)
    const combo = streak(4 + t.difficulty * 2)
    const loopTask = t.stunts.some((a) => a.type === 'loop') ? loops : line(1)
    const split = sector(1 + (i % 4), Math.ceil(t.length / 450) + 2)
    const peak = speed(450 + t.difficulty * 2)
    // Signature trials. Each track has a unique combination, even where
    // two tracks have the same length and difficulty.
    switch (i + 24) {
      case 48:
        return [clean, loopTask, sector(1, 12)]
      case 58:
        return [first, quick, sector(2, 16)]
      case 59:
        return [peak, loops, streak(9)]
      case 66:
        return [clean, loops, sector(3, 15)]
      case 71:
        return [first, perfect, quick]
      case 79:
        return [clean, streak(13), line(0)]
      case 84:
        return [clean, streak(9), line(2)]
      case 89:
        return [clean, streak(11), quick]
      case 94:
        return [first, loops, sector(2, 19)]
      case 98:
        return [peak, streak(15), sector(3, 19)]
      case 99:
        return [first, damage(0), perfect]
    }
    return [
      [first, quick, clean],
      [clean, combo, loopTask],
      [peak, first, quick],
      [first, loopTask, split],
      [combo, quick, clean],
      [peak, split, perfect],
      [first, clean, loopTask],
      [peak, combo, quick]
    ][(i + Math.floor(i / 8) * 3) % 8]
  })
].map((card) => card.map(({ text, test }) => ({ text, test: (g) => g.player.finish > 0 && test(g) })))

export function challengesFor(index) {
  return cards[index]
}

export function objective(index) {
  return challengesFor(index)[0].text
}

export function objectiveMet(race) {
  return challengesFor(race.variant)[0].test(race)
}
