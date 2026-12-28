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

// Unit slope up to the link horizon, then coast to rest over 600 ms.
export function predictSeconds(lag, horizon = 0.48) {
  if (lag <= horizon) return Math.max(0, lag)
  const t = Math.min(lag - horizon, 0.6)
  return horizon + t * (1 - t / 1.2)
}

// Limit the number of overlapping requests. Each includes all inputs since
// the last confirmed tick, so a late packet can never create a gap.
export class DriveWindow {
  constructor() {
    this.inflight = 0
    this.sent = -Infinity
    this.due = Infinity
    this.slip = 0
    this.sequence = 0
    this.applied = 0
    this.rtt = 0
    this.samples = 0
    this.spread = 0
  }
  capacity(priority = false) {
    // Add one slot only after observing a sustained, steady long round trip.
    const steady =
      this.samples >= 5 && this.rtt > 240 && this.rtt < 1050 && this.spread < this.rtt * 0.28
    if (this.socket && this.samples >= 6 && this.spread < this.rtt * 0.3 && this.rtt < 650)
      return Math.min(9, Math.max(2, Math.ceil(this.rtt / 39))) + Number(priority)
    return (steady ? (this.samples >= 10 && this.rtt > 350 ? 4 : 3) : 2) + Number(priority)
  }
  period(armed, socket = false) {
    this.socket = socket
    return Math.max(
      socket ? (armed ? 38 : 45) : armed ? 100 : 120,
      Math.min(650, this.rtt / this.capacity())
    )
  }
  // Leave an earlier timer in place when a reply or another steering edge
  // arrives. Continually cancelling an overdue timer adds an extra frame.
  plan(now, armed, socket, urgent) {
    if (this.inflight >= this.capacity(urgent)) return null
    const period = urgent ? 32 : this.period(armed, socket)
    // Reclaim at most 6 ms lost to timer jitter on a healthy WebSocket.
    // Never burst a backlog after a stall or speed up HTTP fallback.
    const credit = socket && !urgent && this.slip < period ? Math.min(6, this.slip) : 0
    const at = Math.max(now, this.sent + period - credit)
    if (at >= this.due) return null
    this.due = at
    return at - now
  }
  deadline() {
    // Allow a generous first sample, then detect silent links sooner on
    // steady low-latency networks. Leave extra time for jitter.
    return this.samples < 6 ? 1300 : Math.min(2500, Math.max(520, 3 * this.rtt + 4 * this.spread))
  }
  send(now) {
    this.slip = Math.max(0, now - this.due)
    this.due = Infinity
    this.sent = now
    this.inflight++
    return ++this.sequence
  }
  receive(sequence, elapsed, tick, ack) {
    this.inflight--
    if (this.samples++) this.spread = 0.8 * this.spread + 0.2 * Math.abs(this.rtt - elapsed)
    this.rtt = this.rtt ? 0.8 * this.rtt + 0.2 * elapsed : elapsed
    if (tick < ack || (tick === ack && sequence <= this.applied)) return false
    this.applied = Math.max(sequence, this.applied)
    return true
  }
}
