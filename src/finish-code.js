// Fixed-width livery: four RGB channels and four bounded part settings.
// Remote players can only select already installed meshes and pigments.
export const validLook = (s) => typeof s === 'string' && /^[0-9a-f]{24}[0-3][0-3][0-5][0-9]{2}$/i.test(s)
export function encodeLook(p, paints) {
  const w = p.workshop
  return w.enabled
    ? w.colors.map((c) => c.slice(1)).join('') +
        [w.wing, w.engine, w.pigment, String(w.number).padStart(2, '0')].join('')
    : paints[p.paint]
        .slice(1)
        .map((c) => c.slice(1))
        .join('') + '00007'
}
export function decodeLook(s, airframe) {
  if (!validLook(s)) return null
  return {
    enabled: true,
    airframe,
    colors: [0, 6, 12, 18].map((i) => '#' + s.slice(i, i + 6)),
    wing: +s[24],
    engine: +s[25],
    pigment: +s[26],
    number: +s.slice(27)
  }
}
