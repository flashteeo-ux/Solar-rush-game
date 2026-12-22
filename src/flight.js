// The simulation and replays progress monotonically in track metres (s).
// Looping changes world-space Z, never the ordering of pilots or checkpoints.
const tau = 2 * Math.PI
const shoulder = 146
const offset = 15.5

function ease(u) {
  return u * u * (3 - 2 * u)
}

export function flightPath(base, track) {
  let compressed = 0
  const stunts = (track.stunts || []).map(({ type, s, length }) => {
    const z = -s + compressed
    if (type === 'loop') compressed += length
    return { type, s, length, z, end: s + length }
  })

  // Buildings occupy a horizontal map. Compress the loop to its footprint,
  // leaving a clear zone for its parallel ascent and descent lanes.
  function ground(distance) {
    let s = distance
    let stunt = false
    for (const a of stunts) {
      const d = distance + a.z
      if (a.type === 'loop') {
        if (Math.abs(d) < 170) stunt = true
        if (d > 0) s += a.length
      } else if (d > -60 && d < a.length + 60) stunt = true
    }
    const p = base(s)
    p.stunt = stunt
    return p
  }

  function course(s) {
    const point = base(s)
    point.z = -s
    point.stunt = point.loop = point.jump = false
    point.air = 0
    point.pitch = Math.atan(point.dy)

    for (const a of stunts) {
      const u = (s - a.s) / a.length
      if (a.type === 'loop') {
        if (s >= a.end) point.z += a.length
        if (s < a.s - shoulder || s > a.end + shoulder) continue
        point.stunt = true
        if (u >= 0 && u < 1) {
          // A full vertical circle with a lateral crossover on its upper arc.
          // Both the centre and tangent continue smoothly onto the exit.
          const theta = tau * u
          const radius = a.length / tau
          const cross = Math.min(1, Math.max(0, (u - 0.18) / 0.64))
          point.x += offset * (2 * ease(cross) - 1)
          point.dx += (12 * offset * cross * (1 - cross)) / (0.64 * a.length)
          point.y += radius * (1 - Math.cos(theta))
          point.z = a.z - radius * Math.sin(theta)
          point.pitch = theta
          point.loop = true
        } else {
          const k = 1 - (u < 0 ? a.s - s : s - a.end) / shoulder
          point.x += (u < 0 ? -1 : 1) * offset * ease(k)
          point.dx -= (offset * 6 * k * (1 - k)) / shoulder
        }
      } else {
        if (s >= a.s - 40 && s <= a.end + 40) point.stunt = true
        if (u < 0 || u >= 1) continue
        const ramp = 0.18
        const slope = 0.41
        const k = Math.min(u, 1 - u) / ramp
        // Quadratic ramps are tangent to a parabolic flight trajectory. Use
        // normalized distance so ghosts stay on the same line at any speed.
        if (k < 1) {
          point.y += 0.5 * slope * ramp * a.length * k * k
          point.pitch = Math.atan(point.dy + (u < 0.5 ? 1 : -1) * slope * k)
        } else {
          const t = (u - ramp) / (1 - 2 * ramp)
          point.y += 0.5 * slope * ramp * a.length
          point.air = slope * (1 - 2 * ramp) * a.length * t * (1 - t)
          point.jump = true
          point.flightPitch = Math.atan(point.dy + slope * (1 - 2 * t))
        }
      }
    }
    point.flightPitch ??= point.pitch
    return point
  }
  return { course, ground }
}
