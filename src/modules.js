// Timers belong to the pilot snapshot so rollback and server simulation agree.
export const modules = ['', 'Tarnung', 'Phase', 'Energie']
export function tickModule(g, id) {
  const p = g.player
  if (p.cloak > 0) p.cloak--
  if (p.phase > 0) p.phase--
  if (p.cooldown > 0) p.cooldown--
  if (!id || p.cooldown || !Number.isInteger(id) || id < 1 || id > 3) return
  if (id === 1) p.cloak = 420
  if (id === 2) p.phase = 480
  if (id === 3) {
    if (g.energy >= 100) return
    g.energy = Math.min(100, g.energy + 45)
  }
  p.cooldown = 2160
  g.emit('module', id)
}
