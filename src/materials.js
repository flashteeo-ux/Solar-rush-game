import * as T from 'three'

export function texture(w, h, draw, repeat = false) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d'), w, h)
  const map = new T.CanvasTexture(canvas)
  if (repeat) map.wrapS = map.wrapT = T.RepeatWrapping
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}

export function halo() {
  return texture(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    for (const [stop, a] of [
      [0, 1],
      [0.16, 0.8],
      [0.37, 0.42],
      [0.66, 0.14],
      [1, 0]
    ])
      g.addColorStop(stop, 'rgba(255,255,255,' + a + ')')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
}

export function clearGroup(group) {
  const items = new Set()
  group.traverse((obj) => {
    if (obj.geometry) items.add(obj.geometry)
    if (obj.material) {
      for (const m of [obj.material].flat()) {
        items.add(m)
        if (m.map) items.add(m.map)
      }
    }
  })
  items.forEach((item) => item.dispose())
  group.removeFromParent()
}
