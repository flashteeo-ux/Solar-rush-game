import * as T from 'three'
export function fluxRings(scene, course, gates) {
  const root = new T.Group()
  const rim = new T.TorusGeometry(3.26, 0.105, 6, 52)
  const halo = new T.TorusGeometry(3.25, 0.34, 5, 48)
  const segment = new T.TorusGeometry(3.68, 0.115, 5, 12, Math.PI * 0.38)
  const white = new T.MeshBasicMaterial({ color: 0xf5ffff })
  const cyan = new T.MeshBasicMaterial({ color: 0x34fcff })
  const gold = new T.MeshBasicMaterial({ color: 0xffce22 })
  const glow = new T.MeshBasicMaterial({
    color: 0x13dafa,
    transparent: true,
    opacity: 0.26,
    blending: T.AdditiveBlending,
    depthWrite: false
  })
  const rings = gates.map((gate) => {
    const c = course(gate.s),
      p = c.flightPitch,
      h = 2.15,
      group = new T.Group()
    group.position.set(
      c.x + (gate.lane - 1) * 6.75,
      c.y + c.air + h * Math.cos(p),
      c.z + h * Math.sin(p)
    )
    group.rotation.set(p, -Math.atan(c.dx), 0)
    const inner = new T.Mesh(rim, white),
      outer = new T.Mesh(halo, glow),
      spinner = new T.Group()
    for (let i = 0; i < 4; i++) {
      const arc = new T.Mesh(segment, cyan)
      arc.rotation.z = (i * Math.PI) / 2
      spinner.add(arc)
    }
    group.add(inner, outer, spinner)
    root.add(group)
    return { group, spinner }
  })
  scene.add(root)
  return {
    update(s, t, menu, race) {
      const f = race.flux
      root.visible = !!f
      if (!f) return
      rings.forEach(({ group, spinner }, i) => {
        const d = gates[i].s - s
        group.visible = d >= -6 && d < 370 && i >= f.you.next
        if (!group.visible) return
        spinner.rotation.z = t * (i % 2 ? -1 : 1) * 1.4
        const ready = i === f.you.next && f.you.chain % 3 === 2
        for (const arc of spinner.children) arc.material = ready ? gold : cyan
      })
    },
    dispose() {
      root.removeFromParent()
      for (const resource of [rim, halo, segment, white, glow]) resource.dispose()
      gold.dispose()
      cyan.dispose()
    }
  }
}
