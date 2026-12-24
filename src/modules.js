// IDs are part of the wire format. Durations are simulation ticks at 120 Hz.
export const modules = [
  '',
  'Tarnung',
  'Phase',
  'Energie',
  'Nachbrenner',
  'Magnet',
  'Panzer',
  'Reparatur',
  'Präzision',
  'Reaktor',
  'Leitplanke',
  'Spurpilot',
  'Katapult',
  'Verstärker'
]
export const descriptions = [
  '',
  '3,5 s unsichtbar für Gegner und Raketen',
  '4 s durch Sperren fliegen',
  'Bis zu 45 Energie aufladen',
  '2,8 s automatischer Turbo',
  '6 s Turbofelder aus jeder Spur sammeln',
  '5 s Schutz vor Treffern und Kollisionen',
  'Aufprall beenden, stabilisieren und Tempo wiederherstellen',
  '6 s direktere Lenkung und weniger Kurvendrift',
  '6 s Turbo ohne Energieverbrauch, auch bei leerem Tank',
  '8 s ohne Tempoverlust von Banden abprallen',
  '5 s automatisch zur nächsten freien Spur steuern, manuell übersteuerbar',
  'Sofort auf mindestens 540 km/h beschleunigen',
  '7 s doppelte Energie und Turbodauer auf Turbofeldern'
]
const duration = [0, 420, 480, 0, 336, 720, 600, 0, 720, 720, 960, 600, 0, 840]
export function readLoadout(ids) {
  return Array.isArray(ids) &&
    ids.length === 3 &&
    new Set(ids).size === 3 &&
    ids.every((n) => Number.isInteger(n) && n > 0 && n < modules.length)
    ? [...ids]
    : [1, 2, 3]
}
export function tickModule(g, id) {
  const p = g.player
  if (p.cloak > 0) p.cloak--
  if (p.phase > 0) p.phase--
  if (p.duration > 0 && !--p.duration) p.power = 0
  if (p.cooldown > 0) p.cooldown--
  if (p.cooldown || !Number.isInteger(id) || id < 1 || id >= modules.length) return
  if (id === 3 && g.energy >= 100) return
  p.duration = duration[id]
  p.power = p.duration ? id : 0
  if (id === 1) p.cloak = p.duration
  if (id === 2) p.phase = p.duration
  if (id === 3) g.energy = Math.min(100, g.energy + 45)
  if (id === 4) p.padTimer = Math.max(p.padTimer, p.duration / 120)
  if (id === 6) p.immune = p.duration / 120
  if (id === 7) {
    p.impact = 0
    p.vx = 0
    p.v = Math.max(p.v, 95)
  }
  if (id === 12) p.v = Math.max(p.v, 152)
  p.cooldown = 2160
  g.emit('module', id)
}
