// Bits 12–15 select an ability. Bit 16 is independent of weapons and boost.
export const DRIFT = 1 << 16
export function encode(cmd) {
  return (
    Math.round(100 + Math.max(-1, Math.min(1, cmd.steer)) * 100) |
    (cmd.boost ? 256 : 0) |
    (cmd.brake ? 512 : 0) |
    (cmd.drift ? DRIFT : 0) |
    ((cmd.module || 0) << 12)
  )
}
export function decode(n) {
  return {
    ...(n & DRIFT ? { drift: true } : {}),
    module: (n >>> 12) & 15,
    steer: ((n & 255) - 100) / 100,
    boost: !!(n & 256),
    brake: !!(n & 512)
  }
}
export function callsign(id) {
  if (id.startsWith('ai-')) return 'KI · ' + id.slice(3)
  return (
    [
      'Ion',
      'Nova',
      'Sky',
      'Orbit',
      'Jet',
      'Flux',
      'Ray',
      'Storm',
      'Neo',
      'Vox',
      'Luna',
      'Volt',
      'Aero',
      'Hex',
      'Ice',
      'Max'
    ][parseInt(id[0], 16)] +
    '-' +
    id.slice(1, 6).toUpperCase()
  )
}
