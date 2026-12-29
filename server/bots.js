import { sides } from './squads.js'
import { Race, STEP, lanes } from '../src/race.js'
import { drive } from '../src/ai.js'
import { arsenal, fight } from './rockets.js'

// One versioned row holds the whole AI field. No pilot key hashes to this id.
// The row is inserted inside the start transaction, never in a waiting room.
export const packId = '~field'
const roster = [1, 4, 7, 2, 9, 11, 5]
function stateFor(r) {
  const { s, x, v, vx, roll, boost, drifting, driftTime, impact, finish, shield } = r
  return {
    player: { s, x, v, vx, roll, boost, drifting, driftTime, impact, finish, shield },
    arsenal: r.arsenal
  }
}
function simulate(room, pack, people, now, end, armed) {
  const race = new Race(room.track)
  race.skill = 'sport'
  if (armed) race.combat = {}
  const saved = pack.sim && JSON.parse(pack.sim)
  const bots = roster.slice(0, pack.kit).map((index, i) => {
    const r = race.enemies[index]
    if (saved) {
      Object.assign(r, saved[i])
      r.followSpeed ??= Infinity
      r.next = race.layout[r.nextIndex]
    } else {
      r.id = 'ai-' + r.name
      r.s = 0
      r.x = (i % 2 ? 1 : -1) * (2 + i * 0.9)
      r.kit = i % 3
      r.pads = 0
      r.fireAt = 210 + i * 57
      if (armed) r.arsenal = arsenal()
    }
    return r
  })
  race.enemies = bots
  const humans = people
    .filter((p) => p.sim)
    .map((p) => {
      const state = JSON.parse(p.sim)
      return {
        id: p.id,
        tick: p.tick,
        player: { ...state.player, id: p.id },
        arsenal: state.arsenal,
        active: !p.finish && now - p.stamp < 1800
      }
    })
  race.field = [...bots, ...humans.filter((h) => h.active).map((h) => h.player)]
  const targets = bots.map((r) => ({
    id: r.id,
    player: r,
    arsenal: r.arsenal,
    active: !r.finish,
    tick: pack.tick
  }))
  const teams = room.listed === 8 ? sides([...people, ...bots]) : null
  if (teams) for (const pilot of race.field) pilot.team = teams.get(pilot.id)
  const foes = armed
    ? targets.map((t) =>
        [...humans, ...targets].filter((o) => o !== t && (!teams || teams.get(o.id) !== teams.get(t.id)))
      )
    : []
  const wall = Math.floor((now - room.start) * 0.12)
  for (let tick = pack.tick + 1; tick <= end; tick++) {
    race.time = tick / 120
    for (let i = 0; i < bots.length; i++) {
      const r = bots[i]
      if (r.finish) continue
      const pad = r.padTimer
      drive(race, r, r.personality, STEP, lanes)
      if (r.padTimer > pad) r.pads++
      targets[i].tick = tick
      if (r.finish) {
        r.finalTick = tick
        targets[i].active = false
      }
    }
    if (!armed) continue
    for (let i = 0; i < bots.length; i++) {
      const r = bots[i]
      if (r.finish) continue
      const c = r.arsenal
      let command = 0
      if (tick >= r.fireAt && tick >= c.ready && c.ammo) {
        command = 1024
        r.fireAt = tick + 30
      }
      if (tick >= c.recharge && tick % 6 === i % 6) {
        for (const other of foes[i]) {
          const threat = other.arsenal.shots.find(
            (q) => q.target === r.id && q.end >= tick && q.end - tick <= 60
          )
          if (!threat) continue
          if ((threat.start + r.personality) % 3 !== 0) command |= 2048
          else if (threat.end - tick > 42) {
            r.evadeUntil = race.time + 0.45
            r.evadeX = r.x
          }
          break
        }
      }
      const fired = c.fired
      fight({ player: r, arsenal: c, chassis: r.kit, pads: r.pads }, r.id, tick, wall, command, foes[i])
      if (c.fired > fired) r.fireAt = tick + 360 + Math.round(150 * (1 - r.style.risk))
    }
  }
  return bots
}
function serialize(bots) {
  return JSON.stringify(
    bots.map(({ observations, style, next, ...r }) => ({
      ...r,
      nextIndex: next?.s === undefined ? -1 : r.index - (next.s < r.s - 6 ? 1 : 0)
    }))
  )
}
// Prepare against one committed field tick. Several pilots may propose the
// next field in parallel, but only the first write at that tick can win.
export function planField(people, pack, room, now, armed, query) {
  const clock = Math.max(0, Math.floor((now - room.start) * 0.12))
  if (pack.finish || clock - pack.tick < 10) return null
  const tick = Math.min(clock, pack.tick + 600)
  const bots = simulate(room, pack, people, now, tick, armed)
  const next = { sim: serialize(bots), tick, stamp: now, finish: bots.every((r) => r.finish) ? 1 : 0 }
  const write = query(
    `UPDATE racers SET sim=?,tick=?,stamp=?,finish=? WHERE room=? AND id=? AND tick=? AND finish=0
     AND EXISTS(SELECT 1 FROM rooms WHERE code=? AND start=? AND expires>?)`,
    next.sim,
    tick,
    now,
    next.finish,
    room.code,
    packId,
    pack.tick,
    room.code,
    room.start,
    now
  )
  return { bots, next, write }
}

export async function fillGrid(rows, room, now, armed, query, db, committedOnly = false) {
  const pack = rows.find((r) => r.id === packId)
  if (!pack) return rows
  const people = rows.filter((r) => r !== pack)
  const plan = committedOnly ? null : planField(people, pack, room, now, armed, query)
  let bots
  if (plan) {
    const { write, next } = plan
    const result = typeof db.drive === 'function' ? (await db.drive(write))[0] : await write.run()
    if (result.meta.changes) {
      Object.assign(pack, next)
      bots = plan.bots
    } else {
      const latest = await query(
        'SELECT sim,tick,stamp,finish FROM racers WHERE room=? AND id=?',
        room.code,
        packId
      ).first()
      if (!latest) throw Object.assign(Error('Rennen beendet.'), { status: 404 })
      Object.assign(pack, latest)
    }
  }
  bots ??= pack.sim ? JSON.parse(pack.sim) : simulate(room, pack, people, now, pack.tick, armed)
  for (const r of bots) {
    people.push({
      id: r.id,
      bot: true,
      kit: r.kit,
      tick: r.finalTick ?? pack.tick,
      stamp: now,
      finish: Math.round(1000 * r.finish),
      state: stateFor(r)
    })
  }
  return people
}
