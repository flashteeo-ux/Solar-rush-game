// SOLAR RUSH — original score and vehicle sound. All timing uses the audio clock.
const hz = (note) => 440 * 2 ** ((note - 69) / 12)
const random = () => Math.random() * 2 - 1
const clamp = (x) => Math.max(0, Math.min(x, 1))

function bus(out, volume = 1) {
  const node = out.context.createGain()
  node.gain.value = volume
  node.connect(out)
  return node
}

function pan(out, amount) {
  if (!out.context.createStereoPanner) return bus(out)
  const node = out.context.createStereoPanner()
  node.pan.value = amount
  node.connect(out)
  return node
}

function filter(out, type, freq, q = 0.7) {
  const node = out.context.createBiquadFilter()
  node.type = type
  node.frequency.value = freq
  node.Q.value = q
  node.connect(out)
  return node
}

function sample(ctx, seconds, generate) {
  const buffer = ctx.createBuffer(1, Math.ceil(seconds * ctx.sampleRate), ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = generate(i / ctx.sampleRate)
  return buffer
}

function source(out, buffer, loop = false) {
  const node = out.context.createBufferSource()
  node.buffer = buffer
  node.loop = loop
  node.connect(out)
  return node
}

function oscillator(out, shape, frequency) {
  const node = out.context.createOscillator()
  if (typeof shape === 'string') node.type = shape
  else node.setPeriodicWave(shape)
  node.frequency.value = frequency
  node.connect(out)
  return node
}

function glide(param, t, from, to, length) {
  param.setValueAtTime(from, t)
  param.exponentialRampToValueAtTime(to, t + length)
}

function envelope(out, t, duration, level, attack, hold) {
  const amp = bus(out, 0)
  amp.gain.setValueAtTime(0, t)
  amp.gain.linearRampToValueAtTime(level, t + attack)
  if (hold) amp.gain.linearRampToValueAtTime(level * 0.8, t + attack + hold)
  amp.gain.exponentialRampToValueAtTime(0.0001, t + duration)
  return amp
}

function tone(out, t, shape, freq, duration, level, { end, attack = 0.005, hold = 0, bend } = {}) {
  const node = oscillator(envelope(out, t, duration, level, attack, hold), shape, freq)
  if (end) glide(node.frequency, t, freq, end, bend || duration)
  node.start(t)
  node.stop(t + duration)
}

function sweep(out, buffer, t, from, to, duration, level, attack = 0.008) {
  const band = filter(envelope(out, t, duration, level, attack, 0), 'bandpass', from, 1.3)
  glide(band.frequency, t, from, to, duration)
  const air = source(band, buffer)
  air.start(t, Math.random() * 0.25)
  air.stop(t + duration)
}

function drumKit(ctx) {
  const dt = (2 * Math.PI) / ctx.sampleRate
  let phase = 0
  let last = 0
  // The pitched attack settles at G1. A short pulse of grit helps small speakers.
  const kick = sample(ctx, 0.4, (t) => {
    phase += dt * (49 + 105 * Math.exp(-29 * t) + 340 * Math.exp(-220 * t))
    const body = 1.9 * Math.sin(phase) + random() * 0.55 * Math.exp(-400 * t)
    return Math.tanh(body) * Math.min(1, 1350 * t) * Math.exp(-11 * t)
  })
  const snare = sample(ctx, 0.38, (t) => {
    phase += dt * (185 + 125 * Math.exp(-110 * t))
    const body = Math.sin(phase) * 0.7 * Math.exp(-30 * t)
    const clap = (1 + 0.4 * Math.cos(410 * t)) * Math.exp(-40 * t) + 0.45 * Math.exp(-14 * t)
    const white = random()
    const top = (white - last * 0.65) * clap * 0.62
    last = white
    return Math.tanh(body + top) * Math.min(1, t * 2000)
  })
  function hat(seconds) {
    return sample(ctx, seconds, (t) => {
      const white = random()
      const ring = Math.sign(Math.sin(24500 * t) * Math.sin(39000 * t))
      const top = (white - last) * 0.55 + ring * 0.14
      last = white
      return top * Math.exp((-6 * t) / seconds)
    })
  }
  return { kick, snare, open: hat(0.34), closed: hat(0.09) }
}

// "Heliopause", 32 bars. Bass roots, close-voiced pads and the syncopated lead.
const chords = [
  [28, 59, 62, 64, 67],
  [36, 55, 59, 62, 64],
  [31, 55, 59, 62, 69],
  [38, 57, 62, 64, 66],
  [28, 59, 62, 64, 67],
  [36, 55, 59, 62, 64],
  [33, 57, 60, 64, 67],
  [35, 57, 59, 63, 66]
]
const hook = [
  [
    [0, 71, 3],
    [3, 74, 4],
    [7, 76, 5],
    [13, 79, 3]
  ],
  [
    [0, 76, 5],
    [5, 74, 2],
    [7, 72, 5],
    [13, 67, 3]
  ],
  [
    [0, 71, 3],
    [3, 74, 4],
    [7, 79, 4],
    [12, 78, 3]
  ],
  [
    [0, 81, 4],
    [5, 78, 2],
    [7, 76, 3],
    [10, 74, 4]
  ],
  [
    [0, 71, 3],
    [3, 74, 4],
    [7, 76, 4],
    [11, 83, 4]
  ],
  [
    [0, 79, 4],
    [5, 76, 2],
    [7, 74, 4],
    [12, 72, 3]
  ],
  [
    [0, 76, 5],
    [6, 72, 3],
    [9, 71, 3],
    [13, 69, 3]
  ],
  [
    [0, 71, 6],
    [7, 75, 3],
    [10, 78, 3],
    [13, 75, 3]
  ]
]

// "Undertow", F# minor. The bass anticipates the snare in the breakbeat.
const harborChords = [
  [30, 57, 61, 64, 68],
  [38, 57, 61, 62, 66],
  [33, 56, 59, 61, 64],
  [28, 56, 59, 62, 66],
  [37, 56, 59, 61, 64],
  [38, 57, 61, 62, 66],
  [35, 57, 61, 62, 66],
  [37, 56, 59, 61, 65]
]
// Triples of sixteenth-note onset, MIDI note and length.
const harborHook = [
  [0, 73, 2, 2, 76, 2, 5, 80, 4, 11, 78, 3],
  [1, 73, 2, 4, 69, 4, 9, 73, 2, 12, 74, 3],
  [0, 73, 2, 2, 76, 2, 5, 80, 4, 11, 83, 3],
  [0, 80, 4, 6, 76, 3, 11, 71, 4],
  [0, 73, 2, 2, 76, 2, 5, 80, 4, 11, 76, 3],
  [1, 78, 2, 4, 81, 4, 9, 78, 2, 12, 76, 3],
  [0, 74, 2, 2, 73, 2, 5, 71, 4, 11, 66, 3],
  [0, 68, 4, 6, 71, 3, 10, 73, 2, 13, 77, 3]
]

// Each world rearranges the eight-bar phrases, keeping their melodies tied
// to the harmony. The last two digits stay together at the turnaround.
// BPM, transposition, phrase order, kick subdivisions, lead voice, filter cutoff.
const arrangements = [
  [134, 0, '01234567', [4, 8, 12], 'sawtooth', 2750], // Sol
  [139, 3, '04213567', [4, 8, 11, 14], 'triangle', 3400],
  [146, 5, '23015467', [3, 7, 10, 12], 'square', 2150],
  [123, -2, '41035267', [6, 10], 'sine', 1470], // Moon
  [119, 2, '54102367', [3, 8, 11], 'sine', 1070], // Reef
  [154, -3, '20451367', [4, 7, 8, 12], 'sawtooth', 1950],
  [127, 6, '05124367', [4, 10, 12], 'triangle', 4250],
  [143, 1, '31205467', [3, 7, 10, 14], 'square', 1600],
  [130, -1, '12053467', [6, 8, 11, 14], 'sawtooth', 2230],
  [125, 4, '50413267', [4, 7, 12], 'sine', 3800],
  [158, 0, '02154367', [6, 10, 13], 'square', 2550],
  [150, 7, '30214567', [4, 8, 12, 15], 'triangle', 4700]
]

class Score {
  constructor(out, kit, air, position, harbor, sprint, world) {
    const ctx = out.context
    this.ctx = ctx
    this.kit = kit
    this.air = air
    this.harbor = harbor
    this.sprint = sprint
    const [bpm, shift, order, kicks, voice, cutoff] = arrangements[world]
    this.order = order
    this.kicks = kicks
    this.voice = voice
    this.shift = shift
    this.step = 60 / (harbor ? (world === 0 ? 158 : bpm + 6) : bpm) / 4
    this.out = bus(out, 0)
    // The long sub notes on Undertow carry more energy than Heliopause's plucks.
    this.out.gain.setTargetAtTime(harbor ? 0.6 : 0.82, ctx.currentTime, 0.04)
    this.pump = bus(this.out)
    this.bass = filter(this.pump, 'lowpass', 540)
    this.pads = [-0.67, 0.67].map((p) => filter(pan(this.pump, p), 'lowpass', 960))
    this.hats = pan(this.out, 0.26)
    this.lead = filter(this.pump, 'lowpass', cutoff)
    this.arp = filter(this.pump, 'lowpass', 2550)
    // Two stereo taps, without a feedback loop that could outlive a stopped race.
    for (const [offset, side, level] of [
      [3, -0.8, 0.28],
      [6, 0.8, 0.15]
    ]) {
      const tap = ctx.createDelay()
      tap.delayTime.value = offset * this.step
      tap.connect(filter(pan(bus(this.pump, level), side), 'lowpass', 2000))
      this.arp.connect(tap)
      this.lead.connect(tap)
    }
    this.next = ctx.currentTime + 0.025
    this.index = position
    this.schedule()
    this.timer = setInterval(() => this.schedule(), 50)
  }

  schedule() {
    const now = this.ctx.currentTime
    // Skip missing subdivisions after a stalled frame, never replay them in a burst.
    while (this.next < now) {
      this.next += this.step
      this.index++
    }
    while (this.next < now + 0.25) {
      this.note(this.next, this.index++ % 512)
      this.next += this.step
    }
  }

  stop() {
    clearInterval(this.timer)
    const now = this.ctx.currentTime
    this.out.gain.setTargetAtTime(0, now, 0.035)
    setTimeout(() => this.out.disconnect(), 300)
    return Math.max(0, this.index - Math.ceil((this.next - now) / this.step))
  }

  note(t, index) {
    const { step, sprint, harbor } = this
    const beat = step * 4
    const bar = Math.floor(index / 16)
    const s = index % 16
    const line = bar % 8
    const phraseIndex = Number(this.order[line])
    const [root, ...chord] = (harbor ? harborChords : chords)[phraseIndex].map((n) => n + this.shift)
    const bridge = bar >= 16 && bar < 20 && !sprint
    const build = bar >= 20 && bar < 24
    const chorus = (bar >= 8 && bar < 16) || bar >= 24 || sprint > 0
    const fill = line === 7 && s >= 12
    const drum = (name, velocity, out = this.out) => source(bus(out, velocity), this.kit[name]).start(t)

    // The final stretch opens up the bass and adds a progressively brighter
    // double-time countermelody, locked to the score's existing audio clock.
    if (sprint > 0) {
      if (s % 4 === 0) this.bass.frequency.setTargetAtTime(540 + 760 * sprint, t, 0.15)
      const n = chord[[0, 1, 3, 2][s % 4]] + (s % 4 === 2 ? 24 : 12)
      tone(this.pump, t, 'triangle', hz(n), 1.8 * step, 0.018 + 0.031 * sprint)
      if (sprint > 0.6 && s % 4 === 3) drum('snare', 0.052 + 0.037 * sprint)
    }
    if (s === 0) {
      if (!line) sweep(this.out, this.air, t, 8000, 3000, 1.6, 0.12)
      chord.forEach((n) => {
        this.pads.forEach((channel, side) => {
          tone(
            channel,
            t,
            harbor ? 'triangle' : 'sawtooth',
            hz(n) * (side ? 1.004 : 0.996),
            18 * step,
            harbor ? 0.031 : bridge || chorus ? 0.026 : 0.018,
            { attack: 0.09, hold: 14 * step }
          )
        })
      })
      if (line === 7 || bar === 19) sweep(this.out, this.air, t, 380, 8400, 16 * step, 0.11, 14 * step)
    }
    const kick =
      this.kicks.includes(s) || (harbor && s === 7 && bar % 2 === 0) || (harbor && s === 14 && chorus)
    if (!fill && (s === 0 || (!bridge && kick))) {
      drum('kick', 0.38)
      const pump = this.pump.gain
      pump.setValueAtTime(0.32, t)
      pump.exponentialRampToValueAtTime(1, t + beat * (harbor ? 0.42 : 0.55))
    }
    if (fill || (bar === 23 && s >= 8)) {
      drum('snare', ((s % 2 ? 0.105 : 0.21) * (s - 5)) / 10)
      if (s === 12 || s === 14) tone(this.out, t, 'sine', 160, 0.28, 0.17, { end: s === 12 ? 86 : 62 })
    } else if (bridge ? s === 8 : s % 8 === 4) {
      drum('snare', 0.29)
    }
    if (s % 4 === 2) drum(bridge ? 'closed' : 'open', 0.096 + 0.04 * sprint, this.hats)
    else if (!bridge && (s % 2 === 0 || chorus)) drum('closed', s % 2 ? 0.044 : 0.068, this.hats)

    if (harbor) {
      if (s === 0 || (!bridge && (s === 6 || s === 10 || s === 13))) {
        const f = hz(root + (s === 6 ? 12 : s === 13 && line % 2 ? 7 : 0))
        const length = step * (bridge ? 14 : s === 0 ? 6 : s === 6 ? 4 : 3)
        const hold = length * 0.68
        tone(this.bass, t, 'sine', f, length, 0.19, { hold })
        tone(this.bass, t, 'sawtooth', f * 1.004, length, 0.13, { hold })
      }
      // Short, bell-like upper partials over a sliding fundamental.
      const phrase = harborHook[phraseIndex]
      for (let i = 0; i < phrase.length; i += 3) {
        if (s !== phrase[i] || (bridge && i > 3)) continue
        const f = hz(phrase[i + 1] + this.shift - (bridge ? 12 : 0))
        const length = phrase[i + 2] * step
        tone(
          this.lead,
          t,
          this.voice,
          f * 0.94,
          length + 0.18,
          this.voice === 'square' ? 0.072 : 0.106,
          {
            end: f,
            bend: 0.024,
            hold: length * 0.75
          }
        )
        tone(this.arp, t, 'sine', f * 2.008, 0.35, 0.086)
        if (chorus) tone(this.lead, t, 'square', f * 0.501, length + 0.07, 0.046)
      }
      return
    }

    if (bridge) {
      if (!s || s === 10)
        tone(this.bass, t, 'triangle', hz(root), beat * 2.5, 0.17, { hold: beat * 1.4 })
    } else if (!fill && s % 4 !== 0) {
      const note = root + (s === 3 || s === 9 || s === 15 ? 12 : 0)
      const strong = s % 4 === 2
      tone(this.bass, t, 'sawtooth', hz(note), step * 1.32, strong ? 0.155 : 0.12, { hold: 0.066 })
      tone(this.bass, t, 'sine', hz(root), step * 1.3, 0.085, { hold: 0.057 })
    }

    if (!fill && ((!chorus && s % 2 === 0) || (chorus && s % 4 === 2))) {
      const n = chord[[0, 2, 3, 1, 2, 1, 3, 2][s / 2]] + (bridge || build ? 12 : 0)
      tone(this.arp, t, 'square', hz(n), 0.36, chorus ? 0.025 : 0.046, { attack: 0.009 })
    }
    if (chorus || (bar >= 4 && bar <= 6) || build) {
      for (const [onset, n, duration] of hook[phraseIndex]) {
        if (onset !== s || (!chorus && s !== 0 && s !== 7)) continue
        const f = hz(n + this.shift - (chorus ? 0 : 12))
        const shape = { attack: 0.022, hold: (duration - 1) * step, bend: 0.045 }
        tone(
          this.lead,
          t,
          this.voice,
          f * 0.967,
          duration * step + 0.1,
          this.voice === 'square' ? 0.047 : 0.065,
          {
            ...shape,
            end: f * 0.996
          }
        )
        tone(this.lead, t, 'triangle', f * 1.02, duration * step + 0.1, 0.073, {
          ...shape,
          end: f * 1.004
        })
      }
    }
  }
}

class Turbine {
  constructor(out, air) {
    this.level = bus(out, 0)
    this.out = pan(this.level, 0)
    this.rotor = filter(this.out, 'lowpass', 220)
    this.drive = bus(this.rotor)
    this.pitch = [0.5, 1, 1.018, 2.995, 6.012].map((factor, i) => {
      const gain = [0.094, 0.082, 0.053, 0.032, 0.024][i]
      const node = oscillator(bus(this.drive, gain), i < 2 ? 'sawtooth' : 'triangle', 60 * factor)
      node.start()
      return { node, factor }
    })
    this.wind = bus(this.level, 0)
    this.air = [-0.72, 0.72].map((p, i) => {
      const band = filter(pan(this.wind, p), 'bandpass', 500, 0.62)
      const node = source(band, air, true)
      node.start(0, i * 0.68)
      return { node, band }
    })
    this.pass = pan(this.level, 0)
    this.near = bus(this.pass, 0)
    this.flyby = oscillator(filter(this.near, 'lowpass', 940), 'sawtooth', 166)
    this.flyby.start()
    this.bed = bus(this.level, 0)
    this.atmosphere = filter(this.bed, 'bandpass', 720, 0.29)
    this.background = source(this.atmosphere, air, true)
    this.background.start()
    this.update(0, false, 0)
  }

  mode(mode) {
    const target = mode === 'race' ? 1 : mode === 'countdown' ? 0.54 : 0
    this.level.gain.setTargetAtTime(target, this.level.context.currentTime, 0.065)
    if (mode === 'countdown') this.update(0, false, 0)
  }

  update(speed, boost, steer, g) {
    const t = this.level.context.currentTime
    const power = boost ? 1 : 0
    let best = 72,
      other
    for (const r of g?.enemies || []) {
      if (r.out || r.cloak) continue
      const d = Math.hypot(r.s - g.player.s, r.x - g.player.x, 2)
      if (d < best) {
        best = d
        other = r
      }
    }
    this.near.gain.setTargetAtTime(other ? 0.1 / (1 + best * 0.18) : 0, t, 0.042)
    if (other) {
      const radial = ((other.v - g.player.v) * (other.s - g.player.s)) / best
      this.flyby.frequency.setTargetAtTime(
        ((81 + other.v * 1.65) * 343) / (343 + Math.max(-160, Math.min(160, radial))),
        t,
        0.041
      )
      this.pass.pan?.setTargetAtTime((other.x - g.player.x) / best, t, 0.035)
    }
    const city = g?.track.theme === 3
    this.bed.gain.setTargetAtTime(g?.rule === 'extreme' ? 0.12 : city ? 0.073 : 0.045, t, 0.4)
    this.atmosphere.frequency.setTargetAtTime(
      (city ? 230 : 740) + speed * 190 + 110 * Math.sin((g?.time || 0) * 0.7),
      t,
      0.21
    )
    const rate = 51 + 69 * speed + 19 * power + 3 * Math.abs(steer)
    for (const { node, factor } of this.pitch) node.frequency.setTargetAtTime(factor * rate, t, 0.095)
    this.rotor.frequency.setTargetAtTime(220 + speed * 560 + power * 500, t, 0.09)
    this.drive.gain.setTargetAtTime(0.44 + speed * 0.31 + power * 0.2, t, 0.08)
    this.wind.gain.setTargetAtTime(speed * speed * 0.13 + power * 0.075, t, 0.1)
    for (const { band } of this.air)
      band.frequency.setTargetAtTime(365 + 650 * speed + 550 * power, t, 0.1)
    this.out.pan?.setTargetAtTime(steer * 0.38, t, 0.1)
  }

  stop() {
    this.flyby.stop()
    this.background.stop()
    for (const { node } of [...this.air, ...this.pitch]) node.stop()
  }
}

export class AudioEngine {
  constructor() {
    this.mode = 'menu'
    this.music = true
    this.sound = true
    this.position = 0
    this.track = 0
    this.world = 0
    this.sprint = 0
    this.lastHover = -1
  }

  // Only invoked in a pointer/key event. Browsers without Web Audio can still play.
  unlock() {
    const Context = globalThis.AudioContext || globalThis.webkitAudioContext
    if (!Context || this.disposed) return
    if (!this.ctx) {
      let ctx
      try {
        ctx = new Context({ latencyHint: 'interactive' })
      } catch {
        return
      }
      this.ctx = ctx
      const output = ctx.createDynamicsCompressor()
      output.threshold.value = -6
      output.knee.value = 4
      output.attack.value = 0.003
      output.release.value = 0.14
      output.connect(ctx.destination)
      this.effects = bus(output, this.sound ? 1 : 0)
      this.musicOut = bus(output)
      this.kit = drumKit(ctx)
      this.air = sample(ctx, 2.25, random)
      this.engine = new Turbine(this.effects, this.air)
      this.engine.mode(this.mode)
      this.syncMusic()
    }
    if (this.ctx.state !== 'running' && this.ctx.state !== 'closed') this.ctx.resume().catch(() => {})
  }

  setMode(mode) {
    if (this.mode === mode) return
    this.mode = mode
    this.engine?.mode(mode)
    this.syncMusic()
    if (mode !== 'race' && mode !== 'pause') this.position = this.sprint = 0
  }

  setTrack(index, world = 0) {
    if (!Number.isInteger(world) || !arrangements[world]) world = 0
    if (index === this.track && world === this.world) return
    this.world = world
    this.track = index
    this.score?.stop()
    this.score = null
    this.position = this.sprint = 0
    this.syncMusic()
  }

  setMusic(enabled) {
    this.music = enabled
    this.syncMusic()
  }

  syncMusic() {
    const running = this.ctx && this.music && this.mode === 'race' && !this.disposed
    if (running && !this.score) {
      this.score = new Score(
        this.musicOut,
        this.kit,
        this.air,
        this.position,
        this.track === 3,
        this.sprint,
        this.world
      )
    } else if (!running && this.score) {
      this.position = this.score.stop()
      this.score = null
    }
  }

  setSound(enabled) {
    this.sound = enabled
    this.effects?.gain.setTargetAtTime(enabled ? 1 : 0, this.ctx.currentTime, 0.018)
  }

  update(speed01, boosting, steering = 0, progress01 = 0, game) {
    if (this.engine && this.mode === 'race' && !this.disposed) {
      this.sprint = clamp((progress01 - 0.76) / 0.24)
      if (this.score) this.score.sprint = this.sprint
      this.engine.update(clamp(speed01), boosting, Math.max(-1, Math.min(1, steering)), game)
    }
  }

  play(name) {
    if (!this.ctx || !this.sound || this.disposed) return
    const t = this.ctx.currentTime
    const out = this.effects
    const air = this.air
    const bell = (notes, spacing, gain, duration) => {
      notes.forEach((n, i) => {
        const at = t + i * spacing
        tone(out, at, 'triangle', hz(n), duration, gain)
        tone(out, at, 'sine', hz(n) * 2.01, duration * 0.65, gain * 0.32)
      })
    }
    switch (name) {
      case 'fluxOne':
        bell([69, 76], 0.042, 0.085, 0.19)
        break
      case 'fluxTwo':
        bell([73, 80], 0.04, 0.095, 0.21)
        break
      case 'fluxBurst':
        bell([76, 81, 85, 88], 0.055, 0.12, 0.38)
        tone(out, t, 'triangle', 88, 0.45, 0.13, { end: 480 })
        break
      case 'fluxMiss':
        tone(out, t, 'sine', 320, 0.18, 0.075, { end: 165 })
        break
      case 'hover':
        if (t - this.lastHover < 0.065) return
        this.lastHover = t
        tone(out, t, 'sine', 1090, 0.055, 0.053, { end: 1560 })
        break
      case 'click':
        tone(out, t, 'triangle', 880, 0.11, 0.12, { end: 460 })
        tone(out, t + 0.022, 'sine', 1320, 0.105, 0.068)
        break
      case 'count':
        tone(out, t, 'triangle', 659, 0.26, 0.2, { hold: 0.066 })
        tone(out, t, 'sine', 1320, 0.18, 0.07, { hold: 0.04 })
        break
      case 'go':
        tone(out, t, 'triangle', 1318, 0.5, 0.16, { hold: 0.13 })
        tone(out, t, 'sine', 220, 0.52, 0.19, { end: 48 })
        sweep(out, air, t, 4500, 340, 0.75, 0.27)
        break
      case 'jump':
        sweep(out, air, t, 360, 4800, 0.72, 0.24, 0.17)
        tone(out, t, 'triangle', 139, 0.56, 0.095, { end: 554, attack: 0.05 })
        break
      case 'land':
        tone(out, t, 'sine', 154, 0.34, 0.19, { end: 46, bend: 0.09 })
        sweep(out, air, t, 1700, 230, 0.31, 0.24)
        break
      case 'fire':
        tone(out, t, 'triangle', 370, 0.34, 0.15, { end: 65, bend: 0.11 })
        sweep(out, air, t, 480, 4900, 0.24, 0.26)
        sweep(out, air, t + 0.042, 3600, 260, 0.53, 0.28)
        break
      case 'lock':
        for (const delay of [0, 0.14]) {
          tone(out, t + delay, 'triangle', 980, 0.105, 0.135, { end: 760, hold: 0.05 })
        }
        break
      case 'shield':
        for (const freq of [164, 246, 328]) {
          tone(out, t, 'sine', freq, 0.76, 0.095, { end: freq * 2, bend: 0.24, attack: 0.065 })
        }
        sweep(out, air, t, 420, 4800, 0.52, 0.14)
        break
      case 'block':
        bell([95, 90, 83, 78], 0.037, 0.092, 0.67)
        sweep(out, air, t, 6500, 420, 0.29, 0.4)
        break
      case 'dodge':
        sweep(out, air, t, 2800, 220, 0.41, 0.21)
        bell([81, 88], 0.08, 0.064, 0.2)
        break
      case 'ammo':
        bell([71, 78], 0.071, 0.085, 0.26)
        break
      case 'strike':
        tone(out, t, 'sine', 152, 0.49, 0.19, { end: 41, bend: 0.12 })
        sweep(out, air, t, 4300, 180, 0.36, 0.37)
        bell([76, 83], 0.081, 0.106, 0.38)
        break
      case 'missileHit':
        tone(out, t, 'triangle', 208, 0.81, 0.28, { end: 32, bend: 0.15 })
        sweep(out, air, t, 5600, 160, 0.5, 0.52, 0.003)
        sweep(out, air, t + 0.08, 720, 95, 0.95, 0.45)
        break
      case 'slideReady':
        bell([76], 0, 0.049, 0.13)
        break
      case 'slideFull':
        bell([81, 88], 0.055, 0.068, 0.24)
        break
      case 'drift':
        sweep(out, air, t, 4100, 950, 0.41, 0.21, 0.04)
        tone(out, t, 'triangle', 640, 0.22, 0.072, { end: 405, bend: 0.15 })
        bell([74, 81], 0.068, 0.076, 0.24)
        break
      case 'cut':
        bell([71, 78, 83], 0.065, 0.104, 0.37)
        sweep(out, air, t, 540, 2900, 0.29, 0.115)
        break
      case 'knockout':
        bell([66, 62, 59, 54], 0.117, 0.117, 0.62)
        tone(out, t, 'triangle', 185, 1.17, 0.146, { end: 46, hold: 0.34 })
        sweep(out, air, t, 3100, 160, 1.22, 0.23, 0.07)
        break
      case 'pad':
        tone(out, t, 'triangle', 330, 0.4, 0.16, { end: 1320, bend: 0.16 })
        sweep(out, air, t, 530, 5300, 0.45, 0.23, 0.08)
        break
      case 'split':
      case 'gate':
        bell([76, 83, 88], 0.055, 0.136, 0.45)
        break
      case 'hit':
        tone(out, t, 'sine', 160, 0.52, 0.31, { end: 29, bend: 0.18 })
        sweep(out, air, t, 3700, 240, 0.42, 0.54, 0.003)
        sweep(out, air, t, 670, 95, 0.74, 0.42)
        for (const freq of [850, 1190, 1720]) {
          tone(out, t + Math.random() * 0.036, 'triangle', freq, 0.2, 0.048, { end: freq * 0.35 })
        }
        break
      case 'boost':
        tone(out, t, 'sine', 195, 0.83, 0.24, { end: 41, bend: 0.24 })
        tone(out, t + 0.025, 'triangle', 130, 0.95, 0.13, { end: 1150, attack: 0.11 })
        sweep(out, air, t, 6400, 450, 1.16, 0.36)
        sweep(out, air, t, 310, 4500, 0.94, 0.26, 0.3)
        break
      case 'finish':
        bell([64, 67, 71, 74, 79], 0.09, 0.15, 1.42)
        tone(out, t, 'triangle', 82.4, 1.53, 0.2, { hold: 0.65 })
        sweep(out, air, t, 900, 6200, 1.52, 0.15, 0.42)
        break
      case 'best':
        bell([79, 83, 86, 88, 91], 0.072, 0.1, 1.2)
        break
    }
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    this.syncMusic()
    this.engine?.stop()
    this.ctx?.close().catch(() => {})
  }
}
