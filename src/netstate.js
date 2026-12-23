// Course geometry is deterministic. Each checkpoint needs one digit:
// bit 2 marks a collected pad, low bits contain the struck lane plus one.
export function packMarks(layout) {
  return layout.map((e) => (e.used ? 4 : 0) + (e.hit ? e.hitLane + 1 : 0)).join('')
}
export function restoreMarks(layout, marks) {
  for (let i = 0; i < layout.length; i++) {
    const n = Number(marks[i]) || 0,
      e = layout[i]
    e.used = !!(n & 4)
    e.hit = !!(n & 3)
    e.hitLane = e.hit ? (n & 3) - 1 : null
  }
  return layout
}

// Unit slope up to 480 ms, then coast to rest over 600 ms.
export function predictSeconds(lag) {
  if (lag <= 0.48) return Math.max(0, lag)
  const t = Math.min(lag - 0.48, 0.6)
  return 0.48 + t * (1 - t / 1.2)
}

// Limit the number of overlapping requests. Each includes all inputs since
// the last confirmed tick, so a late packet can never create a gap.
export class DriveWindow {
  constructor() {
    this.inflight = 0
    this.sent = -Infinity
    this.sequence = 0
    this.applied = 0
    this.rtt = 0
  }
  period(armed) {
    return Math.max(armed ? 130 : 160, Math.min(650, this.rtt * 0.5))
  }
  send(now) {
    this.sent = now
    this.inflight++
    return ++this.sequence
  }
  receive(sequence, elapsed, tick, ack) {
    this.inflight--
    this.rtt = this.rtt ? 0.8 * this.rtt + 0.2 * elapsed : elapsed
    if (tick < ack || (tick === ack && sequence <= this.applied)) return false
    this.applied = Math.max(sequence, this.applied)
    return true
  }
}
