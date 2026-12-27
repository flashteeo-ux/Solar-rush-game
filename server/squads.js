// Human slots are ordered by stable pilot ID in every read. Bot slots
// follow in roster order. A withdrawal keeps the original grid intact.
export function sides(rows) {
  return new Map(rows.map((p, i) => [p.id, i % 2]))
}
export function teamTotals(rows) {
  const side = sides(rows),
    points = [0, 0]
  const sorted = rows.filter((r) => r.finish).sort((a, b) => a.finish - b.finish)
  for (const p of sorted) points[side.get(p.id)] += 8 - sorted.findIndex((r) => r.finish === p.finish)
  for (const row of rows) {
    const arsenal = (row.state ?? (row.sim ? JSON.parse(row.sim) : null))?.arsenal
    for (const [owner, count] of Object.entries(arsenal?.landed || {})) {
      if (side.has(owner) && side.get(owner) !== side.get(row.id)) points[side.get(owner)] += 2 * count
    }
  }
  return points
}
