import { raceApi } from './api.js'
import { openDB } from './sqlite.js'

// Compile the hot simulation paths before opening the local HTTP listener.
// Use an isolated transient database. No public requests, persisted pilots
// or leaderboard writes. Include both spline and original course physics.
export async function warmup() {
  const db = openDB()
  try {
    for (const track of [0, 4]) {
      const pilots = Array.from({ length: 8 }, (_, i) => ({
        key: String(i).repeat(64),
        kit: i % 3,
        compact: 1,
        track
      }))
      const { code } = await raceApi(db, { ...pilots[0], op: 'create', rockets: true }, 1000)
      for (const p of pilots.slice(1)) await raceApi(db, { ...p, code, op: 'join' }, 1100)
      const { start } = await raceApi(db, { ...pilots[0], code, op: 'go' }, 1200)
      for (let from = 0; from < 600; from += 24) {
        for (const [i, p] of pilots.entries()) {
          const inputs = Array(24).fill((97 + i) | 1024 | (i % 2 ? 256 : 2048))
          const d = await raceApi(
            db,
            { ...p, code, op: 'drive', from, inputs },
            start + ((from + 24) * 1000) / 120
          )
          JSON.stringify(d)
        }
      }
    }
  } finally {
    db.close()
  }
}
