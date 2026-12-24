// One steering sample per simulation tick. High bits control boost and brake.
export function encode(cmd) {
  return (
    Math.round(100 + Math.max(-1, Math.min(1, cmd.steer)) * 100) |
    (cmd.boost ? 256 : 0) |
    (cmd.brake ? 512 : 0) |
    ((cmd.module || 0) << 12)
  )
}
export function decode(n) {
  return { module: n >>> 12, steer: ((n & 255) - 100) / 100, boost: !!(n & 256), brake: !!(n & 512) }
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
