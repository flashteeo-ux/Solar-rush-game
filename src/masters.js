import { models } from './airframes.js'
export function mastery(raw) {
  return models.map((_, i) => [
    ...new Set(
      Array.isArray(raw?.[i]) ? raw[i].filter((x) => Number.isInteger(x) && x >= 0 && x < 100) : []
    )
  ])
}
export function medalRun(profile, g) {
  if (g.solo || g.online || g.custom || !g.player.finish || g.position > 3 || g.enemies.length < 2)
    return ''
  const id = profile.workshop.enabled ? profile.workshop.airframe : 0
  const wins = profile.mastery[id]
  const first = !wins.includes(g.variant)
  if (first) wins.push(g.variant)
  return (
    models[id] +
    ' · ' +
    (first && wins.length === 5 ? 'Meistergold freigeschaltet!' : wins.length + ' / 100 Podiumsstrecken')
  )
}

export function commentary(p, g, cue) {
  if (!p.commentator || p.mute || !p.sound || !globalThis.speechSynthesis) return
  const lines = {
    go: 'Start frei!',
    breach: 'Durchbruch!',
    strike: 'Volltreffer!',
    front: 'Sonnensturm! Goldene Spur ansteuern!',
    split: g.solo ? 'Sektor geschafft.' : g.position === 1 ? 'Du führst!' : 'Platz ' + g.position,
    finish: g.solo
      ? 'Ziel erreicht.'
      : g.position === 1
        ? 'Sieg! Du hast es geschafft!'
        : 'Im Ziel auf Platz ' + g.position
  }
  if (!lines[cue]) return
  if (cue === 'finish' || cue === 'go') speechSynthesis.cancel()
  else if (speechSynthesis.speaking || speechSynthesis.pending) return
  const line = new SpeechSynthesisUtterance(lines[cue])
  line.lang = 'de-DE'
  line.rate = 1.12
  line.volume = 0.75
  speechSynthesis.speak(line)
}
export function podium(g) {
  if (g.solo || g.enemies.length < 2 || g.position > 3) return ''
  const top = [g.player, ...g.enemies]
    .filter((p) => !p.out)
    .sort((a, b) => (a.finish || Infinity) - (b.finish || Infinity) || b.s - a.s)
    .slice(0, 3)
  if (top.length < 3) return ''
  return (
    '<div class="podium" aria-label="Siegerehrung">' +
    [1, 0, 2]
      .map((i) => `<span>${top[i] === g.player ? 'Du' : top[i].name}<b>${i + 1}</b></span>`)
      .join('') +
    '</div>'
  )
}
