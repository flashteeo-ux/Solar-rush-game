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
