import { offset, fork } from './storm.js'
import * as T from 'three'
import { texture, clearGroup } from './materials.js'
import { lanes } from './race.js'

function padTexture() {
  return texture(256, 768, (c, w, h) => {
    c.fillStyle = '#003552'
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#18ddff'
    c.fillRect(6, 0, w - 12, h)
    c.fillStyle = '#037fba'
    c.fillRect(18, 6, w - 36, h - 12)
    c.fillStyle = '#baffff'
    for (let i = 0; i < 4; i++) {
      const y = i * 186 + 32
      c.beginPath()
      c.moveTo(24, y + 70)
      c.lineTo(128, y)
      c.lineTo(232, y + 70)
      c.lineTo(232, y + 142)
      c.lineTo(128, y + 72)
      c.lineTo(24, y + 142)
      c.closePath()
      c.shadowColor = '#00eaff'
      c.shadowBlur = 12
      c.fill()
    }
  })
}
function barrierTexture() {
  return texture(512, 200, (c, w, h) => {
    c.fillStyle = '#22202b'
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#fa270a'
    c.fillRect(7, 5, w - 14, h - 10)
    c.fillStyle = '#4f1423'
    c.fillRect(16, 28, w - 32, 142)
    c.fillStyle = '#fc3b10'
    for (let x = -48; x < w; x += 96) {
      c.beginPath()
      c.moveTo(x, 164)
      c.lineTo(x + 78, 36)
      c.lineTo(x + 126, 36)
      c.lineTo(x + 48, 164)
      c.closePath()
      c.fill()
    }
    c.fillStyle = '#fff4a6'
    c.fillRect(12, 7, w - 24, 13)
    c.fillRect(12, 180, w - 24, 9)
    c.fillStyle = '#251620'
    c.fillRect(196, 35, 120, 127)
    c.strokeStyle = '#fff4da'
    c.lineWidth = 19
    c.beginPath()
    c.moveTo(220, 61)
    c.lineTo(292, 138)
    c.moveTo(292, 61)
    c.lineTo(220, 138)
    c.stroke()
  })
}
export function obstacles(scene, race, course) {
  const group = new T.Group()
  const barrierMap = barrierTexture(),
    padMap = padTexture()
  const gold = new T.MeshBasicMaterial({ color: 0xffbd2b })
  const padMat = new T.MeshBasicMaterial({ map: padMap })
  const wallMat = new T.MeshBasicMaterial({ map: barrierMap })
  const wallSide = new T.MeshBasicMaterial({ color: 0xc72914 })
  const rimMat = new T.MeshBasicMaterial({ color: 0xff7454 })
  const beaconMat = new T.MeshBasicMaterial({ color: 0x5cffff })
  const geo = new T.BoxGeometry(5.05, 2.28, 1.05)
  const bar = new T.BoxGeometry(4.96, 0.09, 0.72)
  const beacon = new T.BoxGeometry(0.13, 0.98, 0.18)
  const glowMat = new T.MeshBasicMaterial({
    color: 0x00eeff,
    transparent: true,
    opacity: 0.22,
    blending: T.AdditiveBlending,
    depthWrite: false
  })
  for (const [slot, e] of race.layout.entries()) {
    const { x, y, z, dx, pitch } = course(e.s)
    for (const j of e.walls) {
      const wall = new T.Mesh(geo, [wallSide, wallSide, wallSide, wallSide, wallMat, wallSide])
      wall.position.set(x + lanes[j], y + 1.16 * Math.cos(pitch), z + 1.16 * Math.sin(pitch))
      wall.rotation.set(pitch, -Math.atan(dx), 0)
      const stripe = new T.Mesh(bar, rimMat)
      stripe.position.y = 1.12
      wall.add(stripe)
      wall.userData = { slot, lane: j, origin: wall.position.x }
      group.add(wall)
    }
    if (!e.pad) continue
    const arr = [],
      uv = [],
      idx = []
    for (let i = 0; i <= 12; i++) {
      const s = e.s - 9 + 1.5 * i,
        c = course(s)
      for (let j = 0; j <= 1; j++) {
        arr.push(
          c.x + lanes[e.lane] + (j - 0.5) * 5.32,
          c.y + 0.082 * Math.cos(c.pitch),
          c.z + 0.082 * Math.sin(c.pitch)
        )
        uv.push(j, i / 12)
      }
      if (i < 12) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
    }
    const padGeo = new T.BufferGeometry()
    padGeo.setAttribute('position', new T.Float32BufferAttribute(arr, 3))
    padGeo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    padGeo.setIndex(idx)
    const pad = new T.Mesh(padGeo, padMat)
    const aura = new T.Mesh(padGeo, glowMat)
    aura.position.set(0, 0.19 * Math.cos(pitch), 0.19 * Math.sin(pitch))
    for (const j of [-1, 1]) {
      const marker = new T.Mesh(beacon, beaconMat)
      const b = course(e.s - 8)
      marker.position.set(
        b.x + lanes[e.lane] + j * 2.66,
        b.y + 0.45 * Math.cos(b.pitch),
        b.z + 0.45 * Math.sin(b.pitch)
      )
      marker.rotation.x = b.pitch
      pad.add(marker)
    }
    pad.add(aura)
    pad.userData = { slot, pad: true }
    group.add(pad)
    if (fork(e) >= 0) {
      const alt = new T.Mesh(padGeo, gold)
      alt.position.x = lanes[fork(e)] - lanes[e.lane]
      alt.userData = { slot, pad: true, alt: true }
      group.add(alt)
    }
  }
  const shards = new T.InstancedMesh(
    new T.OctahedronGeometry(0.24),
    new T.MeshBasicMaterial({ color: 0xffb32d }),
    36
  )
  shards.frustumCulled = false
  const chip = new T.Object3D()
  scene.add(shards)
  scene.add(group)
  return {
    update(s, time, menu, live) {
      gold.color.set(live.extra?.front ? 0xffed72 : 0xffac13)
      gold.color.multiplyScalar(live.extra?.front ? 1.6 + 0.4 * Math.sin(time * 8) : 1)
      shards.visible = false
      glowMat.opacity = 0.25 + 0.16 * Math.sin(time * 13)
      for (const obj of group.children) {
        const { slot, pad, lane } = obj.userData
        const e = live.layout[slot]
        if (!pad && obj.userData.origin !== undefined)
          obj.position.x = obj.userData.origin + (live.rule === 'storm' ? offset(e, live.time) : 0)
        if (
          !pad &&
          e.broken &&
          e.hitLane === lane &&
          live.time >= e.broken &&
          live.time - e.broken < 0.7
        ) {
          const u = live.time - e.broken
          shards.visible = true
          for (let i = 0; i < 36; i++) {
            const a = i * 2.4
            chip.position.copy(obj.position)
            chip.position.x += Math.cos(a) * (1 + u * 12)
            chip.position.y += u * (6 + (i % 8)) - 14 * u * u
            chip.position.z += Math.sin(a) * u * 13
            chip.scale.setScalar(1 - u / 0.7)
            chip.rotation.set(a, u * 12, a + u * 4)
            chip.updateMatrix()
            shards.setMatrixAt(i, chip.matrix)
          }
          shards.instanceMatrix.needsUpdate = true
        }
        obj.visible =
          (!obj.userData.alt || live.rule === 'storm' || live.rule === 'extreme') &&
          menu < 0.8 &&
          e.s - s < 330 &&
          e.s - s > -19 &&
          (pad || e.hitLane !== lane)
      }
    },
    dispose() {
      shards.removeFromParent()
      shards.dispose()
      shards.material.dispose()
      shards.geometry.dispose()
      clearGroup(group)
    }
  }
}

// Camera-space streaks have a perspective-correct vanishing point, even in turns.
export function speedLines(camera) {
  const positions = new Float32Array(6 * 96)
  const geometry = new T.BufferGeometry()
  const attribute = new T.BufferAttribute(positions, 3).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('position', attribute)
  const material = new T.LineBasicMaterial({
    color: 0xc7ffff,
    transparent: true,
    blending: T.AdditiveBlending,
    depthTest: false,
    depthWrite: false,
    fog: false
  })
  const lines = new T.LineSegments(geometry, material)
  lines.renderOrder = 50
  lines.frustumCulled = false
  camera.add(lines)
  return function update(time, boost) {
    lines.visible = boost > 0.04
    if (!lines.visible) return
    material.opacity = boost * 0.65
    for (let i = 0; i < 96; i++) {
      const z = 2 + ((i * 0.731 + ((time * -3) % 1) + 1) % 1) * 10
      const angle = 2.39996 * i
      const x = Math.cos(angle) * 5 * camera.aspect,
        y = Math.sin(angle) * 4
      attribute.setXYZ(i * 2, x, y, -z)
      attribute.setXYZ(i * 2 + 1, x, y, -z - (i % 5) * 0.24 - 1)
    }
    attribute.needsUpdate = true
  }
}

// The gantries share the gliders' local frame. A single batch per stunt
// holds the steel supports, luminous strips and alternating guide fins.
export function gates(scene, track, course) {
  const group = new T.Group()
  const steel = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
  const ink = 0x171c2c,
    alloy = 0x697888
  const paint = new T.Color()
  for (const a of track.stunts ?? []) {
    const loop = a.type === 'loop'
    const accent = loop ? 0xffaf08 : 0x05efff
    const light = loop ? 0xfffbc1 : 0xc1ffff
    const positions = [],
      colors = []
    const point = (c, x, h, d = 0) => {
      const cp = Math.cos(c.flightPitch),
        sp = Math.sin(c.flightPitch)
      return [c.x + x, c.y + c.air + cp * h - sp * d, c.z + sp * h + cp * d]
    }
    function panel(color, p, q, r, u) {
      paint.setHex(color)
      positions.push(...p, ...q, ...r, ...p, ...r, ...u)
      for (let i = 0; i < 6; i++) colors.push(paint.r, paint.g, paint.b)
    }
    function gate(c, aerial = false) {
      const profile = aerial
        ? [
            [-9, -5.5],
            [-13, -1],
            [-13, 6],
            [-7, 11.5],
            [7, 11.5],
            [13, 6],
            [13, -1],
            [9, -5.5],
            [-9, -5.5]
          ]
        : [
            [-11.7, -1],
            [-11.7, 6.4],
            [-7, 10.7],
            [7, 10.7],
            [11.7, 6.4],
            [11.7, -1]
          ]
      for (let i = 1; i < profile.length; i++) {
        const edge = (j, k, d) => point(c, profile[j][0] * k, (profile[j][1] - 2) * k + 2, d)
        const strip = (color, k1, k2, d1, d2) =>
          panel(color, edge(i - 1, k1, d1), edge(i, k1, d1), edge(i, k2, d2), edge(i - 1, k2, d2))
        strip(ink, 1, 1.115, 0, 0)
        strip(alloy, 1, 1, 0, -1.5)
        strip(accent, 1.012, 1.066, 0.012, 0.012)
        strip(light, 1, 1.014, 0.02, 0.02)
        strip(ink, 1, 1, -0.65, -1.5)
      }
    }
    const entry = course(a.s - 35)
    gate(entry)
    if (loop) {
      const n = Math.ceil(a.length / 9)
      for (let i = 0; i < n; i++) {
        const c = course(a.s + (a.length * i) / n)
        const d = course(a.s + (a.length * (i + 1)) / n)
        for (const side of [-1, 1]) {
          const rail = (q, x, h) => point(q, side * x, h)
          panel(ink, rail(c, 11.42, 0.2), rail(c, 12.3, -2), rail(d, 12.3, -2), rail(d, 11.42, 0.2))
          panel(alloy, rail(c, 12.3, -2), rail(c, 11.2, -2.6), rail(d, 11.2, -2.6), rail(d, 12.3, -2))
          panel(
            accent,
            rail(c, 12, -1.32),
            rail(c, 12.12, -1.54),
            rail(d, 12.12, -1.54),
            rail(d, 12, -1.32)
          )
          if (i % 2) continue
          const fin = (x, h, z) => point(c, side * x, h, z)
          panel(
            ink,
            fin(11.46, 0.1, 0.9),
            fin(13.37, 3.2, -1.3),
            fin(14.1, 3.2, -1.3),
            fin(12, -1.3, 1.4)
          )
          panel(
            accent,
            fin(11.6, 0.56, 0.72),
            fin(13.1, 3.12, -1.1),
            fin(13.54, 3.12, -1.1),
            fin(11.93, 0.56, 0.72)
          )
          panel(
            light,
            fin(12.9, 2.81, -0.85),
            fin(13.1, 3.12, -1.09),
            fin(13.54, 3.12, -1.09),
            fin(13.33, 2.81, -0.85)
          )
        }
      }
    } else gate(course(a.s + a.length * 0.5), true)

    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    const arch = new T.Mesh(geometry, steel)
    group.add(arch)
    arch.userData = { start: a.s, end: a.s + a.length }
    const map = texture(1024, 170, (c, w, h) => {
      const tint = loop ? '#ffc307' : '#05efff'
      c.fillStyle = tint
      c.fillRect(0, 0, w, h)
      c.fillStyle = '#12162a'
      c.fillRect(0, 9, w, h - 18)
      for (const sign of [-1, 1]) {
        c.save()
        c.translate(sign === 1 ? 0 : w, 0)
        c.scale(sign, 1)
        for (let k = 0; k < 4; k++) {
          c.fillStyle = k === 3 ? '#fff' : tint
          c.beginPath()
          c.moveTo(k * 41, 20)
          c.lineTo(k * 41 + 24, 20)
          c.lineTo(k * 41 + 51, 85)
          c.lineTo(k * 41 + 24, 150)
          c.lineTo(k * 41, 150)
          c.lineTo(k * 41 + 26, 85)
          c.fill()
        }
        c.restore()
      }
      c.fillStyle = tint
      c.font = 'italic 900 94px sans-serif'
      c.textAlign = 'center'
      c.fillText(loop ? 'LOOPING 360°' : 'SPRUNG', 512, 119, 624)
    })
    const banner = new T.Mesh(new T.PlaneGeometry(13.5, 2.24), new T.MeshBasicMaterial({ map }))
    banner.rotation.x = entry.pitch
    banner.position.set(...point(entry, 0, 10.4, 0.08))
    arch.add(banner)
  }
  scene.add(group)
  return {
    update(s) {
      for (const mesh of group.children)
        mesh.visible = mesh.userData.start < s + 480 && mesh.userData.end > s - 28
    },
    dispose() {
      if (!group.children.length) steel.dispose()
      clearGroup(group)
    }
  }
}
