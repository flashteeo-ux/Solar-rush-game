// Project the same centreline, ramp heights and loop tangents on the CPU
// when WebGL is software-rendered. Rendering never advances the simulation.
import { climate } from './climate.js'
import { additions } from './airframes.js'
import { lanes } from './race.js'
export function createFastView(canvas, ships) {
  const screen = document.createElement('canvas')
  screen.id = 'fastRace'
  screen.style.cssText =
    'position:fixed;inset:0;width:100%;height:100dvh;pointer-events:none;will-change:transform'
  screen.setAttribute('aria-hidden', 'true')
  canvas.after(screen)
  const backdrop = document.createElement('canvas')
  const main = screen.getContext('2d', { alpha: false, willReadFrequently: true })
  let ctx = main
  let width,
    height,
    sky,
    previousCourse,
    scale,
    previousFrame,
    misses = 0,
    budget = 800
  const samples = new Map()
  // Cache fixed road samples only. The vehicles and camera remain continuous.
  function sample(course, s) {
    let p = samples.get(s)
    if (!p) {
      if (samples.size >= 256) samples.delete(samples.keys().next().value)
      p = course(s)
      samples.set(s, p)
    }
    return p
  }
  function poly(color, ...xy) {
    ctx.fillStyle = color
    ctx.beginPath()
    for (let i = 0; i < xy.length; i += 2) ctx.lineTo(xy[i], xy[i + 1])
    ctx.fill()
  }
  function dot(color, x, y, r) {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fillStyle = color
    ctx.fill()
  }
  function draw(g, course, p = g.player) {
    if (previousCourse !== course) {
      samples.clear()
      previousCourse = course
      previousFrame = 0
      misses = 0
      budget = 800
      width = 0
    }
    const weather = climate(g.variant)
    const w = innerWidth,
      h = innerHeight
    // Scale the scenery only. Keep the DOM controls at native resolution.
    const now = performance.now()
    if (previousFrame && budget > 600) {
      misses = Math.max(0, misses + (now - previousFrame > 24 ? 1 : -0.025))
      if (misses >= 4) {
        budget -= 100
        width = misses = 0
      }
    }
    previousFrame = now
    if (width !== w || height !== h) {
      width = w
      height = h
      scale = Math.min(1, budget / w, (budget * 0.64) / h)
      screen.width = Math.round(w * scale)
      screen.height = Math.round(h * scale)
      ctx.setTransform(scale, 0, 0, scale, 0, 0)
      backdrop.width = screen.width
      backdrop.height = screen.height
      ctx = backdrop.getContext('2d', { alpha: false, willReadFrequently: true })
      ctx.setTransform(scale, 0, 0, scale, 0, 0)
      sky = ctx.createLinearGradient(0, 0, 0, h)
      ;[weather.sky[0], weather.sky[1], weather.sky[3], weather.shade, '#171635'].forEach((v, i) =>
        sky.addColorStop(i * 0.25, v)
      )
      ctx.fillStyle = sky
      ctx.fillRect(0, 0, w, h)
      ctx.fillStyle = '#fbeaff99'
      for (let i = 1; i < 75; i++)
        ctx.fillRect(((i * 73.19) % 100) * w * 0.01, ((i * i * 7.39) % 100) * h * 0.0025, 1.4, 1.4)
      const sunX = w * 0.68
      dot('#ffb45922', sunX, h * 0.245, h * 0.2)
      dot('#ffb45944', sunX, h * 0.245, h * 0.15)
      dot('#ffdb90', sunX, h * 0.245, h * 0.117)
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = '#db516a'
        ctx.fillRect(sunX - h * 0.12, h * (0.25 + i * 0.022), h * 0.24, 1 + i)
      }
      for (let layer = 0; layer < 2; layer++) {
        const phase = 0.23 * layer
        for (let i = -3; i < 12; i++) {
          const seed = i + Math.floor(phase)
          const x = ((i - (phase - Math.floor(phase))) * w) / 8
          const top =
            h *
            (0.32 + 0.07 * layer + 0.073 * Math.sin(seed * 4.37 + layer) + 0.056 * Math.cos(seed * 1.23))
          poly(layer ? '#38215a' : '#8d426f', x - w * 0.18, h * 0.6, x, top, x + w * 0.15, h * 0.6)
          poly(layer ? '#522d71' : '#b75073', x, top, x + w * 0.15, h * 0.6, x + w * 0.04, h * 0.6)
          poly('#f9908544', x, top, x + w * 0.084, (top + h * 0.6) * 0.5, x + w * 0.024, top + h * 0.05)
        }
      }
      if (weather.city) {
        for (let layer = 0; layer < 3; layer++)
          for (let i = 0; i < 32; i++) {
            const x = (w * (i + 0.15 * layer)) / 31
            const top =
              h * (0.27 + 0.055 * layer + 0.081 * Math.sin(i * 37 + layer) + 0.032 * Math.sin(i * 2))
            ctx.fillStyle = [weather.shade, '#221c43', '#14152d'][layer]
            ctx.fillRect(x, top, w / 30, h * 0.58 - top)
            ctx.fillStyle = weather.led
            ctx.fillRect(x, top, w / 30, 1)
            for (let j = 0; j < 12 && top + 5 * j < h * 0.55; j++) {
              ctx.fillStyle = (i % 2 ? weather.led : weather.lit) + (j % 3 ? '70' : '29')
              ctx.fillRect(x + 1, top + 4 + j * 5, w * 0.022, 1.6)
            }
          }
      }
      const haze = ctx.createLinearGradient(0, 0.3 * h, 0, 0.56 * h)
      haze.addColorStop(0, weather.fog + '00')
      haze.addColorStop(1, weather.fog + 'a0')
      ctx.fillStyle = haze
      ctx.fillRect(0, h * 0.3, w, h * 0.26)
      ctx.fillStyle = '#211633'
      ctx.fillRect(0, h * 0.55, w, h * 0.45)
      ctx = main
    }
    const a = course(p.s),
      f = Math.min(h * 0.86, w * 0.95)
    const cos = Math.cos(a.flightPitch),
      sin = Math.sin(a.flightPitch)
    const back = g.cockpit ? 3 : g.wide ? 16 : 12
    const lift = g.cockpit ? 2 : back * 0.37
    const horizon = h * 0.41
    function project(s, offset = 0, up = 0, flying = false, road = false) {
      const c = road ? sample(course, s) : course(s),
        angle = flying ? c.flightPitch : c.pitch
      const z = a.z - c.z - up * Math.sin(angle)
      const y = c.y - a.y - a.air + (flying ? c.air : 0) + up * Math.cos(angle)
      const along = z * cos + y * sin
      const depth = back + along
      if (depth < 1.1) return null
      const k = f / depth
      return {
        x: w * 0.5 + (c.x - a.x - a.dx * along + offset - p.x) * k,
        y: horizon + (lift - y * cos + z * sin) * k,
        k
      }
    }
    ctx.resetTransform()
    ctx.drawImage(backdrop, 0, 0)
    ctx.setTransform(scale, 0, 0, scale, 0, 0)
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = '#dc61bf55'
      ctx.fillRect(0, h * (0.56 + 0.005 * (i + ((p.s * 0.045) % 1)) ** 2), w, 1)
    }
    const things = []
    const first = Math.floor((p.s - back) / 5) * 5
    let point = project(first, 0, 0, false, true)
    for (let s = first; s < p.s + 210;) {
      const distance = s - p.s
      const step = distance < 35 || s % 10 ? 5 : distance < 90 || s % 20 ? 10 : 20
      const a = point,
        b = project(s + step, 0, 0, false, true)
      const start = s
      s += step
      point = b
      if (!a || !b || (a.y > h && b.y > h) || (a.y < 0 && b.y < 0)) continue
      things.push({
        s: 10000 + start,
        paint() {
          const s = start
          function strip(l, r, color) {
            poly(color, a.x + l * a.k, a.y, b.x + l * b.k, b.y, b.x + r * b.k, b.y, a.x + r * a.k, a.y)
          }
          strip(-11.35, 11.35, '#17152e')
          strip(-10.7, 10.7, s % 10 ? '#272544' : '#2b294b')
          for (const side of [-1, 1]) {
            strip(side * 10.98, side * 11.26, weather.led)
            if (distance < 70) {
              strip(side * 9.8, side * 8.1, weather.led + (weather.wet > 0.45 ? '35' : '11'))
              strip(side * 5.8, side * 6.4, '#0e143128')
            }

            if (s % 20 === 0 && distance < 100) {
              const x = a.x + side * 10.9 * a.k
              ctx.fillStyle = '#59faff'
              ctx.fillRect(x - 0.1 * a.k, a.y - 1.2 * a.k, 0.2 * a.k, 1.2 * a.k)
            }
            strip(side * 9.9, side * 10.65, s % 15 ? '#ff7c34' : '#ffe597')
            if (distance < 65) strip(side * 9.55, side * 9.68, '#fff3cc')
            if ((distance < 35 && s % 15) || (distance >= 35 && s % 30))
              strip(side * 3.3, side * 3.44, '#737497')
          }
        }
      })
    }
    for (const r of g.layout) {
      if (r.s < p.s - 6 || r.s > p.s + 200) continue
      const base = project(r.s)
      if (!base) continue
      things.push({
        s: r.s - 0.2,
        paint() {
          ctx.save()
          ctx.translate(base.x, base.y)
          ctx.scale(base.k, base.k)
          if (!r.used && r.pad) {
            ctx.save()
            ctx.translate(lanes[r.lane], 0)
            ctx.fillStyle = '#11a8d7'
            ctx.fillRect(-2.7, -0.55, 5.4, 1)
            poly('#affffa', -2, 0.38, 0, -0.55, 2, 0.38, 0, -0.1)
            ctx.restore()
          }
          for (const l of r.walls)
            if (r.hitLane !== l) {
              const x = lanes[l]
              ctx.fillStyle = '#f83248'
              ctx.fillRect(x - 2.55, -2.3, 5.1, 2.3)
              for (let i = -2; i <= 1; i++)
                poly('#ffddbb', x + i, -0.25, x + i + 0.5, -0.25, x + i + 1.2, -2, x + i + 0.7, -2)
            }
          ctx.restore()
        }
      })
    }
    for (const [i, r] of g.field.entries()) {
      if (
        (i && r.cloak) ||
        r.out ||
        r.s < p.s - 4 ||
        r.s > p.s + 200 ||
        (i && Math.abs(r.s - p.s) < 4 && Math.abs(r.x - p.x) < 3) ||
        (!i && g.cockpit)
      )
        continue
      const b = project(r.s, r.x, 1, true)
      if (!b) continue
      things.push({
        s: r.s - 0.5,
        paint() {
          ctx.save()
          ctx.translate(b.x, b.y)
          ctx.scale(b.k, b.k)
          ctx.rotate(-r.roll)
          if (r.cloak) ctx.globalAlpha = 0.28
          else if (r.phase) ctx.globalAlpha = 0.65
          const [base, body, accent, glow] = ships[i].finish
          const pigment = ships[i].pigment
          let tint = base
          if (!i || b.k > 10) {
            tint = ctx.createLinearGradient(-2, -1, 2, 1)
            tint.addColorStop(0, base)
            tint.addColorStop(
              pigment ? 0.51 + 0.43 * Math.sin(g.time * 2) : 0.3,
              pigment === 2 ? '#ffe05a' : pigment ? '#6dffff' : '#fff5eb'
            )
            tint.addColorStop(1, base)
          }
          const hull = ships[i].airframe
          ctx.fillStyle = '#06051866'
          ctx.beginPath()
          ctx.ellipse(0, 0.95, 2.54, 0.38, 0, 0, Math.PI * 2)
          ctx.fill()
          if (r.shield) {
            dot('#33deff43', 0, 0, 3.1)
            ctx.strokeStyle = '#79ffff'
            ctx.lineWidth = 0.08
            ctx.stroke()
          }
          poly(
            '#0e0f28',
            -2.7,
            0.14,
            -1.7,
            -0.58,
            0,
            -0.95,
            1.7,
            -0.58,
            2.7,
            0.14,
            1.85,
            0.76,
            -1.85,
            0.76
          )
          poly(body, -2.5, -0.04, 0, -1.07, 2.5, -0.04, 0, 0.44)
          poly('#172951', -1, -0.35, 0, -1, 1, -0.35, 0, -0.11)
          poly('#3896c6', -0.85, -0.38, 0, -0.91, 0.52, -0.51, 0, -0.62)
          poly(accent, -0.62, 0.43, 0.62, 0.43, 0.47, 0.55, -0.47, 0.55)
          for (const d of [-1, 1]) {
            if (hull) {
              const design = additions[hull - 5]
              const tip =
                (design ? Math.max(...design[5].map((v) => v[0])) : [0, 3.21, 3, 2.96, 2.94][hull]) * d
              const rise = design ? -design[3] * 4 : [0, -0.26, 0.22, -1.26, -1.56][hull]
              poly(tint, d * 0.4, 0.04, d * 1.6, -0.47, tip, rise, tip, 0.24, d * 1.23, 0.52)
              poly(accent, d * 1.37, -0.22, tip, rise, tip, rise + 0.14)
              poly(
                body,
                d * 1.05,
                -0.16,
                d * 1.68,
                -(design ? design[4] + 0.4 : [0, 0.85, 1.68, 1.21, 1.9][hull]),
                d * 1.9,
                -0.16
              )
            } else
              poly(tint, d * 0.37, 0.05, d * 2.13, -0.36, d * 2.5, -1.17, d * 2.7, 0.14, d * 1.6, 0.52)
            poly('#fffc', d * 1.7, -0.18, d * 1.88, -0.25, d * 2.2, 0.22, d * 2, 0.3)
            poly('#180f2a', d * 1.15, 0.25, d * 2, 0.19, d * 2.33, 0.65, d * 1, 0.65)
            dot(glow + '40', d * 1.6, 0.37, 0.61)
            poly(glow + '99', d * 1.38, 0.45, d * 1.94, 0.45, d * 1.98, r.boost ? 2.1 : 1)
            dot(glow, d * 1.6, 0.37, 0.36)
            dot('white', d * 1.6, 0.37, 0.22)
          }
          if (r === g.combat.target) {
            ctx.strokeStyle = '#ffb553'
            ctx.lineWidth = 0.11
            ctx.strokeRect(-3.1, -1.6, 6.2, 2.9)
          }
          ctx.restore()
        }
      })
    }
    for (const q of g.combat.shots) {
      const b = project(q.s, q.x, 1.5 + 3 * Math.sin((Math.PI * q.remaining) / q.duration), true)
      if (b)
        things.push({
          s: q.s,
          paint() {
            poly(
              '#ff9433cc',
              b.x - b.k * 0.16,
              b.y,
              b.x + b.k * 0.16,
              b.y,
              b.x + b.k * 0.6,
              b.y + b.k * 1.35
            )
            dot('#ff3d1b', b.x, b.y, Math.max(3, b.k * 0.35))
            dot('#ffec90', b.x, b.y, Math.max(2, b.k * 0.2))
          }
        })
    }
    for (const e of g.combat.explosions) {
      const b = project(e.s + e.age * 39, e.x, 1, true)
      if (b)
        things.push({
          s: e.s,
          paint() {
            ctx.globalAlpha = 1 - e.age / e.duration
            const radius = (1 + e.age * 8) * b.k
            const blast = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, radius)
            blast.addColorStop(0, '#ffffe0')
            blast.addColorStop(0.32, e.blocked ? '#67ffff' : '#ffc928')
            blast.addColorStop(0.7, e.blocked ? '#52ccff99' : '#ff562aae')
            blast.addColorStop(1, '#472a4800')
            dot(blast, b.x, b.y, radius)
            for (let j = 0; j < 12; j++)
              dot(
                e.blocked ? '#aaffff' : '#ffd577',
                b.x + Math.cos(j * 2.4) * radius * 1.25,
                b.y + Math.sin(j * 2.4) * radius * 1.25,
                1.5
              )
            ctx.globalAlpha = 1
          }
        })
    }
    things.sort((a, b) => b.s - a.s)
    for (const t of things) t.paint()
    if (weather.rain || weather.snow) {
      ctx.strokeStyle = weather.rain ? '#bce6ff55' : '#ffffff99'
      ctx.lineWidth = weather.rain ? 1 : 2
      ctx.beginPath()
      for (let j = 0; j < 74; j++) {
        const x = ((j * 71.93) % 100) * 0.01 * w,
          y = ((j * 13.121 + g.time * 0.82) % 1) * h
        ctx.moveTo(x, y)
        ctx.lineTo(x + (weather.rain ? (x - w / 2) * 0.024 : 1), y + (weather.rain ? 11 : 2))
      }
      ctx.stroke()
    }
  }
  return {
    draw,
    hide() {
      screen.hidden = true
      previousFrame = 0
    },
    show() {
      if (screen.hidden) screen.hidden = false
    }
  }
}
