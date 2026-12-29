// A bounded, in-memory histogram for a single race. No pilot IDs, room
// codes, or samples are sent to an analytics service or the profile.
class Distribution {
  constructor(max) {
    this.counts = new Uint32Array(max + 1)
    this.size = 0
  }
  add(ms) {
    if (!Number.isFinite(ms) || ms < 0) return
    this.counts[Math.min(Math.round(ms), this.counts.length - 1)]++
    this.size++
  }
  percentile(p) {
    if (!this.size) return null
    let remaining = Math.ceil(this.size * p)
    for (let n = 0; n < this.counts.length; n++) {
      remaining -= this.counts[n]
      if (remaining <= 0) return n
    }
  }
}

export class RaceReport {
  frames = new Distribution(5000)
  replies = new Distribution(10000)
  updates = new Distribution(10000)
  server = new Distribution(10000)
  http = 0
  elapsed = 0
  frame(now) {
    if (this.lastFrame !== undefined && now > this.lastFrame) {
      this.frames.add(now - this.lastFrame)
      this.elapsed += now - this.lastFrame
    }
    this.lastFrame = now
  }
  reply(now, elapsed, transport, serverMs, advanced) {
    this.replies.add(elapsed)
    if (transport === 'HTTP') this.http++
    else this.server.add(serverMs)
    // Only an authoritative tick advance counts as a new simulation update.
    if (advanced) {
      if (this.lastUpdate !== undefined) this.updates.add(now - this.lastUpdate)
      this.lastUpdate = now
    }
  }
  get fps() {
    return this.elapsed ? Math.round((this.frames.size * 1000) / this.elapsed) : null
  }
  html() {
    if (!this.replies.size) return ''
    const row = (name, n, unit = 'ms') =>
      n === null ? '' : '<dt>' + name + '</dt><dd>' + n + ' ' + unit + '</dd>'
    const median = this.replies.percentile(0.5)
    const p95 = this.replies.percentile(0.95)
    const hints = []
    if (this.fps !== null && this.fps < 50)
      hints.push('Für mehr Bilder pro Sekunde kannst du unter Grafik „Performance“ wählen.')
    if (
      median > 100 &&
      this.server.size > this.replies.size / 2 &&
      this.server.percentile(0.5) > median * 0.6
    )
      hints.push(
        'Der Server brauchte einen großen Teil der Antwortzeit. Die Grafikstufe hat darauf keinen Einfluss.'
      )
    else if (p95 > median + 120)
      hints.push('Die Antwortzeiten schwankten. Prüfe bei wiederholten Aussetzern deine Verbindung.')
    return `<details class="raceReport"><summary>Rennbericht · ${this.fps === null ? '' : this.fps + ' FPS · '}${median} ms</summary>
      <dl>${row('Bildrate im Schnitt', this.fps, 'FPS')}
      ${row('Bildabstand · 95 %', this.frames.percentile(0.95))}
      ${row('Antwortzeit · Median', median)}
      ${row('Antwortzeit · 95 %', p95)}
      ${row('Davon Server · WS-Median', this.server.percentile(0.5))}
      ${row('Neue Spielstände · Median', this.updates.percentile(0.5))}
      ${row('WebSocket / HTTP', this.replies.size - this.http + ' / ' + this.http, '')}</dl>
      <p>95 % der Messungen lagen bei diesem Wert oder darunter. Die Antwortzeit umfasst Hinweg, Server und Rückweg.</p>
      ${hints.map((h) => '<p>' + h + '</p>').join('')}</details>`
  }
}
